import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Scale, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import {
  BEST_COLLECTIONS,
  buildBestCollectionFaqs,
  buildBestCollectionSeo,
  getBestCollectionBySlug,
  type InitialRouteData,
} from '@shared/seo';
import type { Tool, ToolsListResponse } from '@shared/types';
import { fetchTools, upvoteToolBySlug } from '@/api/client';
import { Header } from '@/components/Header';
import { ToolCard } from '@/components/ToolCard';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { CuratorBio } from '@/components/seo/CuratorBio';
import { FaqSection } from '@/components/seo/FaqSection';
import { SeoSync } from '@/components/seo/SeoSync';
import { AnnouncementBar } from '@/components/watermelon/AnnouncementBar';
import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';
import { FeedbackAction } from '@/components/watermelon/FeedbackAction';
import { Footer } from '@/components/watermelon/Footer';
import {
  LANDING_CONTAINER_VARIANTS,
  LandingScrollItem,
  LandingScrollSection,
} from '@/components/watermelon/LandingMotion';
import { NotFoundPage } from '@/pages/NotFoundPage';

interface BestCollectionPageProps {
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  upvotedSlugs: Set<string>;
  onRecordUpvote: (slug: string) => void;
  initialData?: InitialRouteData;
}

export function BestCollectionPage({
  onOpenSubmitModal,
  upvotedSlugs,
  onRecordUpvote,
  initialData,
}: BestCollectionPageProps) {
  const { collectionSlug = '' } = useParams<{ collectionSlug: string }>();
  const collection = getBestCollectionBySlug(collectionSlug);

  const hasMatchingInitial =
    Boolean(collection) &&
    initialData?.routeType === 'best' &&
    initialData.collectionSlug === collection?.slug &&
    Boolean(initialData.toolsData);

  const [data, setData] = useState<ToolsListResponse | null>(
    hasMatchingInitial ? (initialData?.toolsData ?? null) : null,
  );
  const [loading, setLoading] = useState(!hasMatchingInitial);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [collectionSlug]);

  useEffect(() => {
    if (!collection) return;
    if (
      initialData?.routeType === 'best' &&
      initialData.collectionSlug === collection.slug &&
      initialData.toolsData &&
      retryToken === 0
    ) {
      setData(initialData.toolsData);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchTools({
      ...collection.filters,
      sort: 'popular',
      limit: 200,
      signal: controller.signal,
    })
      .then((res) => setData(res))
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load curated collection.',
        );
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [collection, retryToken, initialData]);

  if (!collection) {
    return (
      <NotFoundPage
        onOpenSubmitModal={onOpenSubmitModal}
        initialData={initialData}
      />
    );
  }

  const tools = data?.tools ?? [];
  const totalTools = data?.categoryCounts?.All ?? tools.length;
  const faqs = buildBestCollectionFaqs(collection, tools);
  const baseUrl =
    initialData?.baseUrl ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:3001');
  const seo = buildBestCollectionSeo(baseUrl, collection, tools);

  const topCompareSlugs = tools
    .slice(0, 3)
    .map((t) => t.slug)
    .join(',');

  const handleUpvote = (toolSlug: string) => {
    if (upvotedSlugs.has(toolSlug)) return;
    setData((prev) =>
      prev
        ? {
            ...prev,
            tools: prev.tools.map((t: Tool) =>
              t.slug === toolSlug
                ? { ...t, upvotes_count: t.upvotes_count + 1 }
                : t,
            ),
          }
        : prev,
    );
    onRecordUpvote(toolSlug);
    upvoteToolBySlug(toolSlug).catch(() => {});
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <SeoSync seo={seo} baseUrl={initialData?.baseUrl} />
      <AnnouncementBar />

      <Header
        searchQuery=""
        onSearchChange={() => {}}
        onOpenSubmitModal={onOpenSubmitModal}
        showSearch={false}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <Breadcrumbs
            items={[
              { name: 'Home', path: '/' },
              { name: collection.navLabel, path: `/best/${collection.slug}` },
            ]}
          />

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xs sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  <span>{collection.eyebrow}</span>
                </div>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                  {collection.headline}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
                  {collection.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {tools.length >= 2 && (
                  <Link
                    to={`/compare?tools=${encodeURIComponent(topCompareSlugs)}`}
                    className="tactile-press inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90"
                  >
                    <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Compare Top {Math.min(3, tools.length)}</span>
                  </Link>
                )}
                <Link
                  to="/"
                  className="tactile-press inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  <span>Full Directory</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>
        </div>

        {/* Programmatic collection switcher */}
        <div
          aria-label="Browse curated AI collections"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible lg:pb-0"
        >
          {BEST_COLLECTIONS.map((item) => {
            const active = item.slug === collection.slug;
            return (
              <Link
                key={item.slug}
                to={`/best/${item.slug}`}
                className={`tactile-press shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {item.navLabel}
              </Link>
            );
          })}
        </div>

        {/* Collection Results */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="min-h-[260px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]"
              />
            ))}
          </div>
        ) : error ? (
          <FeedbackAction
            message={error}
            onRetry={() => setRetryToken((n) => n + 1)}
          />
        ) : tools.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 text-center">
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              No tools matched this collection yet.
            </p>
            <Link
              to="/"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] hover:underline"
            >
              Browse full directory
            </Link>
          </div>
        ) : (
          <section aria-label={`${collection.navLabel} list`} className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
              <span>
                Showing <strong className="text-[var(--ink-primary)]">{tools.length}</strong> curated{' '}
                {tools.length === 1 ? 'listing' : 'listings'}
              </span>
              <span className="font-mono-code text-[11px] uppercase">
                Sorted by Popularity
              </span>
            </div>

            <motion.div
              variants={LANDING_CONTAINER_VARIANTS}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {tools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  hasUpvoted={upvotedSlugs.has(tool.slug)}
                  onUpvote={handleUpvote}
                />
              ))}
            </motion.div>
          </section>
        )}

        <LandingScrollSection>
          <LandingScrollItem>
            <FaqSection
              heading={`${collection.navLabel} — Frequently Asked Questions`}
              faqs={faqs}
            />
          </LandingScrollItem>
        </LandingScrollSection>

        <LandingScrollSection>
          <LandingScrollItem>
            <CuratorBio compact />
          </LandingScrollItem>
        </LandingScrollSection>
      </main>

      <Footer onOpenSubmitModal={onOpenSubmitModal} totalTools={totalTools} />
    </div>
  );
}
