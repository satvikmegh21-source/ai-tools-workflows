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

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function extractApiError(
  data: unknown,
  fallback: string,
  status?: number,
): string {
  if (
    data &&
    typeof data === 'object' &&
    'error' in data &&
    typeof (data as { error?: unknown }).error === 'string'
  ) {
    return (data as { error: string }).error;
  }
  return status ? `${fallback} (${status})` : fallback;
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
  const res = await fetch(`/api/tools${query ? `?${query}` : ''}`, {
    signal: params.signal,
  });

  const data = await parseJsonSafe<ToolsListResponse>(res);
  if (!res.ok || !data) {
    throw new Error(extractApiError(data, 'Failed to fetch tools', res.status));
  }
  return data;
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
  const res = await fetch(`/api/agents${query ? `?${query}` : ''}`, {
    signal: params.signal,
  });

  const data = await parseJsonSafe<ToolsListResponse>(res);
  if (!res.ok || !data) {
    throw new Error(extractApiError(data, 'Failed to fetch AI agents', res.status));
  }
  return data;
}

export async function fetchToolBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<ToolWithGuide> {
  const res = await fetch(`/api/tools/${encodeURIComponent(slug)}`, {
    signal,
  });

  if (res.status === 404) {
    throw new Error('NOT_FOUND');
  }
  const data = await parseJsonSafe<ToolWithGuide>(res);
  if (!res.ok || !data) {
    throw new Error(extractApiError(data, 'Failed to load guide', res.status));
  }
  return data;
}

export async function upvoteToolBySlug(
  slug: string,
): Promise<{ slug: string; upvotes_count: number }> {
  const res = await fetch(`/api/tools/${encodeURIComponent(slug)}/upvote`, {
    method: 'POST',
    credentials: 'include',
  });
  const data = await parseJsonSafe<{ slug: string; upvotes_count: number }>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(data, 'Failed to upvote tool', res.status),
    );
  }
  return data;
}

export async function fetchAdminSession(): Promise<AdminAuthState> {
  const res = await fetch('/api/auth/me', {
    credentials: 'include',
  });
  if (!res.ok) {
    return { isAdmin: false, email: null, username: null };
  }
  const data = await parseJsonSafe<AdminAuthState>(res);
  return data ?? { isAdmin: false, email: null, username: null };
}

export async function loginAdmin(
  email: string,
  password: string,
): Promise<AdminAuthState> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = await parseJsonSafe<AdminAuthState>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(data, 'Invalid admin email or password.', res.status),
    );
  }
  return data;
}

export async function logoutAdmin(): Promise<AdminAuthState> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) {
    return { isAdmin: false, email: null, username: null };
  }
  const data = await parseJsonSafe<AdminAuthState>(res);
  return data ?? { isAdmin: false, email: null, username: null };
}

export async function submitCommunityTool(
  payload: CreateToolPayload,
): Promise<ToolWithGuide> {
  const res = await fetch('/api/tools/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await parseJsonSafe<ToolWithGuide>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(
        data,
        'Unable to submit tool. Please check your inputs.',
        res.status,
      ),
    );
  }

  return data;
}

export async function createTool(
  payload: CreateToolPayload,
): Promise<ToolWithGuide> {
  const res = await fetch('/api/admin/tools', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await parseJsonSafe<ToolWithGuide>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(
        data,
        'Unable to publish tool. Please check your inputs.',
        res.status,
      ),
    );
  }

  return data;
}

export async function fetchAdminTools(): Promise<Tool[]> {
  const res = await fetch('/api/admin/tools', {
    credentials: 'include',
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  const data = await parseJsonSafe<{ tools: Tool[] }>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(data, 'Failed to fetch admin tools', res.status),
    );
  }
  return data.tools;
}

export async function adminUpdateTool(
  slug: string,
  payload: UpdateToolPayload,
): Promise<ToolWithGuide> {
  const res = await fetch(`/api/admin/tools/${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<ToolWithGuide>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(data, 'Unable to update tool.', res.status),
    );
  }
  return data;
}

export async function adminApproveTool(slug: string): Promise<Tool> {
  const res = await fetch(
    `/api/admin/tools/${encodeURIComponent(slug)}/approve`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  const data = await parseJsonSafe<Tool>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(data, 'Unable to approve tool.', res.status),
    );
  }
  return data;
}

export async function adminRejectTool(slug: string): Promise<Tool> {
  const res = await fetch(
    `/api/admin/tools/${encodeURIComponent(slug)}/reject`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  const data = await parseJsonSafe<Tool>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(data, 'Unable to reject tool.', res.status),
    );
  }
  return data;
}

export async function adminDeleteTool(slug: string): Promise<void> {
  const res = await fetch(`/api/admin/tools/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await parseJsonSafe(res);
    throw new Error(
      extractApiError(data, 'Unable to delete tool.', res.status),
    );
  }
}

export async function adminSyncAgents(
  maxAgents = 75,
): Promise<AgentSyncSummary> {
  const res = await fetch('/api/admin/sync-agents', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ maxAgents }),
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  const data = await parseJsonSafe<AgentSyncSummary>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(data, 'Failed to sync AI agents from GitHub.', res.status),
    );
  }
  return data;
}

export async function subscribeDigest(
  email: string,
): Promise<{ email: string; created: boolean; total: number }> {
  const res = await fetch('/api/subscribers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  const data = await parseJsonSafe<{
    email: string;
    created: boolean;
    total: number;
  }>(res);
  if (!res.ok || !data) {
    throw new Error(
      extractApiError(data, 'Unable to subscribe with that email.', res.status),
    );
  }
  return data;
}

export async function fetchSubscriberCount(
  signal?: AbortSignal,
): Promise<{ total: number }> {
  const res = await fetch('/api/subscribers/count', { signal });
  if (!res.ok) {
    return { total: 0 };
  }
  const data = await parseJsonSafe<{ total: number }>(res);
  return data ?? { total: 0 };
}
