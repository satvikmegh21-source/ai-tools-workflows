import type {
  AdminAuthState,
  AgentSyncSummary,
  CreateToolPayload,
  EntryType,
  SortOption,
  Tool,
  ToolWithGuide,
  ToolsListResponse,
  UpdateToolPayload,
} from '@shared/types';

export interface ListToolsParams {
  search?: string;
  category?: string;
  pricing?: string;
  entryType?: 'all' | EntryType;
  sort?: SortOption;
  page?: number;
  limit?: number;
  signal?: AbortSignal;
}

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

function isJsonContentType(contentType: string): boolean {
  const lower = contentType.toLowerCase();
  return lower.includes('application/json') || lower.includes('+json');
}

function extractApiErrorMessage(data: unknown): string | null {
  if (
    data &&
    typeof data === 'object' &&
    'error' in data &&
    typeof (data as { error?: unknown }).error === 'string'
  ) {
    return (data as { error: string }).error;
  }
  return null;
}

/**
 * Safely decodes an HTTP response expected to contain JSON:
 * - Reads raw text first and strips any UTF-8 BOM.
 * - Verifies `content-type` includes `application/json` before parsing JSON.
 * - Throws an `ApiClientError` containing the HTTP status and route path if
 *   the body is empty, non-JSON (such as an HTML error page), or malformed JSON.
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
      `Unable to read response body from ${routePath} (HTTP ${res.status})`,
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
      `Expected JSON from ${routePath} but received ${kind} (HTTP ${res.status})`,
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

export async function apiFetchJson<T>(
  routePath: string,
  init: RequestInit = {},
  fallbackError = 'Request failed',
): Promise<T> {
  const res = await fetch(routePath, init);
  return parseJsonResponse<T>(res, routePath, fallbackError);
}

export function normalizeToolsListResponse(
  payload: unknown,
  routePath = '/api/tools',
  defaultLimit = 12,
): ToolsListResponse {
  if (Array.isArray(payload)) {
    const tools = payload as Tool[];
    return {
      tools,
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
        typeof rawPag.page === 'number' && rawPag.page > 0 ? rawPag.page : 1;
      const limit =
        typeof rawPag.limit === 'number' && rawPag.limit > 0
          ? rawPag.limit
          : defaultLimit;
      const total =
        typeof rawPag.total === 'number' && rawPag.total >= 0
          ? rawPag.total
          : rawList.length;
      const totalPages =
        typeof rawPag.totalPages === 'number' && rawPag.totalPages > 0
          ? rawPag.totalPages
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

export async function fetchTools(
  params: ListToolsParams = {},
): Promise<ToolsListResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.category && params.category !== 'All') {
    qs.set('category', params.category);
  }
  if (params.pricing && params.pricing !== 'All') {
    qs.set('pricing', params.pricing);
  }
  if (params.entryType && params.entryType !== 'all') {
    qs.set('entryType', params.entryType);
  }
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const query = qs.toString();
  const routePath = `/api/tools${query ? `?${query}` : ''}`;
  const raw = await apiFetchJson<unknown>(
    routePath,
    { signal: params.signal },
    'Failed to fetch tools',
  );
  return normalizeToolsListResponse(raw, routePath, params.limit ?? 12);
}

export async function fetchAgents(
  params: Omit<ListToolsParams, 'entryType'> = {},
): Promise<ToolsListResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.category && params.category !== 'All') {
    qs.set('category', params.category);
  }
  if (params.pricing && params.pricing !== 'All') {
    qs.set('pricing', params.pricing);
  }
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const query = qs.toString();
  const routePath = `/api/agents${query ? `?${query}` : ''}`;
  const raw = await apiFetchJson<unknown>(
    routePath,
    { signal: params.signal },
    'Failed to fetch AI agents',
  );
  return normalizeToolsListResponse(raw, routePath, params.limit ?? 12);
}

export async function fetchToolBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<ToolWithGuide> {
  const routePath = `/api/tools/${encodeURIComponent(slug)}`;
  const res = await fetch(routePath, { signal });
  const contentType = res.headers.get('content-type') ?? '';
  if (res.status === 404 && isJsonContentType(contentType)) {
    throw new Error('NOT_FOUND');
  }
  return parseJsonResponse<ToolWithGuide>(
    res,
    routePath,
    'Failed to load guide',
  );
}

export async function upvoteToolBySlug(
  slug: string,
): Promise<{ slug: string; upvotes_count: number }> {
  const routePath = `/api/tools/${encodeURIComponent(slug)}/upvote`;
  return apiFetchJson<{ slug: string; upvotes_count: number }>(
    routePath,
    {
      method: 'POST',
      credentials: 'include',
    },
    'Failed to upvote tool',
  );
}

export async function fetchAdminSession(): Promise<AdminAuthState> {
  try {
    return await apiFetchJson<AdminAuthState>(
      '/api/auth/me',
      { credentials: 'include' },
      'Failed to check admin session',
    );
  } catch {
    return { isAdmin: false, email: null, username: null };
  }
}

export async function loginAdmin(
  email: string,
  password: string,
): Promise<AdminAuthState> {
  return apiFetchJson<AdminAuthState>(
    '/api/auth/login',
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    },
    'Invalid admin email or password.',
  );
}

export async function logoutAdmin(): Promise<AdminAuthState> {
  try {
    return await apiFetchJson<AdminAuthState>(
      '/api/auth/logout',
      {
        method: 'POST',
        credentials: 'include',
      },
      'Failed to sign out',
    );
  } catch {
    return { isAdmin: false, email: null, username: null };
  }
}

export async function submitCommunityTool(
  payload: CreateToolPayload,
): Promise<ToolWithGuide> {
  return apiFetchJson<ToolWithGuide>(
    '/api/tools/submit',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Unable to submit tool. Please check your inputs.',
  );
}

export async function createTool(
  payload: CreateToolPayload,
): Promise<ToolWithGuide> {
  return apiFetchJson<ToolWithGuide>(
    '/api/admin/tools',
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Unable to publish tool. Please check your inputs.',
  );
}

export async function fetchAdminTools(): Promise<Tool[]> {
  try {
    const data = await apiFetchJson<{ tools: Tool[] }>(
      '/api/admin/tools',
      { credentials: 'include' },
      'Failed to fetch admin tools',
    );
    return data.tools;
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 401) {
      throw new Error('UNAUTHORIZED');
    }
    throw err;
  }
}

export async function adminUpdateTool(
  slug: string,
  payload: UpdateToolPayload,
): Promise<ToolWithGuide> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}`;
  return apiFetchJson<ToolWithGuide>(
    routePath,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Unable to update tool.',
  );
}

export async function adminApproveTool(slug: string): Promise<Tool> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}/approve`;
  return apiFetchJson<Tool>(
    routePath,
    {
      method: 'POST',
      credentials: 'include',
    },
    'Unable to approve tool.',
  );
}

export async function adminRejectTool(slug: string): Promise<Tool> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}/reject`;
  return apiFetchJson<Tool>(
    routePath,
    {
      method: 'POST',
      credentials: 'include',
    },
    'Unable to reject tool.',
  );
}

export async function adminDeleteTool(slug: string): Promise<void> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}`;
  await apiFetchJson<{ deleted?: boolean }>(
    routePath,
    {
      method: 'DELETE',
      credentials: 'include',
    },
    'Unable to delete tool.',
  );
}

export async function adminSyncAgents(
  maxAgents = 75,
): Promise<AgentSyncSummary> {
  try {
    return await apiFetchJson<AgentSyncSummary>(
      '/api/admin/sync-agents',
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxAgents }),
      },
      'Failed to sync AI agents from GitHub.',
    );
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 401) {
      throw new Error('UNAUTHORIZED');
    }
    throw err;
  }
}

export async function subscribeDigest(
  email: string,
): Promise<{ email: string; created: boolean; total: number }> {
  return apiFetchJson<{ email: string; created: boolean; total: number }>(
    '/api/subscribers',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    },
    'Unable to subscribe with that email.',
  );
}

export async function fetchSubscriberCount(
  signal?: AbortSignal,
): Promise<{ total: number }> {
  try {
    return await apiFetchJson<{ total: number }>(
      '/api/subscribers/count',
      { signal },
      'Failed to load subscriber count',
    );
  } catch {
    return { total: 0 };
  }
}
