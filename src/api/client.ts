import type {
  AdminAuthState,
  AgentSyncSummary,
  CreateToolPayload,
  EntryType,
  SortOption,
  Tool,
  ToolInterface,
  ToolWithGuide,
  ToolsListResponse,
  UpdateToolPayload,
} from '@shared/types';
import {
  ApiClientError,
  apiFetchJson,
  apiRequestRaw,
  isJsonContentType,
  normalizeToolsListResponse,
  parseJsonResponse,
} from '@/lib/apiClient';

export {
  ApiClientError,
  apiFetchJson,
  normalizeToolsListResponse,
  parseJsonResponse,
};

const CLIENT_CACHE_TTL_MS = 15_000;
const CLIENT_CACHE_MAX = 64;
const clientReadCache = new Map<string, { expiresAt: number; value: unknown }>();
const clientInFlight = new Map<string, Promise<unknown>>();

export function invalidateClientCache(): void {
  clientReadCache.clear();
  clientInFlight.clear();
}

function cachedClientGet<T>(
  key: string,
  loader: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }

  const now = Date.now();
  const hit = clientReadCache.get(key);
  if (hit && hit.expiresAt > now) {
    return Promise.resolve(hit.value as T);
  }

  let shared = clientInFlight.get(key) as Promise<T> | undefined;
  if (!shared) {
    shared = loader()
      .then((value) => {
        if (clientReadCache.size >= CLIENT_CACHE_MAX) {
          const firstKey = clientReadCache.keys().next().value;
          if (firstKey !== undefined) clientReadCache.delete(firstKey);
        }
        clientReadCache.set(key, {
          expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
          value,
        });
        return value;
      })
      .finally(() => {
        clientInFlight.delete(key);
      });
    clientInFlight.set(key, shared);
  }

  if (!signal) {
    return shared;
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    shared.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        if (!signal.aborted) resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        if (!signal.aborted) reject(err);
      },
    );
  });
}

export interface ListToolsParams {
  search?: string;
  category?: string;
  pricing?: string;
  entryType?: 'all' | EntryType;
  sort?: SortOption;
  page?: number;
  limit?: number;
  openSource?: boolean;
  freeOrByok?: boolean;
  local?: boolean;
  mcp?: boolean;
  interfaces?: ToolInterface[];
  signal?: AbortSignal;
}

function appendFilterParams(qs: URLSearchParams, params: ListToolsParams) {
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
  if (params.openSource) qs.set('openSource', '1');
  if (params.freeOrByok) qs.set('freeOrByok', '1');
  if (params.local) qs.set('local', '1');
  if (params.mcp) qs.set('mcp', '1');
  if (params.interfaces && params.interfaces.length > 0) {
    qs.set('interface', params.interfaces.join(','));
  }
}

export async function fetchTools(
  params: ListToolsParams = {},
): Promise<ToolsListResponse> {
  const qs = new URLSearchParams();
  appendFilterParams(qs, params);

  const query = qs.toString();
  const routePath = `/api/tools${query ? `?${query}` : ''}`;
  const limit = params.limit ?? 12;
  return cachedClientGet(
    routePath,
    async () => {
      const raw = await apiFetchJson<unknown>(
        routePath,
        {},
        'Failed to fetch tools',
      );
      return normalizeToolsListResponse(raw, routePath, limit);
    },
    params.signal,
  );
}

export async function fetchAgents(
  params: Omit<ListToolsParams, 'entryType'> = {},
): Promise<ToolsListResponse> {
  const qs = new URLSearchParams();
  appendFilterParams(qs, params);

  const query = qs.toString();
  const routePath = `/api/agents${query ? `?${query}` : ''}`;
  const limit = params.limit ?? 12;
  return cachedClientGet(
    routePath,
    async () => {
      const raw = await apiFetchJson<unknown>(
        routePath,
        {},
        'Failed to fetch AI agents',
      );
      return normalizeToolsListResponse(raw, routePath, limit);
    },
    params.signal,
  );
}

export async function fetchCompareTools(
  slugs: string[],
  signal?: AbortSignal,
): Promise<ToolWithGuide[]> {
  const cleaned = Array.from(
    new Set(slugs.map((s) => s.trim().toLowerCase()).filter(Boolean)),
  ).slice(0, 4);
  if (cleaned.length === 0) return [];

  const routePath = `/api/tools/compare?tools=${encodeURIComponent(cleaned.join(','))}`;
  return cachedClientGet(
    routePath,
    async () => {
      const data = await apiFetchJson<
        { tools?: ToolWithGuide[] } | ToolWithGuide[]
      >(routePath, {}, 'Failed to load tools for comparison');
      if (Array.isArray(data)) return data;
      return Array.isArray(data.tools) ? data.tools : [];
    },
    signal,
  );
}

