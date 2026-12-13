import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  Copy,
  GitBranch,
  Minus,
  Scale,
  Sparkles,
  X,
} from 'lucide-react';
import {
  formatInterfaceLabel,
  formatPricingTierLabel,
} from '@shared/developerMeta';
import { sanitizeHttpUrl } from '@shared/security';
import { buildCompareSeo, type InitialRouteData } from '@shared/seo';
import type { ToolWithGuide } from '@shared/types';
import { fetchCompareTools } from '@/api/client';
import { Header } from '@/components/Header';
import { ToolMonogram } from '@/components/ToolMonogram';
import { SeoSync } from '@/components/seo/SeoSync';
import { FeedbackAction } from '@/components/watermelon/FeedbackAction';
import { Footer } from '@/components/watermelon/Footer';
import { useCompare } from '@/context/CompareContext';

import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';

interface ComparePageProps {
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  initialData?: InitialRouteData;
}

interface ComparisonRowDef {
  id: string;
  label: string;
  differs: (items: ToolWithGuide[]) => boolean;
  renderCell: (tool: ToolWithGuide) => ReactNode;
}

function parseSlugList(raw: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => /^[a-z0-9][a-z0-9_-]*$/.test(s)),
    ),
  ).slice(0, 4);
}

function copyTextFallback(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).catch(() => {
      legacyCopyText(text);
    });
  }
  legacyCopyText(text);
  return Promise.resolve();
}

function legacyCopyText(text: string): void {
  if (typeof document === 'undefined') return;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
}

function resolveSetupComplexity(tool: ToolWithGuide): {
  label: string;
  detail: string;
} {
  const stepCount = tool.usage_guide?.steps?.length ?? 0;
  if (tool.is_open_source || tool.supports_local_models) {
    return {
      label: stepCount >= 4 ? 'Moderate (Self-Host / Config)' : 'Developer Friendly',
      detail: `${stepCount} playbook steps · ${tool.framework_or_stack || 'CLI / Repo setup'}`,
    };
  }
  return {
    label: stepCount <= 3 ? 'Low (Instant Cloud)' : 'Standard Workspace Setup',
    detail: `${stepCount} playbook steps · Hosted quickstart`,
  };
}

