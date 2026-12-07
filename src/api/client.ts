import type {
  AdminAuthState,
  CreateToolPayload,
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
  sort?: SortOption;
  page?: number;
  limit?: number;
  signal?: AbortSignal;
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
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const query = qs.toString();
  const res = await fetch(`/api/tools${query ? `?${query}` : ''}`, {
    signal: params.signal,
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch tools (${res.status})`);
  }
  return (await res.json()) as ToolsListResponse;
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
  if (!res.ok) {
    throw new Error(`Failed to load guide (${res.status})`);
  }
  return (await res.json()) as ToolWithGuide;
}

export async function upvoteToolBySlug(
  slug: string,
): Promise<{ slug: string; upvotes_count: number }> {
  const res = await fetch(`/api/tools/${encodeURIComponent(slug)}/upvote`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error(`Failed to upvote tool (${res.status})`);
  }
  return (await res.json()) as { slug: string; upvotes_count: number };
}

export async function fetchAdminSession(): Promise<AdminAuthState> {
  const res = await fetch('/api/auth/me', {
    credentials: 'include',
  });
  if (!res.ok) {
    return { isAdmin: false, email: null, username: null };
  }
  return (await res.json()) as AdminAuthState;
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

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : 'Invalid admin email or password.',
    );
  }
  return data as AdminAuthState;
}

export async function logoutAdmin(): Promise<AdminAuthState> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) {
    return { isAdmin: false, email: null, username: null };
  }
  return (await res.json()) as AdminAuthState;
}

export async function submitCommunityTool(
  payload: CreateToolPayload,
): Promise<ToolWithGuide> {
  const res = await fetch('/api/tools/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : 'Unable to submit tool. Please check your inputs.';
    throw new Error(message);
  }

  return data as ToolWithGuide;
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

  const data = await res.json();
  if (!res.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : 'Unable to publish tool. Please check your inputs.';
    throw new Error(message);
  }

  return data as ToolWithGuide;
}

export async function fetchAdminTools(): Promise<Tool[]> {
  const res = await fetch('/api/admin/tools', {
    credentials: 'include',
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error(`Failed to fetch admin tools (${res.status})`);
  }
  const data = (await res.json()) as { tools: Tool[] };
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Unable to update tool.',
    );
  }
  return data as ToolWithGuide;
}

export async function adminApproveTool(slug: string): Promise<Tool> {
  const res = await fetch(
    `/api/admin/tools/${encodeURIComponent(slug)}/approve`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Unable to approve tool.',
    );
  }
  return data as Tool;
}

export async function adminRejectTool(slug: string): Promise<Tool> {
  const res = await fetch(
    `/api/admin/tools/${encodeURIComponent(slug)}/reject`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Unable to reject tool.',
    );
  }
  return data as Tool;
}

export async function adminDeleteTool(slug: string): Promise<void> {
  const res = await fetch(`/api/admin/tools/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Unable to delete tool.',
    );
  }
}

export async function subscribeDigest(
  email: string,
): Promise<{ email: string; created: boolean; total: number }> {
  const res = await fetch('/api/subscribers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : 'Unable to subscribe with that email.',
    );
  }
  return data as { email: string; created: boolean; total: number };
}

export async function fetchSubscriberCount(
  signal?: AbortSignal,
): Promise<{ total: number }> {
  const res = await fetch('/api/subscribers/count', { signal });
  if (!res.ok) {
    return { total: 0 };
  }
  return (await res.json()) as { total: number };
}
