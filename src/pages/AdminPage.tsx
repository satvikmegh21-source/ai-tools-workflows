import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { buildAdminSeo } from '@shared/seo';
import {
  PRICING_MODELS,
  TOOL_CATEGORIES,
  type AdminAuthState,
  type AgentSyncSummary,
  type EntryType,
  type PricingModel,
  type Tool,
  type ToolCategory,
  type ToolStatus,
} from '@shared/types';
import {
  DeveloperMetaFieldsInput,
  type DeveloperMetaDraft,
} from '@/components/DeveloperMetaFieldsInput';
import {
  adminApproveTool,
  adminDeleteTool,
  adminRejectTool,
  adminSyncAgents,
  adminUpdateTool,
  fetchAdminTools,
  loginAdmin,
} from '@/api/client';
import { SeoSync } from '@/components/seo/SeoSync';
import { ToolMonogram } from '@/components/ToolMonogram';
import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';
import {
  InlineAction,
  type InlineActionStatus,
} from '@/components/watermelon/inline-action';
import { cn } from '@/lib/utils';

interface AdminPageProps {
  auth: AdminAuthState;
  authLoaded: boolean;
  onAuthChange: (next: AdminAuthState) => void;
  onLogout: () => Promise<void>;
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  refreshSignal: number;
}

type StatusFilter = 'all' | ToolStatus;

