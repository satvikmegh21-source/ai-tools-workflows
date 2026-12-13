import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { motion } from 'motion/react';
import {
  buildCategoryFaqs,
  buildCategorySeo,
  categoryToSlug,
  slugToCategory,
  type InitialRouteData,
} from '@shared/seo';
import {
  PRICING_MODELS,
  TOOL_CATEGORIES,
  type Tool,
  type ToolCategory,
  type ToolsListResponse,
} from '@shared/types';
import { fetchTools, upvoteToolBySlug } from '@/api/client';
import { Header } from '@/components/Header';
import { ToolCard } from '@/components/ToolCard';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { CuratorBio } from '@/components/seo/CuratorBio';
import { FaqSection } from '@/components/seo/FaqSection';
import { SeoSync } from '@/components/seo/SeoSync';
import { AnnouncementBar } from '@/components/watermelon/AnnouncementBar';
import { ContinuousTabs } from '@/components/watermelon/ContinuousTabs';
import { FeedbackAction } from '@/components/watermelon/FeedbackAction';
import { Footer } from '@/components/watermelon/Footer';
import {
  LANDING_CONTAINER_VARIANTS,
  LandingScrollItem,
  LandingScrollSection,
} from '@/components/watermelon/LandingMotion';
import { NotFoundPage } from '@/pages/NotFoundPage';

import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';

interface CategoryPageProps {
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  upvotedSlugs: Set<string>;
  onRecordUpvote: (slug: string) => void;
  initialData?: InitialRouteData;
}

export function CategoryPage({
  onOpenSubmitModal,
  upvotedSlugs,
  onRecordUpvote,
  initialData,
}: CategoryPageProps) {
  const { slug = '' } = useParams<{ slug: string }>();
  const category = slugToCategory(slug);

  const hasMatchingInitial =
    initialData?.routeType === 'category' &&
    initialData.category === category &&
    Boolean(initialData.toolsData);

  const [data, setData] = useState<ToolsListResponse | null>(
    hasMatchingInitial ? (initialData?.toolsData ?? null) : null,
  );
  const [loading, setLoading] = useState(!hasMatchingInitial);
  const [error, setError] = useState<string | null>(null);
  const [pricing, setPricing] = useState<string>('All');
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setPricing('All');
  }, [slug]);

  useEffect(() => {
    if (!category) return;
    if (
      hasMatchingInitial &&
      pricing === 'All' &&
      retryToken === 0 &&
      data !== null
    ) {
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchTools({
      category,
      pricing: pricing === 'All' ? undefined : pricing,
      sort: 'popular',
      limit: 200,
      signal: controller.signal,
    })
      .then((res) => setData(res))
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setError(
          err instanceof Error ? err.message : 'Unable to load category tools.',
        );
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [category, pricing, retryToken, hasMatchingInitial]);

  if (!category) {
    return (
      <NotFoundPage
        onOpenSubmitModal={onOpenSubmitModal}
        initialData={initialData}
      />
    );
  }

  const tools = data?.tools ?? [];
  const totalTools = data?.categoryCounts?.All ?? tools.length;
  const faqs = buildCategoryFaqs(category, tools);
  const seo = buildCategorySeo(
    initialData?.baseUrl ||
      (typeof window !== 'undefined'
        ? window.location.origin
        : 'http://localhost:3001'),
    category,
    tools,
  );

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

  const pricingTabs = ['All', ...PRICING_MODELS].map((model) => ({
    id: model,
    label: model === 'All' ? 'All Models' : model,
  }));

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

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-10 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <Breadcrumbs
            items={[
              { name: 'Home', path: '/' },
              { name: category, path: `/category/${categoryToSlug(category)}` },
            ]}
          />

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-8">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-1 font-mono-code text-[11px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Category Track</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              {category}: AI Tools &amp; Workflow Guides
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Compare {tools.length} tested {category} platforms. Every entry includes direct links, transparent pricing labels, step-by-step setup workflows, and copy-ready prompts.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-5">
              <ContinuousTabs
                tabs={pricingTabs}
                activeId={pricing}
                onChange={setPricing}
                layoutId="category-pricing-tabs"
                tone="light"
                ariaLabel="Filter category by pricing"
              />
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Showing {tools.length} {tools.length === 1 ? 'tool' : 'tools'}
              </span>
            </div>
          </div>
        </div>

        {error ? (
          <FeedbackAction
            message={error}
            onRetry={() => setRetryToken((n) => n + 1)}
          />
        ) : loading && tools.length === 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="min-h-[224px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-6"
              />
            ))}
          </div>
        ) : tools.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-10 text-center">
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              No {category} tools match the selected pricing tier.
            </p>
            <button
              type="button"
              onClick={() => setPricing('All')}
              className="mt-4 cursor-pointer rounded-full bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
            >
              Show all {category} tools
            </button>
          </div>
        ) : (
          <motion.div
            key={`${slug}-${pricing}`}
            variants={LANDING_CONTAINER_VARIANTS}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {tools.map((tool, idx) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                index={idx}
                hasUpvoted={upvotedSlugs.has(tool.slug)}
                onUpvote={handleUpvote}
              />
            ))}
          </motion.div>
        )}

        {/* Sibling Category Tracks for crawlability */}
        <LandingScrollSection>
          <LandingScrollItem>
            <section
              aria-labelledby="other-categories-heading"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-6"
            >
              <h2
                id="other-categories-heading"
                className="font-mono-code text-xs font-semibold tracking-widest text-[var(--ink-muted)] uppercase"
              >
                {'//'} Explore Other AI Categories
              </h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {(TOOL_CATEGORIES as readonly ToolCategory[]).map((cat) => {
                  const catSlug = categoryToSlug(cat);
                  const active = cat === category;
                  return (
                    <Link
                      key={cat}
                      to={`/category/${catSlug}`}
                      aria-current={active ? 'page' : undefined}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {cat}
                    </Link>
                  );
                })}
              </div>
            </section>
          </LandingScrollItem>
        </LandingScrollSection>

        <LandingScrollSection>
          <LandingScrollItem>
            <FaqSection heading={`${category} FAQ`} faqs={faqs} />
          </LandingScrollItem>
        </LandingScrollSection>

        <LandingScrollSection>
          <LandingScrollItem>
            <CuratorBio />
          </LandingScrollItem>
        </LandingScrollSection>
      </main>

      <Footer onOpenSubmitModal={onOpenSubmitModal} totalTools={totalTools} />
    </div>
  );
}
