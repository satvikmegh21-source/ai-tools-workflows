import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type ServerlessHandler = (
  req: IncomingMessage,
  res: ServerResponse,
) => Promise<void>;

interface ServerBundleModule {
  handleServerlessRequest?: ServerlessHandler;
  default?: ServerlessHandler;
}

const runtimeRequire: NodeRequire =
  typeof import.meta !== 'undefined' && typeof import.meta.url === 'string'
    ? createRequire(import.meta.url)
    : require;
let cachedHandler: ServerlessHandler | null = null;

function requireServerBundle(): ServerBundleModule {
  try {
    return runtimeRequire('../dist/server/api.cjs') as ServerBundleModule;
  } catch (primaryErr) {
    const isMissing =
      primaryErr &&
      typeof primaryErr === 'object' &&
      'code' in primaryErr &&
      (primaryErr as { code?: unknown }).code === 'MODULE_NOT_FOUND';
    if (!isMissing) throw primaryErr;

    const moduleDir =
      typeof import.meta !== 'undefined' && typeof import.meta.url === 'string'
        ? path.dirname(fileURLToPath(import.meta.url))
        : process.cwd();
    const candidates = [
      path.resolve(process.cwd(), 'dist', 'server', 'api.cjs'),
      path.resolve(moduleDir, 'dist', 'server', 'api.cjs'),
      path.resolve(moduleDir, '..', 'dist', 'server', 'api.cjs'),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return runtimeRequire(candidate) as ServerBundleModule;
      }
    }

    const err = new Error(
      `Compiled server bundle dist/server/api.cjs was not found (cwd: ${process.cwd()}). Ensure build command runs npm run build.`,
    ) as Error & { code?: string };
    err.code = 'SERVER_BUNDLE_MISSING';
    throw err;
  }
}

function loadServerlessHandler(): ServerlessHandler {
  if (cachedHandler) return cachedHandler;

  let mod: ServerBundleModule;
  try {
    mod = requireServerBundle();
  } catch (loadErr) {
    if (
      loadErr &&
      typeof loadErr === 'object' &&
      'code' in loadErr &&
      (loadErr as { code?: unknown }).code === 'SERVER_BUNDLE_MISSING'
    ) {
      throw loadErr;
    }
    const err = new Error(
      loadErr instanceof Error
        ? loadErr.message
        : 'Failed to load server bundle.',
    ) as Error & { code?: string };
    err.code = 'SERVER_BOOT_FAILED';
    throw err;
  }

  const fn =
    (typeof mod?.handleServerlessRequest === 'function' &&
      mod.handleServerlessRequest) ||
    (typeof mod?.default === 'function' && mod.default);

  if (!fn) {
    const err = new Error(
      'Serverless handler export handleServerlessRequest not found in dist/server/api.cjs.',
    ) as Error & { code?: string };
    err.code = 'SERVER_HANDLER_MISSING';
    throw err;
  }

  cachedHandler = fn;
  return cachedHandler;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    const fn = loadServerlessHandler();
    await fn(req, res);
  } catch (err) {
    const code =
      err &&
      typeof err === 'object' &&
      'code' in err &&
      typeof (err as { code?: unknown }).code === 'string'
        ? (err as { code: string }).code
        : 'SERVER_BOOT_FAILED';
    const rawMessage =
      err instanceof Error
        ? err.message
        : 'Serverless function failed to initialize.';
    const safeMessage = rawMessage.replace(
      /\b(postgres(?:ql)?:\/\/)([^:@\s]+):([^@\s]+)@/gi,
      '$1***:***@',
    );
    console.error('[api/index.ts] Boot/invocation failure:', code, safeMessage);
    if (!res.headersSent) {
      const isHealth =
        typeof req?.url === 'string' && req.url.split('?')[0] === '/api/health';
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          ok: false,
          error: safeMessage,
          code,
          ...(isHealth
            ? {
                dbConnected: false,
                db: false,
                timestamp: new Date().toISOString(),
              }
            : {}),
        }),
      );
    }
  }
}
