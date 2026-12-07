import type { Tool, ToolsListResponse } from '../../shared/types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly routePath: string;

  constructor(message: string, status: number, routePath: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.routePath = routePath;
  }
}

function stripUtf8Bom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

export function isJsonContentType(contentType: string): boolean {
  const lower = contentType.toLowerCase();
  return lower.includes('application/json') || lower.includes('+json');
}

function extractApiErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;

  const record = data as Record<string, unknown>;
  let baseMessage: string | null = null;
  let code = typeof record.code === 'string' && record.code.trim() ? record.code.trim() : null;
  const detail =
    typeof record.detail === 'string' && record.detail.trim()
      ? record.detail.trim()
      : null;

  if (typeof record.error === 'string' && record.error.trim()) {
    baseMessage = record.error.trim();
  } else if (record.error && typeof record.error === 'object') {
    const nested = record.error as Record<string, unknown>;
    if (typeof nested.message === 'string' && nested.message.trim()) {
      baseMessage = nested.message.trim();
    }
    if (!code && typeof nested.code === 'string' && nested.code.trim()) {
      code = nested.code.trim();
    }
  } else if (typeof record.message === 'string' && record.message.trim()) {
    baseMessage = record.message.trim();
  }

  if (!baseMessage && !detail && !code) {
    return null;
  }

  const parts: string[] = [];
  if (baseMessage) parts.push(baseMessage);
  if (code) parts.push(`code: ${code}`);
  if (detail && detail !== baseMessage) parts.push(detail);
  return parts.join(' — ');
}

/**
 * Safely parses an HTTP Response that must carry JSON:
 * - Reads raw text first and strips any UTF-8 BOM.
 * - Verifies `content-type` includes `application/json` before calling `JSON.parse`.
 * - Throws `ApiClientError` with HTTP status and route path if HTML, empty,
 *   non-JSON, or malformed JSON is received.
 */
export async function parseJsonResponse<T>(
  res: Response,
  routePath: string,
  fallbackError = 'Request failed',
): Promise<T> {
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    throw new ApiClientError(
      `Unable to read response body for ${routePath} (HTTP ${res.status})`,
      res.status,
      routePath,
    );
  }

  const cleanText = stripUtf8Bom(rawText).trim();
  const contentType = res.headers.get('content-type') ?? '';
  const hasJsonHeader = isJsonContentType(contentType);

  if (!hasJsonHeader) {
    const kind = !cleanText
      ? 'empty body'
      : cleanText.startsWith('<')
        ? 'HTML response'
        : contentType || 'missing content-type';
    throw new ApiClientError(
      `API returned non-JSON (${res.status}) [${kind}] for ${routePath}`,
      res.status,
      routePath,
    );
  }

  if (!cleanText) {
    throw new ApiClientError(
      `Empty JSON response body from ${routePath} (HTTP ${res.status})`,
      res.status,
      routePath,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanText) as unknown;
  } catch {
    throw new ApiClientError(
      `Malformed JSON payload from ${routePath} (HTTP ${res.status})`,
      res.status,
      routePath,
    );
  }

  if (!res.ok) {
    const serverMessage = extractApiErrorMessage(parsed);
    const message = serverMessage
      ? `${serverMessage} [${routePath} · HTTP ${res.status}]`
      : `${fallbackError} from ${routePath} (HTTP ${res.status})`;
    throw new ApiClientError(message, res.status, routePath);
  }

  return parsed as T;
}

/**
 * Unified fetch wrapper for KoshAI API calls:
 * - Always sends `Accept: application/json` and `credentials: 'include'`.
 * - Enforces JSON content-type validation and structured error reporting.
 */
export async function apiRequestRaw(
  routePath: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  return fetch(routePath, {
    ...init,
    credentials: init.credentials ?? 'include',
    headers,
  });
}

export async function apiFetchJson<T>(
  routePath: string,
  init: RequestInit = {},
  fallbackError = 'Request failed',
): Promise<T> {
  const res = await apiRequestRaw(routePath, init);
  return parseJsonResponse<T>(res, routePath, fallbackError);
}

/**
 * Normalizes API list payloads across `[...]`, `{ tools: [...] }`,
 * `{ items: [...] }`, `{ agents: [...] }`, and `{ data: [...] }`.
 */
export function normalizeToolsListResponse(
  payload: unknown,
  routePath = '/api/tools',
  defaultLimit = 12,
): ToolsListResponse {
  if (Array.isArray(payload)) {
    const tools = payload as Tool[];
    return {
      tools,
      items: tools,
      total: tools.length,
      page: 1,
      totalPages: 1,
      pagination: {
        page: 1,
        limit: tools.length || defaultLimit,
        total: tools.length,
        totalPages: 1,
      },
      categoryCounts: { All: tools.length },
    };
  }

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const rawList = Array.isArray(record.tools)
      ? (record.tools as Tool[])
      : Array.isArray(record.items)
        ? (record.items as Tool[])
        : Array.isArray(record.agents)
          ? (record.agents as Tool[])
          : Array.isArray(record.data)
            ? (record.data as Tool[])
            : null;

    if (rawList) {
      const rawPag =
        record.pagination && typeof record.pagination === 'object'
          ? (record.pagination as Partial<ToolsListResponse['pagination']>)
          : {};
      const page =
        typeof rawPag.page === 'number' && rawPag.page > 0
          ? rawPag.page
          : typeof record.page === 'number' && record.page > 0
            ? record.page
            : 1;
      const limit =
        typeof rawPag.limit === 'number' && rawPag.limit > 0
          ? rawPag.limit
          : defaultLimit;
      const total =
        typeof rawPag.total === 'number' && rawPag.total >= 0
          ? rawPag.total
          : typeof record.total === 'number' && record.total >= 0
            ? record.total
            : rawList.length;
      const totalPages =
        typeof rawPag.totalPages === 'number' && rawPag.totalPages > 0
          ? rawPag.totalPages
          : typeof record.totalPages === 'number' && record.totalPages > 0
            ? record.totalPages
            : Math.max(1, Math.ceil(total / Math.max(1, limit)));

      const rawCounts =
        record.categoryCounts && typeof record.categoryCounts === 'object'
          ? (record.categoryCounts as Record<string, number>)
          : { All: total };

      const rawEntryCounts =
        record.entryCounts && typeof record.entryCounts === 'object'
          ? (record.entryCounts as ToolsListResponse['entryCounts'])
          : undefined;

      return {
        tools: rawList,
        items: rawList,
        total,
        page,
        totalPages,
        pagination: { page, limit, total, totalPages },
        categoryCounts: rawCounts,
        ...(rawEntryCounts ? { entryCounts: rawEntryCounts } : {}),
      };
    }
  }

  throw new ApiClientError(
    `Unexpected API payload structure from ${routePath} (HTTP 200)`,
    200,
    routePath,
  );
}
