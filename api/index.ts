import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

type ServerlessHandler = (
  req: IncomingMessage,
  res: ServerResponse,
) => Promise<void>;

let cachedHandler: ServerlessHandler | null = null;

function resolveRequireFn(): NodeRequire {
  if (typeof import.meta !== 'undefined' && typeof import.meta.url === 'string') {
    return createRequire(import.meta.url);
  }
  if (typeof require === 'function') {
    return require;
  }
  return createRequire(path.resolve(process.cwd(), 'api', 'index.ts'));
}

function loadServerlessHandler(): ServerlessHandler {
  if (cachedHandler) return cachedHandler;

  const reqFn = resolveRequireFn();
  let mod: {
    handleServerlessRequest?: ServerlessHandler;
    default?: ServerlessHandler;
  };
  try {
    mod = reqFn('../dist/server/api.cjs') as {
      handleServerlessRequest?: ServerlessHandler;
      default?: ServerlessHandler;
    };
  } catch (loadErr) {
    const isMissing =
      loadErr &&
      typeof loadErr === 'object' &&
      'code' in loadErr &&
      (loadErr as { code?: unknown }).code === 'MODULE_NOT_FOUND';
    const err = new Error(
      isMissing
        ? 'Compiled server bundle dist/server/api.cjs was not found. Ensure build command runs npm run build.'
        : loadErr instanceof Error
          ? loadErr.message
          : 'Failed to load server bundle.',
    ) as Error & { code?: string };
    err.code = isMissing ? 'SERVER_BUNDLE_MISSING' : 'SERVER_BOOT_FAILED';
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