export function ComparePage({
  onOpenSubmitModal,
  initialData,
}: ComparePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectedSlugs, removeCompare } = useCompare();

  const urlSlugs = useMemo(
    () => parseSlugList(searchParams.get('tools') ?? searchParams.get('compare')),
    [searchParams],
  );
  const activeSlugs = urlSlugs.length > 0 ? urlSlugs : selectedSlugs;
  const activeSlugKey = activeSlugs.join(',');

  const ssrMatchesUrl =
    initialData?.routeType === 'compare' &&
    Boolean(initialData.compareTools) &&
    (initialData.compareSlugs ?? []).join(',') === activeSlugKey;

  const [tools, setTools] = useState<ToolWithGuide[]>(
    ssrMatchesUrl ? (initialData?.compareTools ?? []) : [],
  );
  const [loading, setLoading] = useState(
    !ssrMatchesUrl && activeSlugs.length > 0,
  );
  const [error, setError] = useState<string | null>(null);
  const [highlightDiffs, setHighlightDiffs] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  // Sync URL query ?tools= with active comparison slugs when entering /compare without query param.
  useEffect(() => {
    if (urlSlugs.length === 0 && selectedSlugs.length > 0) {
      const next = new URLSearchParams(searchParams);
      next.set('tools', selectedSlugs.join(','));
      setSearchParams(next, { replace: true });
    }
  }, [urlSlugs.length, selectedSlugs, searchParams, setSearchParams]);

  useEffect(() => {
    if (activeSlugs.length === 0) {
      setTools([]);
      setLoading(false);
      setError(null);
      return;
    }

    if (ssrMatchesUrl) {
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchCompareTools(activeSlugs, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setTools(result);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || (err as Error).name === 'AbortError') {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load tools for comparison.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [activeSlugKey, ssrMatchesUrl]);

  const handleRemoveFromMatrix = (slug: string) => {
    removeCompare(slug);
    const remaining = activeSlugs.filter((s) => s !== slug.toLowerCase());
    const next = new URLSearchParams(searchParams);
    next.delete('compare');
    if (remaining.length > 0) {
      next.set('tools', remaining.join(','));
    } else {
      next.delete('tools');
    }
    setSearchParams(next);
    setTools((prev) =>
      prev.filter((t) => t.slug.toLowerCase() !== slug.toLowerCase()),
    );
  };

  const handleCopyShareLink = async () => {
    if (typeof window === 'undefined') return;
    await copyTextFallback(window.location.href);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const rows: ComparisonRowDef[] = useMemo(
    () => [
      {
        id: 'type',
        label: 'Category & Type',
        differs: (items) =>
          new Set(
            items.map(
              (t) =>
                `${t.entry_type ?? 'tool'}:${
                  t.entry_type === 'agent' && t.agent_category
                    ? t.agent_category
                    : t.category
                }`,
            ),
          ).size > 1,
        renderCell: (tool) => (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2 py-0.5 font-mono-code text-[10px] font-semibold tracking-wider text-[var(--ink-primary)] uppercase">
              {tool.entry_type === 'agent' ? (
                <>
                  <Bot className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                  Autonomous Agent
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3 text-sky-500" aria-hidden="true" />
                  AI Tool
                </>
              )}
            </span>
            <p className="text-xs font-medium text-[var(--ink-secondary)]">
              {tool.entry_type === 'agent' && tool.agent_category
                ? tool.agent_category
                : tool.category}
            </p>
          </div>
        ),
      },
      {
        id: 'pricing',
        label: 'Pricing & Tier',
        differs: (items) =>
          new Set(
            items.map(
              (t) => `${t.pricing_model}:${t.pricing_tier ?? 'freemium'}`,
            ),
          ).size > 1,
        renderCell: (tool) => (
          <div className="space-y-1">
            <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-page)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
              {tool.pricing_model}
            </span>
            <p className="text-xs text-[var(--ink-muted)]">
              Tier: {formatPricingTierLabel(tool.pricing_tier)}
            </p>
          </div>
        ),
      },
      {
        id: 'opensource',
        label: 'Open Source & License',
        differs: (items) =>
          new Set(
            items.map(
              (t) => `${Boolean(t.is_open_source)}:${t.license ?? ''}`,
            ),
          ).size > 1,
        renderCell: (tool) => (
          <div className="flex items-start gap-2">
            {tool.is_open_source ? (
              <Check
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                aria-hidden="true"
              />
            ) : (
              <Minus
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
            )}
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                {tool.is_open_source ? 'Open Source' : 'Closed / Managed'}
              </p>
              <p className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                {tool.license || (tool.is_open_source ? 'Open Source' : 'Proprietary')}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: 'local',
        label: 'Local / Ollama Support',
        differs: (items) =>
          new Set(items.map((t) => Boolean(t.supports_local_models))).size > 1,
        renderCell: (tool) => (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              tool.supports_local_models
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
            }`}
          >
            {tool.supports_local_models ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Local / Ollama Ready
              </>
            ) : (
              <>
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                Cloud Hosted Only
              </>
            )}
          </span>
        ),
      },
      {
        id: 'mcp',
        label: 'MCP Support',
        differs: (items) =>
          new Set(items.map((t) => Boolean(t.supports_mcp))).size > 1,
        renderCell: (tool) => (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              tool.supports_mcp
                ? 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
            }`}
          >
            {tool.supports_mcp ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                MCP Compatible
              </>
            ) : (
              <>
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                No Native MCP
              </>
            )}
          </span>
        ),
      },
      {
        id: 'interfaces',
        label: 'Supported Interfaces',
        differs: (items) =>
          new Set(items.map((t) => (t.interfaces ?? ['web']).join(','))).size > 1,
        renderCell: (tool) => (
          <div className="flex flex-wrap gap-1.5">
            {(tool.interfaces && tool.interfaces.length > 0
              ? tool.interfaces
              : (['web'] as const)
            ).map((iface) => (
              <span
                key={iface}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2 py-0.5 font-mono-code text-[11px] font-medium text-[var(--ink-primary)]"
              >
                {formatInterfaceLabel(iface)}
              </span>
            ))}
          </div>
        ),
      },
      {
        id: 'workflow',
        label: 'Best-For Use Case & Setup',
        differs: () => true,
        renderCell: (tool) => {
          const setup = resolveSetupComplexity(tool);
          return (
            <div className="space-y-1.5 text-xs">
              <p className="leading-relaxed text-[var(--ink-primary)]">
                {tool.tagline}
              </p>
              <p className="font-medium text-[var(--ink-secondary)]">
                Setup: {setup.label}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {setup.detail}
              </p>
            </div>
          );
        },
      },
      {
        id: 'links',
        label: 'Launch & Playbook',
        differs: () => false,
        renderCell: (tool) => {
          const safeUrl = sanitizeHttpUrl(tool.official_url);
          const safeRepo = sanitizeHttpUrl(tool.repo_url);
          return (
            <div className="flex flex-wrap items-center gap-2">
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tactile-press inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  <span>Visit</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              <Link
                to={`/guide/${tool.slug}`}
                className="tactile-press inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Playbook</span>
              </Link>
              {safeRepo && safeRepo !== safeUrl && (
                <a
                  href={safeRepo}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${tool.name} GitHub repository`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Repo</span>
                </a>
              )}
            </div>
          );
        },
      },
    ],
    [],
  );

  const baseUrl =
    initialData?.baseUrl ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:3001');
  const seo = buildCompareSeo(
    baseUrl,
    tools.map((t) => t.name),
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <SeoSync seo={seo} baseUrl={initialData?.baseUrl} />
      <Header
        searchQuery=""
        onSearchChange={() => {}}
        onOpenSubmitModal={onOpenSubmitModal}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Directory</span>
            </Link>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                <Scale className="h-4 w-4 text-[var(--ink-primary)]" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                  Side-by-Side Comparison Matrix
                </h1>
                <p className="text-xs text-[var(--ink-secondary)] sm:text-sm">
                  Evaluate AI tools and autonomous agents across pricing, open-source license, local models, and MCP readiness.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={highlightDiffs}
              onClick={() => setHighlightDiffs((v) => !v)}
              className={`tactile-press inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                highlightDiffs
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  highlightDiffs ? 'bg-amber-500' : 'bg-[var(--ink-muted)]'
                }`}
              />
              <span>Highlight Differences</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              disabled={tools.length === 0}
              className="tactile-press inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  <span>Copied Shareable Link!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Shareable Comparison Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {error ? (
          <FeedbackAction
            message={error}
            onRetry={() => window.location.reload()}
          />
        ) : loading ? (
          <div className="h-80 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-6" />
        ) : tools.length < 2 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 text-center">
            <Scale className="mx-auto h-8 w-8 text-[var(--ink-muted)]" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold text-[var(--ink-primary)]">
              {tools.length === 1
                ? `Add 1 more tool to compare with ${tools[0].name}`
                : 'Select 2 to 4 tools or agents to compare'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--ink-secondary)]">
              Use the Compare toggle on any card in the directory, or jump straight into a popular developer matchup below.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                to="/"
                className="tactile-press inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                Browse Directory
              </Link>
              <Link
                to="/compare?tools=claude-sonnet,cursor,deepseek"
                className="tactile-press inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                Sample: Claude vs Cursor vs DeepSeek
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]/70">
                    <th
                      scope="col"
                      className="sticky left-0 z-20 min-w-[132px] border-r border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-4 align-middle font-mono-code text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase sm:min-w-[205px] sm:px-4"
                    >
                      Dimension ({tools.length})
                    </th>
                    {tools.map((tool) => (
                      <th
                        key={tool.slug}
                        scope="col"
                        className="min-w-[188px] px-3 py-4 align-top sm:min-w-[220px] sm:px-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/guide/${tool.slug}`}
                            className="group flex min-w-0 items-center gap-2.5"
                          >
                            <ToolMonogram
                              name={tool.name}
                              slug={tool.slug}
                              logoUrl={tool.logo_url}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[var(--ink-primary)] group-hover:underline">
                                {tool.name}
                              </p>
                              <p className="truncate text-[11px] font-normal text-[var(--ink-muted)]">
                                {tool.pricing_model}
                              </p>
                            </div>
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleRemoveFromMatrix(tool.slug)}
                            aria-label={`Remove ${tool.name}`}
                            className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-page)] hover:text-[var(--ink-primary)]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {rows.map((row) => {
                    const rowDiffers = row.differs(tools);
                    const emphasize = highlightDiffs && rowDiffers;
                    return (
                      <tr
                        key={row.id}
                        className={
                          emphasize
                            ? 'bg-amber-500/[0.045] transition-colors'
                            : 'transition-colors'
                        }
                      >
                        <th
                          scope="row"
                          className={`sticky left-0 z-10 border-r border-[var(--border-subtle)] px-3 py-4 align-top text-xs font-semibold text-[var(--ink-primary)] sm:px-4 ${
                            emphasize
                              ? 'bg-[var(--surface-card)] shadow-[inset_3px_0_0_0_rgb(245,158,11)]'
                              : 'bg-[var(--surface-card)]'
                          }`}
                        >
                          <div className="flex flex-col gap-1">
                            <span>{row.label}</span>
                            {emphasize && (
                              <span className="inline-flex w-fit items-center rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono-code text-[9px] font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-300">
                                Differs
                              </span>
                            )}
                          </div>
                        </th>
                        {tools.map((tool) => (
                          <td
                            key={`${row.id}-${tool.slug}`}
                            className="px-4 py-4 align-top"
                          >
                            {row.renderCell(tool)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