export function AdminPage({
  auth,
  authLoaded,
  onAuthChange,
  onLogout,
  onOpenSubmitModal,
  refreshSignal,
}: AdminPageProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tools, setTools] = useState<Tool[]>([]);
  const [loadingTools, setLoadingTools] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | EntryType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [syncingAgents, setSyncingAgents] = useState(false);
  const [syncSummary, setSyncSummary] = useState<AgentSyncSummary | null>(null);

  const [editingTool, setEditingTool] = useState<Tool | null>(null);
  const [editName, setEditName] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<ToolCategory>('LLMs & Chat');
  const [editPricing, setEditPricing] = useState<PricingModel>('Freemium');
  const [editUrl, setEditUrl] = useState('');
  const [editFeatured, setEditFeatured] = useState(false);
  const [editDevMeta, setEditDevMeta] = useState<DeveloperMetaDraft>({
    isOpenSource: false,
    pricingTier: 'freemium',
    supportsLocalModels: false,
    supportsMcp: false,
    interfaces: ['web'],
    license: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editSaveStatus, setEditSaveStatus] =
    useState<InlineActionStatus>('idle');

  const seo = buildAdminSeo(location.pathname);

  const loadTools = useCallback(async () => {
    if (!auth.isAdmin) return;
    setLoadingTools(true);
    setActionError(null);
    try {
      const list = await fetchAdminTools();
      setTools(list);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load tools.';
      if (msg === 'UNAUTHORIZED') {
        onAuthChange({ isAdmin: false, email: null, username: null });
      } else {
        setActionError(msg);
      }
    } finally {
      setLoadingTools(false);
    }
  }, [auth.isAdmin, onAuthChange]);

  useEffect(() => {
    if (auth.isAdmin) {
      void loadTools();
    } else {
      setTools([]);
    }
  }, [auth.isAdmin, loadTools, refreshSignal]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const next = await loginAdmin(email.trim(), password);
      setPassword('');
      onAuthChange(next);
      if (location.pathname === '/admin/login') {
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Invalid admin email or password.',
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleApprove = async (slug: string) => {
    setBusySlug(slug);
    setActionError(null);
    try {
      const updated = await adminApproveTool(slug);
      setTools((prev) =>
        prev.map((item) => (item.slug === slug ? { ...item, ...updated } : item)),
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to approve tool.',
      );
    } finally {
      setBusySlug(null);
    }
  };

  const handleReject = async (slug: string) => {
    setBusySlug(slug);
    setActionError(null);
    try {
      const updated = await adminRejectTool(slug);
      setTools((prev) =>
        prev.map((item) => (item.slug === slug ? { ...item, ...updated } : item)),
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to reject tool.',
      );
    } finally {
      setBusySlug(null);
    }
  };

  const handleDelete = async (tool: Tool) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Delete "${tool.name}" permanently from Neon Postgres?`)
    ) {
      return;
    }
    setBusySlug(tool.slug);
    setActionError(null);
    try {
      await adminDeleteTool(tool.slug);
      setTools((prev) => prev.filter((item) => item.slug !== tool.slug));
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to delete tool.',
      );
    } finally {
      setBusySlug(null);
    }
  };

  const openEditModal = (tool: Tool) => {
    setEditingTool(tool);
    setEditName(tool.name);
    setEditTagline(tool.tagline);
    setEditDescription(tool.description);
    setEditCategory(tool.category);
    setEditPricing(tool.pricing_model);
    setEditUrl(tool.official_url);
    setEditFeatured(tool.is_featured);
    setEditSaveStatus('idle');
    setEditDevMeta({
      isOpenSource: Boolean(tool.is_open_source),
      pricingTier: tool.pricing_tier ?? 'freemium',
      supportsLocalModels: Boolean(tool.supports_local_models),
      supportsMcp: Boolean(tool.supports_mcp),
      interfaces:
        tool.interfaces && tool.interfaces.length > 0 ? tool.interfaces : ['web'],
      license: tool.license ?? '',
    });
  };

  const handleSyncAgents = async () => {
    setSyncingAgents(true);
    setActionError(null);
    setSyncSummary(null);
    try {
      const summary = await adminSyncAgents(75);
      setSyncSummary(summary);
      await loadTools();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sync AI agents.';
      if (msg === 'UNAUTHORIZED') {
        onAuthChange({ isAdmin: false, email: null, username: null });
      } else {
        setActionError(msg);
      }
    } finally {
      setSyncingAgents(false);
    }
  };

  const handleSaveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingTool || savingEdit) return;
    setSavingEdit(true);
    setEditSaveStatus('loading');
    setActionError(null);
    try {
      const updated = await adminUpdateTool(editingTool.slug, {
        name: editName.trim(),
        tagline: editTagline.trim(),
        description: editDescription.trim(),
        category: editCategory,
        pricing_model: editPricing,
        official_url: editUrl.trim(),
        is_featured: editFeatured,
        is_open_source: editDevMeta.isOpenSource,
        pricing_tier: editDevMeta.pricingTier,
        supports_local_models: editDevMeta.supportsLocalModels,
        supports_mcp: editDevMeta.supportsMcp,
        interfaces: editDevMeta.interfaces,
        license: editDevMeta.license.trim() || null,
      });
      setTools((prev) =>
        prev.map((item) =>
          item.slug === editingTool.slug ? { ...item, ...updated } : item,
        ),
      );
      setEditSaveStatus('success');
      window.setTimeout(() => {
        setEditingTool(null);
        setEditSaveStatus('idle');
      }, 550);
    } catch (err) {
      setEditSaveStatus('error');
      setActionError(
        err instanceof Error ? err.message : 'Unable to update tool.',
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let agents = 0;
    for (const tool of tools) {
      if (tool.status === 'pending') pending += 1;
      else if (tool.status === 'rejected') rejected += 1;
      else approved += 1;
      if (tool.entry_type === 'agent') agents += 1;
    }
    return { all: tools.length, pending, approved, rejected, agents };
  }, [tools]);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tools.filter((tool) => {
      const st = tool.status ?? 'approved';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (typeFilter !== 'all' && (tool.entry_type ?? 'tool') !== typeFilter)
        return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.slug.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        (tool.agent_category ?? '').toLowerCase().includes(q)
      );
    });
  }, [tools, statusFilter, typeFilter, searchQuery]);

  if (!authLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--surface-page)] p-6 text-sm text-[var(--ink-secondary)]">
        <SeoSync seo={seo} />
        Checking admin session...
      </div>
    );
  }

  if (!auth.isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface-page)] px-4 py-12 text-[var(--ink-primary)]">
        <SeoSync seo={seo} />
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-primary)]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                Admin Login
              </h1>
              <p className="text-xs text-[var(--ink-secondary)]">
                Sign in with your configured Admin Email and Password.
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              >
                {loginError}
              </div>
            )}

            <div>
              <label
                htmlFor="admin-email-input"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]"
              >
                Admin Email (ID)
              </label>
              <input
                id="admin-email-input"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:bg-[var(--surface-page)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password-input"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]"
              >
                Password
              </label>
              <input
                id="admin-password-input"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:bg-[var(--surface-page)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="tactile-press w-full cursor-pointer rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-60"
            >
              {loggingIn ? 'Signing in...' : 'Sign in to Admin'}
            </button>
          </form>

          <div className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-center">
            <Link
              to="/"
              className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Back to public directory
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <SeoSync seo={seo} />

      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--surface-page)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-sm font-semibold text-[var(--ink-primary)] sm:text-base">
                KoshAI Admin Console
              </h1>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Signed in as {auth.email || auth.username}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <span>Public Directory</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => void handleSyncAgents()}
              disabled={syncingAgents}
              className="tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-60 dark:text-emerald-300"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', syncingAgents && 'animate-spin')}
                aria-hidden="true"
              />
              <span>{syncingAgents ? 'Syncing Agents...' : 'Sync GitHub Agents'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenSubmitModal()}
              className="tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add New</span>
            </button>

            <button
              type="button"
              onClick={() => void onLogout()}
              className="tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 text-xs font-medium text-[var(--ink-primary)] hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/30 dark:hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { label: 'Total Indexed', value: counts.all },
            { label: 'AI Agents', value: counts.agents },
            { label: 'Pending Review', value: counts.pending },
            { label: 'Approved Live', value: counts.approved },
            { label: 'Rejected', value: counts.rejected },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
            >
              <p className="text-xs font-medium text-[var(--ink-secondary)]">
                {stat.label}
              </p>
              <p className="mt-1 text-2xl font-semibold text-[var(--ink-primary)]">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {syncSummary && (
          <div
            role="status"
            className="flex flex-col justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 sm:flex-row sm:items-center"
          >
            <div>
              <p className="font-semibold">
                GitHub AI Agent Sync Complete — {syncSummary.imported} imported,{' '}
                {syncSummary.updated} updated, {syncSummary.skipped} skipped (
                {syncSummary.totalFetched} unique agents processed)
              </p>
              <p className="mt-0.5 opacity-85">
                {syncSummary.sources
                  .map(
                    (s) =>
                      `${s.name}: ${s.ok ? `${s.fetched} parsed` : `error (${s.error ?? 'failed'})`}`,
                  )
                  .join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSyncSummary(null)}
              className="self-start rounded-lg px-2 py-1 text-[11px] font-medium hover:bg-emerald-500/20 sm:self-center"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `All (${counts.all})`],
                ['pending', `Pending (${counts.pending})`],
                ['approved', `Approved (${counts.approved})`],
                ['rejected', `Rejected (${counts.rejected})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={cn(
                  'cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  statusFilter === key
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {label}
              </button>
            ))}

            <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />

            {(
              [
                ['all', 'All Types'],
                ['tool', 'Tools'],
                ['agent', `Agents (${counts.agents})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={cn(
                  'cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  typeFilter === key
                    ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter tools by name or slug..."
              className="h-9 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] pr-3 pl-8 text-xs text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {actionError}
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          {loadingTools ? (
            <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
              Loading tools from Postgres...
            </div>
          ) : filteredTools.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
              No tools match the current filter.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {filteredTools.map((tool) => {
                const status = tool.status ?? 'approved';
                const isBusy = busySlug === tool.slug;
                return (
                  <div
                    key={tool.id}
                    className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <ToolMonogram
                        name={tool.name}
                        slug={tool.slug}
                        logoUrl={tool.logo_url}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                            {tool.name}
                          </span>
                          {tool.entry_type === 'agent' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              <Bot className="h-2.5 w-2.5" aria-hidden="true" />
                              Agent
                            </span>
                          )}
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
                              status === 'approved' &&
                                'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                              status === 'pending' &&
                                'bg-amber-500/15 text-amber-700 dark:text-amber-300',
                              status === 'rejected' &&
                                'bg-red-500/15 text-red-700 dark:text-red-300',
                            )}
                          >
                            {status}
                          </span>
                          <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                            {tool.entry_type === 'agent' && tool.agent_category
                              ? tool.agent_category
                              : tool.category}
                          </span>
                          <span className="text-[11px] text-[var(--ink-muted)]">
                            {tool.upvotes_count} upvotes
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-[var(--ink-secondary)]">
                          {tool.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApprove(tool.slug)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      {status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReject(tool.slug)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditModal(tool)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(tool)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-500/20 disabled:opacity-50 dark:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {editingTool && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => !savingEdit && setEditingTool(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Edit {editingTool.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingTool(null)}
                aria-label="Close edit modal"
                className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium">Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Tagline</label>
                <input
                  type="text"
                  required
                  value={editTagline}
                  onChange={(e) => setEditTagline(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as ToolCategory)
                    }
                    className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 text-sm"
                  >
                    {TOOL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Pricing
                  </label>
                  <select
                    value={editPricing}
                    onChange={(e) =>
                      setEditPricing(e.target.value as PricingModel)
                    }
                    className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 text-sm"
                  >
                    {PRICING_MODELS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Official URL
                </label>
                <input
                  type="url"
                  required
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={editFeatured}
                  onChange={(e) => setEditFeatured(e.target.checked)}
                />
                Featured tool
              </label>

              <DeveloperMetaFieldsInput
                value={editDevMeta}
                onChange={setEditDevMeta}
                variant="theme"
              />

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingTool(null)}
                  disabled={savingEdit}
                  className="cursor-pointer rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <InlineAction
                  type="submit"
                  variant="button"
                  status={editSaveStatus}
                  disabled={savingEdit}
                  actionText="Save Changes"
                  successText="Saved!"
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
