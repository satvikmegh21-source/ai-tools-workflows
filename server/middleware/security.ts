import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { parseCookies } from '../auth';

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

const VOTE_COOKIE_NAME = 'koshai_votes';
const VOTE_COOKIE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const EPHEMERAL_VOTE_SECRET = crypto.randomBytes(32).toString('hex');

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();
const ipSlugVotes = new Map<string, number>();

function getVoteSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.VOTE_SIGNING_SECRET?.trim() ||
    EPHEMERAL_VOTE_SECRET
  );
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function pruneExpired(now: number): void {
  if (rateBuckets.size > 5000) {
    for (const [key, bucket] of rateBuckets.entries()) {
      if (bucket.resetAt <= now) rateBuckets.delete(key);
    }
  }
  if (ipSlugVotes.size > 10000) {
    for (const [key, expiresAt] of ipSlugVotes.entries()) {
      if (expiresAt <= now) ipSlugVotes.delete(key);
    }
  }
}

export function createRateLimiter({
  windowMs,
  max,
  keyPrefix,
  message = 'Too many requests. Please wait before trying again.',
}: {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message?: string;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    pruneExpired(now);
    const key = `${keyPrefix}:${getClientIp(req)}`;
    const existing = rateBuckets.get(key);

    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: message });
      return;
    }

    existing.count += 1;
    next();
  };
}

function signVotes(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getVoteSecret())
    .update(payloadB64)
    .digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getVotedSlugsFromCookie(req: Request): string[] {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[VOTE_COOKIE_NAME];
  if (!token) return [];
  const parts = token.split('.');
  if (parts.length !== 2) return [];
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return [];

  if (!safeEqual(sig, signVotes(payloadB64))) return [];

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    );
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s): s is string => typeof s === 'string').slice(0, 100);
  } catch {
    return [];
  }
}

export function hasRecentlyUpvoted(req: Request, slug: string): boolean {
  const cookieSlugs = getVotedSlugsFromCookie(req);
  if (cookieSlugs.includes(slug)) {
    return true;
  }
  const now = Date.now();
  const key = `${getClientIp(req)}:${slug}`;
  const expiresAt = ipSlugVotes.get(key);
  if (expiresAt && expiresAt > now) {
    return true;
  }
  return false;
}

export function recordUpvoteGuard(
  req: Request,
  res: Response,
  slug: string,
): void {
  const now = Date.now();
  ipSlugVotes.set(`${getClientIp(req)}:${slug}`, now + 1000 * 60 * 60);

  const current = new Set(getVotedSlugsFromCookie(req));
  current.add(slug);
  const list = [...current].slice(-100);
  const payloadB64 = Buffer.from(JSON.stringify(list), 'utf8').toString(
    'base64url',
  );
  const token = `${payloadB64}.${signVotes(payloadB64)}`;

  res.cookie(VOTE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: VOTE_COOKIE_TTL_MS,
    secure:
      process.env.NODE_ENV === 'production' &&
      (req.secure || process.env.COOKIE_SECURE === 'true'),
  });
}

export function resetSecurityStateForTests(): void {
  rateBuckets.clear();
  ipSlugVotes.clear();
}

export function getTrustedCorsOrigins(): Set<string> {
  const allowed = new Set<string>();
  const vercelUrl = process.env.VERCEL_URL?.trim()
    ? `https://${process.env.VERCEL_URL.trim()}`
    : undefined;
  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
    : undefined;
  const candidates = [
    process.env.SITE_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    vercelUrl,
    vercelProdUrl,
    ...(process.env.ALLOWED_ORIGINS?.split(',') ?? []),
  ];

  for (const raw of candidates) {
    if (!raw || !raw.trim()) continue;
    try {
      allowed.add(new URL(raw.trim()).origin);
    } catch {
      // Ignore malformed env origins
    }
  }

  return allowed;
}

export function isTrustedCorsOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // Same-origin / non-browser client
  const trusted = getTrustedCorsOrigins();
  if (trusted.has(origin)) return true;

  try {
    const parsed = new URL(origin);
    const isLocalHost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (isLocalHost && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
      // Allow local dev/test ports on loopback only when not locked to an external prod origin
      return trusted.size === 0 || [...trusted].some((o) => o.includes('localhost') || o.includes('127.0.0.1'));
    }
  } catch {
    return false;
  }

  return false;
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()',
  );
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' https: http: data:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ].join('; '),
  );
  next();
}
