import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { z } from 'zod';
import { createAuthRouter } from './auth';
import {
  createToolDatabase,
  isDatabaseConnectionFailure,
  redactConnectionSecrets,
  type ToolDatabase,
} from './db';
import {
  asyncHandler,
  createRateLimiter,
  isTrustedCorsOrigin,
  securityHeadersMiddleware,
} from './middleware/security';
import { compressionMiddleware } from './middleware/compression';
import { createAdminRouter } from './routes/admin';
import { createAgentsRouter, createToolsRouter } from './routes/tools';
import {
  buildRobotsTxt,
  buildSitemapXml,
  renderFallbackHtml,
  renderSsrPage,
  resolveRequestBaseUrl,
} from './ssr';

function loadLocalEnv(): void {
  if (process.env.NODE_ENV === 'test') return;
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    if (typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(envPath);
    }
  } catch {
    // Ignore .env loading errors if already populated
  }
}

function clampSafeHttpErrorStatus(status: unknown): number {
  if (typeof status !== 'number' || !Number.isInteger(status)) return 500;
  if (status >= 400 && status <= 499) return status;
  if (status >= 500 && status <= 503) return status;
  if (status >= 504 && status < 600) return 503;
  return 500;
}

const PG_SQLSTATE_REGEX = /^[0-9A-Z]{5}$/;

function buildSafeApiErrorBody(
  err: unknown,
  fallbackMessage: string,
): {
  statusCode: number;
  payload: {
    ok: false;
    error: string;
    code: string;
    pgCode?: string;
    detail?: string;
  };
} {
  const errCode =
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : undefined;

  const causeCode =
    typeof err === 'object' &&
    err !== null &&
    'causeCode' in err &&
    typeof (err as { causeCode?: unknown }).causeCode === 'string'
      ? (err as { causeCode: string }).causeCode
      : undefined;

  const rawMessage = err instanceof Error ? err.message : '';
  const redactedDetail = rawMessage
    ? redactConnectionSecrets(rawMessage)
    : undefined;

  if (errCode === 'MISSING_DATABASE_URL') {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        error:
          'Database configuration missing: DATABASE_URL is not configured.',
        code: 'MISSING_DATABASE_URL',
        ...(process.env.NODE_ENV !== 'production' && redactedDetail
          ? { detail: redactedDetail }
          : {}),
      },
    };
  }

  if (errCode === 'INVALID_DATABASE_URL') {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        error:
          'Database configuration invalid: verify DATABASE_URL format.',
        code: 'INVALID_DATABASE_URL',
        ...(process.env.NODE_ENV !== 'production' && redactedDetail
          ? { detail: redactedDetail }
          : {}),
      },
    };
  }

  if (errCode === 'SCHEMA_INIT_FAILED') {
    return {
      statusCode: 500,
      payload: {
        ok: false,
        error: 'Database schema initialization failed.',
        code: 'SCHEMA_INIT_FAILED',
        ...(causeCode ? { pgCode: causeCode } : {}),
        ...(process.env.NODE_ENV !== 'production' && redactedDetail
          ? { detail: redactedDetail }
          : {}),
      },
    };
  }

  if (isDatabaseConnectionFailure(err)) {
    const pgCode =
      causeCode ||
      (errCode && errCode !== 'DB_CONNECTION_FAILED' ? errCode : undefined);
    return {
      statusCode: 503,
      payload: {
        ok: false,
        error:
          'Database connection failed. Please verify DATABASE_URL and database status.',
        code: 'DB_CONNECTION_FAILED',
        ...(pgCode ? { pgCode } : {}),
        ...(process.env.NODE_ENV !== 'production' && redactedDetail
          ? { detail: redactedDetail }
          : {}),
      },
    };
  }

  const isPgSqlError =
    errCode === 'DB_QUERY_FAILED' ||
    (errCode !== undefined && PG_SQLSTATE_REGEX.test(errCode));

  if (isPgSqlError) {
    return {
      statusCode: 500,
      payload: {
        ok: false,
        error: 'Database query failed while loading data.',
        code: 'DB_QUERY_FAILED',
        ...(errCode && errCode !== 'DB_QUERY_FAILED'
          ? { pgCode: errCode }
          : {}),
        ...(process.env.NODE_ENV !== 'production' && redactedDetail
          ? { detail: redactedDetail }
          : {}),
      },
    };
  }

  const rawStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? (err as { status?: unknown }).status
      : undefined;
  const statusCode = clampSafeHttpErrorStatus(rawStatus);

  return {
    statusCode,
    payload: {
      ok: false,
      error: fallbackMessage,
      code: errCode || 'INTERNAL_SERVER_ERROR',
      ...(process.env.NODE_ENV !== 'production' && redactedDetail
        ? { detail: redactedDetail }
        : {}),
    },
  };
}

