import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Minus,
  Scale,
  Sparkles,
} from 'lucide-react';
import {
  formatInterfaceLabel,
  formatPricingTierLabel,
} from '@shared/developerMeta';
import { sanitizeHttpUrl } from '@shared/security';
import {
  buildAlternativesFaqs,
  buildAlternativesSeo,
  categoryToSlug,
  type InitialRouteData,
} from '@shared/seo';
import type { Tool, ToolWithGuide } from '@shared/types';
import { fetchToolAlternatives, upvoteToolBySlug } from '@/api/client';
import { Header } from '@/components/Header';
import { ToolCard } from '@/components/ToolCard';
import { ToolMonogram } from '@/components/ToolMonogram';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { CuratorBio } from '@/components/seo/CuratorBio';
import { FaqSection } from '@/components/seo/FaqSection';
import { SeoSync } from '@/components/seo/SeoSync';
import { AnnouncementBar } from '@/components/watermelon/AnnouncementBar';
import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';
import { FeedbackAction } from '@/components/watermelon/FeedbackAction';
import { Footer } from '@/components/watermelon/Footer';
import {
  LandingScrollItem,
  LandingScrollSection,
} from '@/components/watermelon/LandingMotion';
import { useOptionalCompare } from '@/context/CompareContext';
import { NotFoundPage } from '@/pages/NotFoundPage';

interface AlternativesPageProps {
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  upvotedSlugs: Set<string>;
  onRecordUpvote: (slug: string) => void;
  initialData?: InitialRouteData;
}