export async function fetchToolBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<ToolWithGuide> {
  const routePath = `/api/tools/${encodeURIComponent(slug)}`;
  return cachedClientGet(
    routePath,
    async () => {
      const res = await apiRequestRaw(routePath);
      const contentType = res.headers.get('content-type') ?? '';
      if (res.status === 404 && isJsonContentType(contentType)) {
        throw new Error('NOT_FOUND');
      }
      return parseJsonResponse<ToolWithGuide>(
        res,
        routePath,
        'Failed to load guide',
      );
    },
    signal,
  );
}

export async function fetchToolAlternatives(
  slug: string,
  signal?: AbortSignal,
): Promise<{ target: ToolWithGuide; alternatives: Tool[]; total: number }> {
  const routePath = `/api/tools/${encodeURIComponent(slug)}/alternatives`;
  return cachedClientGet(
    routePath,
    async () => {
      const res = await apiRequestRaw(routePath);
      const contentType = res.headers.get('content-type') ?? '';
      if (res.status === 404 && isJsonContentType(contentType)) {
        throw new Error('NOT_FOUND');
      }
      return parseJsonResponse<{
        target: ToolWithGuide;
        alternatives: Tool[];
        total: number;
      }>(res, routePath, 'Failed to load tool alternatives');
    },
    signal,
  );
}

export async function upvoteToolBySlug(
  slug: string,
): Promise<{ slug: string; upvotes_count: number }> {
  const routePath = `/api/tools/${encodeURIComponent(slug)}/upvote`;
  const result = await apiFetchJson<{ slug: string; upvotes_count: number }>(
    routePath,
    { method: 'POST' },
    'Failed to upvote tool',
  );
  invalidateClientCache();
  return result;
}

export async function fetchAdminSession(): Promise<AdminAuthState> {
  try {
    return await apiFetchJson<AdminAuthState>(
      '/api/auth/me',
      {},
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
      { method: 'POST' },
      'Failed to sign out',
    );
  } catch {
    return { isAdmin: false, email: null, username: null };
  }
}

export async function submitCommunityTool(
  payload: CreateToolPayload,
): Promise<ToolWithGuide> {
  const created = await apiFetchJson<ToolWithGuide>(
    '/api/tools/submit',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Unable to submit tool. Please check your inputs.',
  );
  invalidateClientCache();
  return created;
}

export async function createTool(
  payload: CreateToolPayload,
): Promise<ToolWithGuide> {
  const created = await apiFetchJson<ToolWithGuide>(
    '/api/admin/tools',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Unable to publish tool. Please check your inputs.',
  );
  invalidateClientCache();
  return created;
}

export async function fetchAdminTools(): Promise<Tool[]> {
  try {
    const data = await apiFetchJson<{ tools: Tool[] }>(
      '/api/admin/tools',
      {},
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
  const updated = await apiFetchJson<ToolWithGuide>(
    routePath,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Unable to update tool.',
  );
  invalidateClientCache();
  return updated;
}

export async function adminApproveTool(slug: string): Promise<Tool> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}/approve`;
  const approved = await apiFetchJson<Tool>(
    routePath,
    { method: 'POST' },
    'Unable to approve tool.',
  );
  invalidateClientCache();
  return approved;
}

export async function adminRejectTool(slug: string): Promise<Tool> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}/reject`;
  const rejected = await apiFetchJson<Tool>(
    routePath,
    { method: 'POST' },
    'Unable to reject tool.',
  );
  invalidateClientCache();
  return rejected;
}

export async function adminDeleteTool(slug: string): Promise<void> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}`;
  await apiFetchJson<{ deleted?: boolean }>(
    routePath,
    { method: 'DELETE' },
    'Unable to delete tool.',
  );
  invalidateClientCache();
}

export async function adminSyncAgents(
  maxAgents = 75,
): Promise<AgentSyncSummary> {
  try {
    const summary = await apiFetchJson<AgentSyncSummary>(
      '/api/admin/sync-agents',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxAgents }),
      },
      'Failed to sync AI agents from GitHub.',
    );
    invalidateClientCache();
    return summary;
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
