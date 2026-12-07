import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';
import { createRateLimiter } from './middleware/security';

const COOKIE_NAME = 'koshai_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET?.trim() || EPHEMERAL_SECRET;
}

function getExpectedCredentials(): { email: string; password: string } | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || !password) {
    return null;
  }
  return { email, password };
}

function isSecureCookieRequest(req: Request): boolean {
  return (
    process.env.NODE_ENV === 'production' &&
    (req.secure ||
      req.headers['x-forwarded-proto'] === 'https' ||
      Boolean(process.env.VERCEL) ||
      process.env.COOKIE_SECURE === 'true')
  );
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
}

export function createSessionToken(email: string): string {
  const payload = JSON.stringify({
    sub: email,
    exp: Date.now() + SESSION_TTL_MS,
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
): { email: string } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayload(payloadB64);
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
      error: 'Unauthorized. Valid admin session required.',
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
    message: 'Admin email is required.',
  });

export function createAuthRouter(): Router {
  const router = Router();
  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    keyPrefix: 'admin-login',
    message: 'Too many login attempts. Please wait 15 minutes before trying again.',
  });

  router.get('/me', (req, res) => {
    const session = getAdminSession(req);
    if (!session) {
      res.json({ isAdmin: false, email: null, username: null });
      return;
    }
    res.json({ isAdmin: true, email: session.email, username: session.email });
  });

  router.post('/login', loginLimiter, (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Admin email and password are required.' });
      return;
    }

    const expected = getExpectedCredentials();
    if (!expected) {
      res.status(503).json({
        error: 'Admin credentials are not configured on the server.',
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
    const validPass = safeEqual(parsed.data.password, expected.password);

    if (!validEmail || !validPass) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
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

    res.json({ isAdmin: true, email: expected.email, username: expected.email });
  });

  router.post('/logout', (req, res) => {
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: isSecureCookieRequest(req),
    });
    res.json({ isAdmin: false, email: null, username: null });
  });

  return router;
}