export function createApp(toolDb: ToolDatabase) {
  loadLocalEnv();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeadersMiddleware);
  app.use(compressionMiddleware);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isTrustedCorsOrigin(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  // Ensure every /api and /api/* response declares application/json consistently
  app.use('/api', (_req, res, next) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    next();
  });

  // Single-hop trailing-slash normalization (never chains redirects)
  app.use((req, res, next) => {
    if (
      (req.method === 'GET' || req.method === 'HEAD') &&
      req.path.length > 1 &&
      req.path.endsWith('/') &&
      !req.path.startsWith('/api/')
    ) {
      const cleanPath = req.path.replace(/\/+$/, '') || '/';
      const queryIndex = req.url.indexOf('?');
      const query = queryIndex >= 0 ? req.url.slice(queryIndex) : '';
      res.redirect(301, `${cleanPath}${query}`);
      return;
    }
    next();
  });

  app.get('/api/health', async (_req, res) => {
    const timestamp = new Date().toISOString();
    try {
      const db = await toolDb.ping();
      if (!db.ok) {
        res.status(503).json({
          ok: false,
          dbConnected: false,
          db: false,
          code: 'DB_CONNECTION_FAILED',
          status: 'degraded',
          error: 'Database health check returned not ready.',
          timestamp,
          details: db,
        });
        return;
      }
      res.status(200).json({
        ok: true,
        dbConnected: true,
        db: true,
        code: 'OK',
        status: 'ok',
        timestamp,
        details: db,
      });
    } catch (err) {
      const { statusCode, payload } = buildSafeApiErrorBody(
        err,
        'Database health check failed.',
      );
      console.error(
        'Database health ping failed:',
        payload.code,
        err instanceof Error ? redactConnectionSecrets(err.message) : '',
      );
      res.status(statusCode >= 500 ? statusCode : 503).json({
        ok: false,
        dbConnected: false,
        db: false,
        code: payload.code,
        status: 'error',
        error: payload.error,
        timestamp,
      });
    }
  });

  const authRouter = createAuthRouter();
  app.use('/api/auth', authRouter);
  const authAliases: Array<[string, string]> = [
    ['/api/login', '/login'],
    ['/api/logout', '/logout'],
    ['/api/me', '/me'],
    ['/api/admin/login', '/login'],
  ];
  for (const [mountPath, targetPath] of authAliases) {
    app.use(mountPath, (req, res, next) => {
      req.url = targetPath;
      authRouter(req, res, next);
    });
  }
  const adminRouter = createAdminRouter(toolDb);
  app.use('/api/admin', adminRouter);
  app.use('/api/sync', (req, res, next) => {
    req.url = '/sync-agents';
    adminRouter(req, res, next);
  });
  app.use('/api/tools', createToolsRouter(toolDb));
  app.use('/api/agents', createAgentsRouter(toolDb));

  const subscriberSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address').max(160),
  });

  app.get(
    '/api/subscribers/count',
    asyncHandler(async (_req, res) => {
      res.json({ total: await toolDb.getSubscriberCount() });
    }),
  );

  const subscriberLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyPrefix: 'subscribers',
    message: 'Too many subscription attempts. Please try again later.',
  });

  app.post(
    '/api/subscribers',
    subscriberLimiter,
    asyncHandler(async (req, res) => {
      const parsed = subscriberSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Valid email is required.',
        });
        return;
      }
      const result = await toolDb.addSubscriber(parsed.data.email);
      res.status(result.created ? 201 : 200).json(result);
    }),
  );

  app.use('/api', (req, res) => {
    res.status(404).type('application/json; charset=utf-8').json({
      ok: false,
      error: 'API route not found',
      code: 'API_ROUTE_NOT_FOUND',
      path: req.originalUrl,
    });
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(baseUrl));
  });

  app.get(
    '/sitemap.xml',
    asyncHandler(async (req, res) => {
      const baseUrl = resolveRequestBaseUrl(req);
      const xml = await buildSitemapXml(baseUrl, toolDb);
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=3600, stale-while-revalidate=86400',
      );
      res.type('application/xml; charset=utf-8').send(xml);
    }),
  );

  app.get('/logo.png', (_req, res, next) => {
    const candidates = [
      path.resolve(process.cwd(), 'dist', 'client', 'logo.png'),
      path.resolve(process.cwd(), 'public', 'logo.png'),
      path.resolve(process.cwd(), 'image', 'logo.png'),
    ];
    const target = candidates.find((candidate) => fs.existsSync(candidate));
    if (!target) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.type('image/png').sendFile(target);
  });

  app.get('/favicon.ico', (_req, res, next) => {
    const icoCandidates = [
      path.resolve(process.cwd(), 'dist', 'client', 'favicon.ico'),
      path.resolve(process.cwd(), 'public', 'favicon.ico'),
    ];
    const icoTarget = icoCandidates.find((candidate) => fs.existsSync(candidate));
    if (icoTarget) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.type('image/x-icon').sendFile(icoTarget);
      return;
    }
    const pngFallback = [
      path.resolve(process.cwd(), 'dist', 'client', 'logo.png'),
      path.resolve(process.cwd(), 'public', 'logo.png'),
    ].find((candidate) => fs.existsSync(candidate));
    if (pngFallback) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.type('image/png').sendFile(pngFallback);
      return;
    }
    next();
  });

  const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(
      express.static(clientDistDir, {
        index: false,
        maxAge: '1y',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
  }

  app.get(/^(?!\/api(?:\/|$)).*/, async (req, res, next) => {
    try {
      const { statusCode, html } = await renderSsrPage(req, toolDb);
      res.status(statusCode).type('text/html; charset=utf-8').send(html);
    } catch (err) {
      next(err);
    }
  });

  // Safe error boundary: never leak stack traces or return HTML on /api/* failures
  app.use(
    (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
      if (res.headersSent) return;
      const apiRequest =
        req.path === '/api' || req.path.startsWith('/api/');

      if (
        err instanceof SyntaxError &&
        'status' in err &&
        (err as { status?: number }).status === 400
      ) {
        res.status(400).type('application/json; charset=utf-8').json({
          ok: false,
          error: 'Invalid JSON request body.',
          code: 'INVALID_JSON',
        });
        return;
      }

      if (
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        (err as { status?: number }).status === 413
      ) {
        res.status(413).type('application/json; charset=utf-8').json({
          ok: false,
          error: 'Request payload too large.',
          code: 'PAYLOAD_TOO_LARGE',
        });
        return;
      }

      if (err instanceof URIError && apiRequest) {
        res.status(400).type('application/json; charset=utf-8').json({
          ok: false,
          error: 'Malformed API request path.',
          code: 'MALFORMED_API_PATH',
        });
        return;
      }

      const logDetail =
        err instanceof Error
          ? redactConnectionSecrets(err.message)
          : String(err);
      console.error('Unhandled server error on', req.path, logDetail);
      if (apiRequest) {
        const { statusCode, payload } = buildSafeApiErrorBody(
          err,
          'Internal server error',
        );
        res
          .status(statusCode)
          .type('application/json; charset=utf-8')
          .json(payload);
        return;
      }
      res
        .status(500)
        .type('text/plain; charset=utf-8')
        .send('Internal Server Error');
    },
  );

  return app;
}

const globalForApp = globalThis as typeof globalThis & {
  __koshaiAppPromise?: Promise<Express>;
};

export async function getServerApp(): Promise<Express> {
  if (!globalForApp.__koshaiAppPromise) {
    loadLocalEnv();
    globalForApp.__koshaiAppPromise = createToolDatabase()
      .then((toolDb) => createApp(toolDb))
      .catch((err) => {
        globalForApp.__koshaiAppPromise = undefined;
        throw err;
      });
  }
  return globalForApp.__koshaiAppPromise;
}

export async function handleServerlessRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const originalHeaderUrl =
    (typeof req.headers['x-vercel-original-path'] === 'string' &&
      req.headers['x-vercel-original-path']) ||
    (typeof req.headers['x-invoke-path'] === 'string' &&
      req.headers['x-invoke-path']) ||
    (typeof req.headers['x-forwarded-uri'] === 'string' &&
      req.headers['x-forwarded-uri']) ||
    '';

  let isExplicitSsrRoute = false;
  if (req.url) {
    try {
      const parsedIncoming = new URL(req.url, 'http://localhost');
      const ssrPath = parsedIncoming.searchParams.get('__ssr_path');
      if (ssrPath !== null) {
        isExplicitSsrRoute = true;
        parsedIncoming.searchParams.delete('__ssr_path');
        const cleanSsrPath = ssrPath.startsWith('/') ? ssrPath : `/${ssrPath}`;
        const restQs = parsedIncoming.searchParams.toString();
        req.url = restQs ? `${cleanSsrPath}?${restQs}` : cleanSsrPath;
      }
    } catch {
      // Preserve req.url if URL parsing fails
    }
  }

  if (!isExplicitSsrRoute) {
    if (
      (!req.url || req.url === '/api/index' || req.url.startsWith('/api/index?')) &&
      originalHeaderUrl.startsWith('/') &&
      !originalHeaderUrl.startsWith('/api/index')
    ) {
      const qIdx = req.url?.indexOf('?') ?? -1;
      const qs = qIdx >= 0 && req.url ? req.url.slice(qIdx) : '';
      req.url = originalHeaderUrl.includes('?')
        ? originalHeaderUrl
        : `${originalHeaderUrl}${qs}`;
    } else if (
      req.url &&
      !req.url.startsWith('/api') &&
      req.url !== '/sitemap.xml' &&
      req.url !== '/robots.txt' &&
      !req.url.startsWith('/logo.png') &&
      !req.url.startsWith('/favicon.ico')
    ) {
      req.url = req.url.startsWith('/') ? `/api${req.url}` : `/api/${req.url}`;
    }
  }

  const reqPathOnly = (req.url || '/').split('?')[0];
  const isApiPath = reqPathOnly === '/api' || reqPathOnly.startsWith('/api/');

  try {
    const app = await getServerApp();
    await new Promise<void>((resolve) => {
      if (res.writableEnded) {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      res.once('finish', done);
      res.once('close', done);
      const origEnd = res.end.bind(res);
      res.end = ((...args: unknown[]) => {
        const result = (origEnd as (...a: unknown[]) => ServerResponse)(...args);
        done();
        return result;
      }) as typeof res.end;
      app(
        req as unknown as Request,
        res as unknown as Response,
      );
    });
  } catch (err) {
    const safeLogMsg =
      err instanceof Error ? redactConnectionSecrets(err.message) : String(err);
    console.error('[serverless] Failed to handle request:', safeLogMsg);
    if (!res.headersSent) {
      if (!isApiPath) {
        const baseUrl = resolveRequestBaseUrl(req);
        if (reqPathOnly === '/robots.txt') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(buildRobotsTxt(baseUrl));
          return;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(renderFallbackHtml(reqPathOnly, baseUrl));
        return;
      }

      const { statusCode, payload } = buildSafeApiErrorBody(
        err,
        'Database or server initialization failed.',
      );
      const isHealthPath = reqPathOnly === '/api/health';
      const bodyPayload = isHealthPath
        ? {
            ...payload,
            dbConnected: false,
            db: false,
            timestamp: new Date().toISOString(),
          }
        : payload;
      res.statusCode = statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(bodyPayload));
    }
  }
}

export default handleServerlessRequest;

function isDirectExecution(): boolean {
  if (!process.argv[1] || process.env.VERCEL || process.env.NODE_ENV === 'test')
    return false;
  if (
    typeof require !== 'undefined' &&
    typeof module !== 'undefined' &&
    require.main !== module
  ) {
    return false;
  }
  try {
    const currentUrl =
      typeof import.meta !== 'undefined' ? import.meta.url : undefined;
    if (!currentUrl) return false;
    return (
      path.resolve(process.argv[1]) === path.resolve(fileURLToPath(currentUrl))
    );
  } catch {
    return false;
  }
}

async function startLocalServer(): Promise<void> {
  loadLocalEnv();
  const port = Number.parseInt(process.env.PORT ?? '3001', 10);
  const toolDb = await createToolDatabase();
  const conn = toolDb.getConnectionInfo();
  const app = createApp(toolDb);

  const server = app.listen(port, () => {
    console.log(
      `AI Tools Directory server listening on http://localhost:${port} (db: ${conn.provider} @ ${conn.host}/${conn.database})`,
    );
  });

  const shutdown = () => {
    server.close(() => {
      void toolDb.close().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (isDirectExecution()) {
  void startLocalServer();
}
