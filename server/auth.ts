import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, createRateLimiter } from './middleware/security';

const COOKIE_NAME = 'koshai_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function requiresConfiguredSessionSecret(): boolean {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}

function getSessionSecret(): string | null {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (requiresConfiguredSessionSecret()) return null;
  return EPHEMERAL_SECRET;
}

function getExpectedCredentials(): {
  email: string;
  password: string;
  passwordHash: string;
} | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
  const password = process.env.ADMIN_PASSWORD?.trim() || '';
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim() || '';
  if (!email || (!password && !passwordHash)) {
    return null;
  }
  return { email, password, passwordHash };
}

export function isSecureCookieRequest(req: Request): boolean {
  if (process.env.COOKIE_SECURE === 'true' || Boolean(process.env.VERCEL)) {
    return true;
  }
  if (process.env.NODE_ENV === 'production') {
    const host = (req.hostname || req.headers.host || '').toLowerCase();
    if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
      return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
    }
    return true;
  }
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

export function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyScryptHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, expectedBuf.length);
    if (expectedBuf.length === 0 || derivedBuf.length !== expectedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
}

export function createSessionToken(email: string): string {
  const secret = getSessionSecret();
  if (!secret) {
    const err = new Error(
      'Server auth configuration missing: ADMIN_SESSION_SECRET is not configured.',
    ) as Error & { code?: string; status?: number };
    err.code = 'MISSING_ADMIN_SESSION_SECRET';
    err.status = 503;
    throw err;
  }
  const payload = JSON.stringify({
    sub: email,
    exp: Date.now() + SESSION_TTL_MS,
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = signPayload(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
): { email: string } | null {
  if (!token) return null;
  const secret = getSessionSecret();
  if (!secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayload(payloadB64, secret);
  if (!safeEqual(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as { sub?: unknown; exp?: unknown };

    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return { email: parsed.sub };
  } catch {
    return null;
  }
}

export function parseCookies(
  cookieHeader: string | undefined,
): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function getAdminSession(req: Request): { email: string } | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  const session = verifySessionToken(token);
  if (session) return session;

  const configuredApiKey = process.env.ADMIN_API_KEY?.trim();
  if (configuredApiKey) {
    const headerKey = req.header('x-admin-key');
    if (headerKey && safeEqual(headerKey, configuredApiKey)) {
      return { email: process.env.ADMIN_EMAIL?.trim() || 'api-admin' };
    }
  }

  return null;
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const session = getAdminSession(req);
  if (!session) {
    res.status(401).json({
      ok: false,
      error: 'Unauthorized. Valid admin session required.',
      code: 'UNAUTHORIZED',
    });
    return;
  }
  next();
}

const loginSchema = z
  .object({
    email: z.string().trim().min(1).max(160).optional(),
    username: z.string().trim().min(1).max(160).optional(),
    password: z.string().min(1, 'Password is required').max(200),
  })
  .refine((data) => Boolean(data.email || data.username), {
    message: 'Email or username is required.',
  });

export function createAuthRouter(): Router {
  const router = Router();
  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    keyPrefix: 'admin-login',
    message: 'Too many login attempts. Please wait 15 minutes before trying again.',
  });

  router.get(
    '/me',
    asyncHandler(async (req, res) => {
      const session = getAdminSession(req);
      if (!session) {
        res.json({ ok: true, isAdmin: false, email: null, username: null });
        return;
      }
      res.json({
        ok: true,
        isAdmin: true,
        email: session.email,
        username: session.email,
      });
    }),
  );

  router.post(
    '/login',
    loginLimiter,
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: 'Email and password are required.',
          code: 'MISSING_CREDENTIALS',
        });
        return;
      }

      const expected = getExpectedCredentials();
      if (!expected) {
        res.status(503).json({
          ok: false,
          error: 'Admin credentials are not configured on the server.',
          code: 'MISSING_ADMIN_CREDENTIALS',
        });
        return;
      }

      if (!getSessionSecret()) {
        res.status(503).json({
          ok: false,
          error:
            'Server auth configuration missing: ADMIN_SESSION_SECRET is not configured.',
          code: 'MISSING_ADMIN_SESSION_SECRET',
        });
        return;
      }

      const submittedEmail = (
        parsed.data.email ??
        parsed.data.username ??
        ''
      )
        .trim()
        .toLowerCase();
      const validEmail = safeEqual(submittedEmail, expected.email);
      const validPass = expected.passwordHash
        ? verifyScryptHash(parsed.data.password, expected.passwordHash)
        : safeEqual(parsed.data.password, expected.password);

      if (!validEmail || !validPass) {
        res.status(401).json({
          ok: false,
          error: 'Invalid email or password.',
          code: 'INVALID_CREDENTIALS',
        });
        return;
      }

      const token = createSessionToken(expected.email);
      res.cookie(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: SESSION_TTL_MS,
        secure: isSecureCookieRequest(req),
      });

      res.json({
        ok: true,
        isAdmin: true,
        email: expected.email,
        username: expected.email,
      });
    }),
  );

  router.all('/login', (_req, res) => {
    res.status(405).json({
      ok: false,
      error: 'Method not allowed. Send POST with credentials.',
      code: 'METHOD_NOT_ALLOWED',
    });
  });

  router.post(
    '/logout',
    asyncHandler(async (req, res) => {
      res.clearCookie(COOKIE_NAME, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: isSecureCookieRequest(req),
      });
      res.json({ ok: true, isAdmin: false, email: null, username: null });
    }),
  );

  return router;
}
