'use strict';

const fs = require('node:fs');
const path = require('node:path');

let cachedHandler = null;

function loadServerlessHandler() {
  if (cachedHandler) return cachedHandler;

  const builtBundlePath = path.resolve(__dirname, '../dist/server/api.cjs');
  if (!fs.existsSync(builtBundlePath)) {
    const err = new Error(
      'Compiled server bundle dist/server/api.cjs was not found. Ensure build command runs npm run build.',
    );
    err.code = 'SERVER_BUNDLE_MISSING';
    throw err;
  }

  const mod = require('../dist/server/api.cjs');
  const fn =
    (mod &&
      typeof mod.handleServerlessRequest === 'function' &&
      mod.handleServerlessRequest) ||
    (mod && typeof mod.default === 'function' && mod.default);

  if (!fn) {
    const err = new Error(
      'Serverless handler export handleServerlessRequest not found in dist/server/api.cjs.',
    );
    err.code = 'SERVER_HANDLER_MISSING';
    throw err;
  }

  cachedHandler = fn;
  return cachedHandler;
}

module.exports = async function handler(req, res) {
  try {
    const fn = loadServerlessHandler();
    await fn(req, res);
  } catch (err) {
    const code =
      err && typeof err === 'object' && typeof err.code === 'string'
        ? err.code
        : 'SERVER_BOOT_FAILED';
    const rawMessage =
      err instanceof Error
        ? err.message
        : 'Serverless function failed to initialize.';
    const safeMessage = rawMessage.replace(
      /\b(postgres(?:ql)?:\/\/)([^:@\s]+):([^@\s]+)@/gi,
      '$1***:***@',
    );
    console.error('[api/index.cjs] Boot/invocation failure:', code, safeMessage);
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
};