export function AlternativesPage({
  onOpenSubmitModal,
  upvotedSlugs,
  onRecordUpvote,
  initialData,
}: AlternativesPageProps) {
  const { slug = '' } = useParams<{ slug: string }>();
  const compareCtx = useOptionalCompare();

  const hasInitial =
    initialData?.routeType === 'alternatives' &&
    initialData.alternativesTarget?.slug === slug;

  const [target, setTarget] = useState<ToolWithGuide | null>(
    hasInitial ? (initialData?.alternativesTarget ?? null) : null,
  );
  const [alternatives, setAlternatives] = useState<Tool[]>(
    hasInitial ? (initialData?.alternativesList ?? []) : [],
  );
  const [loading, setLoading] = useState(!hasInitial);
  const [notFound, setNotFound] = useState(
    initialData?.routeType === 'not-found' &&
      initialData.path === `/alternatives/${slug}`,
  );
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    if (
      initialData?.routeType === 'alternatives' &&
      initialData.alternativesTarget?.slug === slug &&
      retryToken === 0
    ) {
      setTarget(initialData.alternativesTarget);
      setAlternatives(initialData.alternativesList ?? []);
      setLoading(false);
      setNotFound(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError(null);

    fetchToolAlternatives(slug, controller.signal)
      .then((res) => {
        setTarget(res.target);
        setAlternatives(res.alternatives);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        if (err instanceof Error && err.message === 'NOT_FOUND') {
          setNotFound(true);
        } else {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load alternatives.',
          );
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [slug, retryToken, initialData]);

  if (notFound) {
    return (
      <NotFoundPage
        onOpenSubmitModal={onOpenSubmitModal}
        initialData={initialData}
      />
    );
  }

  const baseUrl =
    initialData?.baseUrl ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:3001');

  const seo = target
    ? buildAlternativesSeo(baseUrl, target, alternatives)
    : null;
  const faqs = target ? buildAlternativesFaqs(target, alternatives) : [];
  const openOrFreeCount = alternatives.filter(
    (item) =>
      item.is_open_source ||
      item.pricing_tier === 'free' ||
      item.pricing_tier === 'byok',
  ).length;
  const compareQuery = target
    ? [target.slug, ...alternatives.slice(0, 2).map((a) => a.slug)].join(',')
    : '';

  const handleUpvote = (altSlug: string) => {
    if (upvotedSlugs.has(altSlug)) return;
    setAlternatives((prev) =>
      prev.map((item) =>
        item.slug === altSlug
          ? { ...item, upvotes_count: item.upvotes_count + 1 }
          : item,
      ),
    );
    onRecordUpvote(altSlug);
    upvoteToolBySlug(altSlug).catch(() => {});
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      {seo && <SeoSync seo={seo} baseUrl={initialData?.baseUrl} />}
      <AnnouncementBar />

      <Header
        searchQuery=""
        onSearchChange={() => {}}
        onOpenSubmitModal={onOpenSubmitModal}
        showSearch={false}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <Link
            to={target ? `/tool/${target.slug}` : '/'}
            className="tactile-press mb-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{target ? `Back to ${target.name}` : 'Back to Directory'}</span>
          </Link>

          {target && (
            <Breadcrumbs
              items={[
                { name: 'Home', path: '/' },
                { name: target.category, path: `/category/${categoryToSlug(target.category)}` },
                { name: target.name, path: `/tool/${target.slug}` },
                {
                  name: `${target.name} Alternatives`,
                  path: `/alternatives/${target.slug}`,
                },
              ]}
            />
          )}
        </div>

        {loading ? (
          <div className="space-y-6">
            <div className="min-h-[180px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]" />
            <div className="min-h-[280px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]" />
          </div>
        ) : error || !target ? (
          <FeedbackAction
            message={error ?? 'Failed to load alternatives.'}
            onRetry={() => setRetryToken((n) => n + 1)}
          />
        ) : (
          <>
            {/* Hero Summary */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xs sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <ToolMonogram
                    name={target.name}
                    slug={target.slug}
                    logoUrl={target.logo_url}
                    size="lg"
                    priority
                  />
                  <div>
                    <div className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                      <span>{target.category} Alternatives</span>
                    </div>
                    <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                      Best Open-Source &amp; Free Alternatives to {target.name} (2026)
                    </h1>
                    <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                      Evaluating alternatives to <strong>{target.name}</strong> ({target.pricing_model})?
                      We ranked <strong>{alternatives.length}</strong> vetted tools and agents in{' '}
                      {target.category} and adjacent developer workflows, prioritizing{' '}
                      <strong>{openOrFreeCount}</strong> open-source and free/BYOK options first.
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-col sm:items-end">
                  <Link
                    to={`/compare?tools=${encodeURIComponent(compareQuery)}`}
                    className="tactile-press inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90"
                  >
                    <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Compare Side-by-Side</span>
                  </Link>
                  <Link
                    to={`/tool/${target.slug}`}
                    className="tactile-press inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                  >
                    <span>{target.name} Playbook</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>

            {/* Quick Comparison Summary Table */}
            {alternatives.length > 0 && (
              <section aria-labelledby="alt-matrix-heading" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="alt-matrix-heading"
                    className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]"
                  >
                    Quick Alternatives Comparison
                  </h2>
                  <span className="text-xs text-[var(--ink-muted)]">
                    Open-source &amp; free/BYOK ranked first
                  </span>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-mono-code text-[11px] text-[var(--ink-muted)] uppercase">
                        <th className="px-4 py-3 font-semibold">Tool / Agent</th>
                        <th className="px-4 py-3 font-semibold">Pricing</th>
                        <th className="px-4 py-3 font-semibold">Open Source</th>
                        <th className="px-4 py-3 font-semibold">Local / Ollama</th>
                        <th className="px-4 py-3 font-semibold">MCP</th>
                        <th className="px-4 py-3 font-semibold">Interfaces</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {alternatives.slice(0, 10).map((alt) => {
                        const selected = compareCtx?.isSelected(alt.slug) ?? false;
                        return (
                          <tr
                            key={alt.id}
                            className="transition-colors hover:bg-[var(--surface-subtle)]/60"
                          >
                            <td className="px-4 py-3">
                              <Link
                                to={`/tool/${alt.slug}`}
                                className="flex items-center gap-2.5 font-semibold text-[var(--ink-primary)] hover:underline"
                              >
                                <ToolMonogram
                                  name={alt.name}
                                  slug={alt.slug}
                                  logoUrl={alt.logo_url}
                                  size="sm"
                                />
                                <div>
                                  <div>{alt.name}</div>
                                  <div className="text-[11px] font-normal text-[var(--ink-muted)]">
                                    {alt.category}
                                  </div>
                                </div>
                              </Link>
                            </td>
                            <td className="px-4 py-3 text-[var(--ink-secondary)]">
                              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]">
                                {alt.pricing_tier
                                  ? formatPricingTierLabel(alt.pricing_tier)
                                  : alt.pricing_model}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {alt.is_open_source ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  {alt.license || 'Yes'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
                                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                  No
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {alt.supports_local_models ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  Ollama
                                </span>
                              ) : (
                                <span className="text-[var(--ink-muted)]">Cloud</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {alt.supports_mcp ? (
                                <span className="inline-flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-300">
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  MCP
                                </span>
                              ) : (
                                <span className="text-[var(--ink-muted)]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono-code text-[11px] text-[var(--ink-secondary)]">
                              {alt.interfaces && alt.interfaces.length > 0
                                ? alt.interfaces.map(formatInterfaceLabel).join(', ')
                                : 'Web'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {compareCtx && (
                                  <button
                                    type="button"
                                    onClick={() => compareCtx.toggleCompare(alt)}
                                    className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-medium ${
                                      selected
                                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                                        : 'border-[var(--border-subtle)] bg-[var(--surface-page)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                                    }`}
                                  >
                                    {selected ? 'Added' : 'Compare'}
                                  </button>
                                )}
                                <Link
                                  to={`/tool/${alt.slug}`}
                                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                                >
                                  Guide
                                </Link>
                                <a
                                  href={sanitizeHttpUrl(alt.official_url) ?? '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Visit ${alt.name}`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                                >
                                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Detailed Alternative Cards */}
            {alternatives.length > 0 && (
              <section aria-labelledby="alt-cards-heading" className="space-y-4">
                <h2
                  id="alt-cards-heading"
                  className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]"
                >
                  All {alternatives.length} Ranked {target.name} Alternatives
                </h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {alternatives.map((alt) => (
                    <ToolCard
                      key={alt.id}
                      tool={alt}
                      hasUpvoted={upvotedSlugs.has(alt.slug)}
                      onUpvote={handleUpvote}
                    />
                  ))}
                </div>
              </section>
            )}

            <LandingScrollSection>
              <LandingScrollItem>
                <FaqSection
                  heading={`${target.name} Alternatives — Frequently Asked Questions`}
                  faqs={faqs}
                />
              </LandingScrollItem>
            </LandingScrollSection>

            <LandingScrollSection>
              <LandingScrollItem>
                <CuratorBio compact />
              </LandingScrollItem>
            </LandingScrollSection>
          </>
        )}
      </main>

      <Footer onOpenSubmitModal={onOpenSubmitModal} />
    </div>
  );
}
