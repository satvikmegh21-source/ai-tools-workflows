export const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,79}$/;

export function isValidSlug(slug: string): boolean {
  return SLUG_REGEX.test(slug);
}

/**
 * Strictly accepts only http:// or https:// URLs and rejects javascript:, data:,
 * vbscript:, file:, or malformed URIs to prevent XSS and unsafe navigation.
 */
export function sanitizeHttpUrl(
  raw: string | null | undefined,
): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject ASCII control characters / obfuscated scheme whitespace
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  return sanitizeHttpUrl(raw) !== null;
}

/**
 * Blocks loopback, link-local (cloud metadata 169.254.169.254), and RFC1918
 * private IPv4/IPv6 ranges to prevent SSRF in outbound server fetchers and URL submissions.
 */
export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1'
  ) {
    return true;
  }

  // Handle IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
  const ipv4Candidate = host.startsWith('::ffff:') ? host.slice(7) : host;

  const ipv4Parts = ipv4Candidate.split('.');
  if (ipv4Parts.length === 4 && ipv4Parts.every((p) => /^\d+$/.test(p))) {
    const octets = ipv4Parts.map(Number);
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }

  // Private/link-local IPv6 (fc00::/7, fe80::/10)
  if (
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:')
  ) {
    return true;
  }

  return false;
}

export function sanitizePublicHttpUrl(
  raw: string | null | undefined,
): string | null {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      return null;
    }
    return safe;
  } catch {
    return null;
  }
}

export function isSafePublicHttpUrl(raw: string | null | undefined): boolean {
  return sanitizePublicHttpUrl(raw) !== null;
}

/**
 * Strips raw `<script>`, `<iframe>`, HTML tags, inline event handler attributes
 * (`onload=`, `onerror=`, etc.), and dangerous URI scheme strings from text inputs.
 */
export function stripDangerousHtml(raw: string): string {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
    .replace(/\bon[a-z]+\s*=\s*(['"]).*?\1/gi, ' ')
    .replace(/\bon[a-z]+\s*=\s*[^\s>]+/gi, ' ')
    .replace(/\b(?:javascript|vbscript):/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes http(s) URLs into a canonical host+path key for deduplicating
 * repositories and product homepages across open-source registries.
 */
export function normalizeDedupUrl(raw: string | null | undefined): string | null {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = parsed.pathname
      .replace(/\.git$/i, '')
      .replace(/\/+$/, '')
      .toLowerCase();
    return `${host}${pathname || ''}`;
  } catch {
    return null;
  }
}
