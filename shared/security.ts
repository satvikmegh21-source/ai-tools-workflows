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
