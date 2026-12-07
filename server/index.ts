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
import { createToolDatabase, type ToolDatabase } from './db';
import {
  createRateLimiter,
  isTrustedCorsOrigin,
  securityHeadersMiddleware,
} from './middleware/security';
import { createAdminRouter } from './routes/admin';
import { createAgentsRouter, createToolsRouter } from './routes/tools';
import {
  buildRobotsTxt,
  buildSitemapXml,
  renderSsrPage,
  resolveRequestBaseUrl,
} from './ssr';

function loadLocalEnv(): void {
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

export function createApp(toolDb: ToolDatabase) {
  loadLocalEnv();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeadersMiddleware);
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
  app.use(express.json({ limit: '512kb' }));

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
    try {
      const db = await toolDb.ping();
      res.json({
        status: db.ok ? 'ok' : 'degraded',
        timestamp: new Date().toISOString(),
        db,
      });
    } catch (err) {
      console.error('Database health ping failed:', err);
      res.status(503).json({
        status: 'error',
        timestamp: new Date().toISOString(),
        db: {
          ...toolDb.getConnectionInfo(),
          ok: false,
          error: 'Database health check failed',
        },
      });
    }
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api/admin', createAdminRouter(toolDb));
  app.use('/api/tools', createToolsRouter(toolDb));
  app.use('/api/agents', createAgentsRouter(toolDb));

  const subscriberSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address').max(160),
  });

  app.get('/api/subscribers/count', async (_req, res, next) => {
    try {
      res.json({ total: await toolDb.getSubscriberCount() });
    } catch (err) {
      next(err);
    }
  });

  const subscriberLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    keyPrefix: 'subscribers',
    message: 'Too many subscription attempts. Please try again later.',
  });

  app.post('/api/subscribers', subscriberLimiter, async (req, res, next) => {
    const parsed = subscriberSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Valid email is required.',
      });
      return;
    }
    try {
      const result = await toolDb.addSubscriber(parsed.data.email);
      res.status(result.created ? 201 : 200).json(result);
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', (_req, res) => {
    res
      .status(404)
      .type('application/json; charset=utf-8')
      .json({ error: 'API endpoint not found' });
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(baseUrl));
  });

  app.get('/sitemap.xml', async (req, res, next) => {
    try {
      const baseUrl = resolveRequestBaseUrl(req);
      const xml = await buildSitemapXml(baseUrl, toolDb);
      res.type('application/xml; charset=utf-8').send(xml);
    } catch (err) {
      next(err);
    }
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
        res
          .status(400)
          .type('application/json; charset=utf-8')
          .json({ error: 'Invalid JSON request body.' });
        return;
      }

      if (
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        (err as { status?: number }).status === 413
      ) {
        res
          .status(413)
          .type('application/json; charset=utf-8')
          .json({ error: 'Request payload too large.' });
        return;
      }

      if (err instanceof URIError && apiRequest) {
        res
          .status(400)
          .type('application/json; charset=utf-8')
          .json({ error: 'Malformed API request path.' });
        return;
      }

      console.error('Unhandled server error on', req.path, err);
      if (apiRequest) {
        res
          .status(500)
          .type('application/json; charset=utf-8')
          .json({ error: 'Internal server error' });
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
  if (req.url && !req.url.startsWith('/api')) {
    req.url = req.url.startsWith('/') ? `/api${req.url}` : `/api/${req.url}`;
  }

  try {
    const app = await getServerApp();
    app(
      req as unknown as Request,
      res as unknown as Response,
    );
  } catch (err) {
    console.error('[serverless] Failed to handle API request:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: 'Database or server initialization failed.',
        }),
      );
    }
  }
}

export default handleServerlessRequest;

function isDirectExecution(): boolean {
  if (!process.argv[1] || process.env.VERCEL) return false;
  try {
    return (
      path.resolve(process.argv[1]) ===
      path.resolve(fileURLToPath(import.meta.url))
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
