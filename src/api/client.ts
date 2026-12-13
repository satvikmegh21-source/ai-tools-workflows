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
  appendFilterParams(qs, params);

  const query = qs.toString();
  const routePath = `/api/agents${query ? `?${query}` : ''}`;
  const raw = await apiFetchJson<unknown>(
    routePath,
    { signal: params.signal },
    'Failed to fetch AI agents',
  );
  return normalizeToolsListResponse(raw, routePath, params.limit ?? 12);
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
  const data = await apiFetchJson<{ tools?: ToolWithGuide[] } | ToolWithGuide[]>(
    routePath,
    { signal },
    'Failed to load tools for comparison',
  );
  if (Array.isArray(data)) return data;
  return Array.isArray(data.tools) ? data.tools : [];
}

export async function fetchToolBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<ToolWithGuide> {
  const routePath = `/api/tools/${encodeURIComponent(slug)}`;
  const res = await apiRequestRaw(routePath, { signal });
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

export async function fetchToolAlternatives(
  slug: string,
  signal?: AbortSignal,
): Promise<{ target: ToolWithGuide; alternatives: Tool[]; total: number }> {
  const routePath = `/api/tools/${encodeURIComponent(slug)}/alternatives`;
  const res = await apiRequestRaw(routePath, { signal });
  const contentType = res.headers.get('content-type') ?? '';
  if (res.status === 404 && isJsonContentType(contentType)) {
    throw new Error('NOT_FOUND');
  }
  return parseJsonResponse<{
    target: ToolWithGuide;
    alternatives: Tool[];
    total: number;
  }>(res, routePath, 'Failed to load tool alternatives');
}

export async function upvoteToolBySlug(
  slug: string,
): Promise<{ slug: string; upvotes_count: number }> {
  const routePath = `/api/tools/${encodeURIComponent(slug)}/upvote`;
  return apiFetchJson<{ slug: string; upvotes_count: number }>(
    routePath,
    { method: 'POST' },
    'Failed to upvote tool',
  );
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
  return apiFetchJson<ToolWithGuide>(
    routePath,
    {
      method: 'PATCH',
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
    { method: 'POST' },
    'Unable to approve tool.',
  );
}

export async function adminRejectTool(slug: string): Promise<Tool> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}/reject`;
  return apiFetchJson<Tool>(
    routePath,
    { method: 'POST' },
    'Unable to reject tool.',
  );
}

export async function adminDeleteTool(slug: string): Promise<void> {
  const routePath = `/api/admin/tools/${encodeURIComponent(slug)}`;
  await apiFetchJson<{ deleted?: boolean }>(
    routePath,
    { method: 'DELETE' },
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
