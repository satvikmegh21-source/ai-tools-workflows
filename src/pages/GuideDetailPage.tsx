import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  GitBranch,
  Lightbulb,
  ListChecks,
  PlayCircle,
  Scale,
  Sparkles,
  Star,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  formatInterfaceLabel,
  formatPricingTierLabel,
} from '@shared/developerMeta';
import {
  buildToolFaqs,
  buildToolRouteSeo,
  buildToolSeo,
  categoryToSlug,
  type InitialRouteData,
} from '@shared/seo';
import { sanitizeHttpUrl } from '@shared/security';
import type { Tool, ToolWithGuide } from '@shared/types';
import { fetchToolBySlug, upvoteToolBySlug } from '@/api/client';
import { Header } from '@/components/Header';
import { ToolMonogram } from '@/components/ToolMonogram';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { CuratorBio } from '@/components/seo/CuratorBio';
import { FaqSection } from '@/components/seo/FaqSection';
import { SeoSync } from '@/components/seo/SeoSync';
import {
  ContinuousTabs,
  type ContinuousTabItem,
} from '@/components/watermelon/ContinuousTabs';
import { CopyBlock } from '@/components/watermelon/CopyBlock';
import { FeedbackAction } from '@/components/watermelon/FeedbackAction';
import { Footer } from '@/components/watermelon/Footer';
import { InlineShareToast } from '@/components/watermelon/InlineShareToast';
import {
  LandingScrollItem,
  LandingScrollSection,
  LandingUpvoteButton,
} from '@/components/watermelon/LandingMotion';
import { useOptionalCompare } from '@/context/CompareContext';
import { ShimmerButton } from '@/components/watermelon/ShimmerButton';
import { NotFoundPage } from '@/pages/NotFoundPage';

import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';

interface GuideDetailPageProps {
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  upvotedSlugs: Set<string>;
  onRecordUpvote: (slug: string) => void;
  initialData?: InitialRouteData;
}

type GuideSectionTab = 'all' | 'agents' | 'playbook' | 'prompts' | 'practices';

function FormattedText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <code
              key={idx}
              className="font-mono-code rounded-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[12px] text-[var(--ink-primary)]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

export function GuideDetailPage({
  onOpenSubmitModal,
  upvotedSlugs,
  onRecordUpvote,
  initialData,
}: GuideDetailPageProps) {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const isToolRoute = location.pathname.startsWith('/tool/');

  const hasInitialTool =
    (initialData?.routeType === 'guide' || initialData?.routeType === 'tool') &&
    initialData.toolDetail?.slug === slug;

  const [tool, setTool] = useState<ToolWithGuide | null>(
    hasInitialTool ? (initialData?.toolDetail ?? null) : null,
  );
  const [relatedTools, setRelatedTools] = useState<Tool[]>(
    hasInitialTool
      ? (initialData?.relatedTools ??
          initialData?.toolDetail?.related_tools ??
          [])
      : [],
  );
  const [loading, setLoading] = useState(!hasInitialTool);
  const [notFound, setNotFound] = useState(
    initialData?.routeType === 'not-found' &&
      (initialData.path === `/guide/${slug}` ||
        initialData.path === `/tool/${slug}`),
  );
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<GuideSectionTab>('all');
  const [retryCount, setRetryCount] = useState(0);
  const compareCtx = useOptionalCompare();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setActiveTab('all');
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    if (
      (initialData?.routeType === 'guide' ||
        initialData?.routeType === 'tool') &&
      initialData.toolDetail?.slug === slug &&
      retryCount === 0
    ) {
      setTool(initialData.toolDetail);
      setRelatedTools(
        initialData.relatedTools ?? initialData.toolDetail.related_tools ?? [],
      );
      setLoading(false);
      setNotFound(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError(null);

    fetchToolBySlug(slug, controller.signal)
      .then((res) => {
        setTool(res);
        setRelatedTools(res.related_tools ?? []);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        if (err instanceof Error && err.message === 'NOT_FOUND') {
          setNotFound(true);
        } else {
          setError(
            err instanceof Error ? err.message : 'Unable to load usage guide.',
          );
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [slug, retryCount, initialData]);

  const handleUpvote = () => {
    if (!tool || upvotedSlugs.has(tool.slug)) return;
    setTool((prev) =>
      prev ? { ...prev, upvotes_count: prev.upvotes_count + 1 } : prev,
    );
    onRecordUpvote(tool.slug);

    upvoteToolBySlug(tool.slug)
      .then((res) => {
        setTool((prev) =>
          prev ? { ...prev, upvotes_count: res.upvotes_count } : prev,
        );
      })
      .catch(() => {
        setTool((prev) =>
          prev
            ? { ...prev, upvotes_count: Math.max(0, prev.upvotes_count - 1) }
            : prev,
        );
      });
  };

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

  const toolSeo = tool
    ? isToolRoute
      ? buildToolRouteSeo(baseUrl, tool)
      : buildToolSeo(baseUrl, tool)
    : null;
  const toolFaqs = tool ? buildToolFaqs(tool) : [];
  const catSlug = tool ? categoryToSlug(tool.category) : '';

  const sectionTabs: ContinuousTabItem[] = tool
    ? [
        {
          id: 'all',
          label: 'Full Guide',
          icon: <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />,
        },
        ...(tool.usage_guide.agents && tool.usage_guide.agents.length > 0
          ? [
              {
                id: 'agents',
                label: 'Agents & Models',
                badge: tool.usage_guide.agents.length,
                icon: <Bot className="h-3.5 w-3.5" aria-hidden="true" />,
              },
            ]
          : []),
        {
          id: 'playbook',
          label: 'Playbook',
          badge: tool.usage_guide.steps.length,
          icon: <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />,
        },
        ...(tool.usage_guide.starter_prompts.length > 0
          ? [
              {
                id: 'prompts',
                label: 'Starter Prompts',
                badge: tool.usage_guide.starter_prompts.length,
                icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />,
              },
            ]
          : []),
        ...(tool.usage_guide.best_practices.length > 0
          ? [
              {
                id: 'practices',
                label: 'Best Practices',
                badge: tool.usage_guide.best_practices.length,
                icon: <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />,
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      {toolSeo && <SeoSync seo={toolSeo} baseUrl={initialData?.baseUrl} />}
      <Header
        searchQuery=""
        onSearchChange={() => {}}
        onOpenSubmitModal={onOpenSubmitModal}
        showSearch={false}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="tactile-press inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to AI Directory
          </Link>

          {tool && <InlineShareToast label={`koshai/guide/${tool.slug}`} />}
        </div>

        {loading ? (
          <div className="mt-6 space-y-6">
            <div className="min-h-[176px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]" />
            <div className="min-h-[256px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]" />
          </div>
        ) : error || !tool ? (
          <div className="mt-8">
            <FeedbackAction
              message={error ?? 'Failed to load guide.'}
              onRetry={() => setRetryCount((n) => n + 1)}
            />
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 space-y-8"
          >
            <Breadcrumbs
              items={[
                { name: 'Home', path: '/' },
                { name: tool.category, path: `/category/${catSlug}` },
                { name: `${tool.name} Guide`, path: `/guide/${tool.slug}` },
              ]}
            />

            {/* Tool Header Card — Single H1 */}
            <section className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xs sm:p-8">
              <div
                aria-hidden="true"
                className="bg-editorial-grid pointer-events-none absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_at_top_right,black_15%,transparent_70%)]"
              />

              <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <ToolMonogram
                    name={tool.name}
                    slug={tool.slug}
                    logoUrl={tool.logo_url}
                    size="lg"
                    priority
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {tool.entry_type === 'agent' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <Bot className="h-3 w-3" aria-hidden="true" />
                          AI Agent
                        </span>
                      )}
                      <Link
                        to={`/category/${catSlug}`}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                      >
                        {tool.entry_type === 'agent' && tool.agent_category
                          ? tool.agent_category
                          : tool.category}
                      </Link>
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-primary)]">
                        {tool.pricing_model}
                      </span>
                      {tool.entry_type === 'agent' && tool.framework_or_stack && (
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-page)] px-2.5 py-0.5 font-mono-code text-[11px] text-[var(--ink-secondary)]">
                          {tool.framework_or_stack}
                        </span>
                      )}
                      {tool.entry_type === 'agent' &&
                        typeof tool.stars_count === 'number' &&
                        tool.stars_count > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 font-mono-code text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                            {tool.stars_count.toLocaleString('en-US')} stars
                          </span>
                        )}
                      {tool.pricing_tier && (
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-page)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                          {formatPricingTierLabel(tool.pricing_tier)}
                        </span>
                      )}
                      {tool.is_open_source && (
                        <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                          Open Source{tool.license ? ` · ${tool.license}` : ''}
                        </span>
                      )}
                      {tool.supports_local_models && (
                        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          Local / Ollama
                        </span>
                      )}
                      {tool.supports_mcp && (
                        <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                          MCP Support
                        </span>
                      )}
                      {tool.interfaces && tool.interfaces.length > 0 && (
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-0.5 font-mono-code text-[11px] text-[var(--ink-secondary)]">
                          {tool.interfaces.map(formatInterfaceLabel).join(' · ')}
                        </span>
                      )}
                    </div>
                    <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                      {tool.name}: How to Use &amp; Best Prompts
                    </h1>
                    <p className="mt-2 text-sm font-medium text-[var(--ink-primary)]">
                      {tool.tagline}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5 sm:flex-col sm:items-end">
                  <a
                    href={sanitizeHttpUrl(tool.official_url) ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group/ext"
                  >
                    <ShimmerButton
                      type="button"
                      tabIndex={-1}
                      className="cursor-pointer px-4 py-2.5 text-xs"
                    >
                      <span>
                        {tool.entry_type === 'agent' ? 'Visit Agent' : 'Visit Platform'}
                      </span>
                      <ArrowUpRight
                        className="arrow-external-icon h-4 w-4"
                        aria-hidden="true"
                      />
                    </ShimmerButton>
                  </a>

                  {tool.entry_type === 'agent' &&
                    sanitizeHttpUrl(tool.repo_url) &&
                    sanitizeHttpUrl(tool.repo_url) !== sanitizeHttpUrl(tool.official_url) && (
                      <a
                        href={sanitizeHttpUrl(tool.repo_url) ?? '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tactile-press inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                      >
                        <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>GitHub Repo</span>
                      </a>
                    )}

                  <div className="flex flex-wrap items-center gap-2">
                    <LandingUpvoteButton
                      toolName={tool.name}
                      count={tool.upvotes_count}
                      hasUpvoted={upvotedSlugs.has(tool.slug)}
                      onClick={handleUpvote}
                      layout="horizontal"
                    />

                    {compareCtx && (
                      <button
                        type="button"
                        aria-pressed={compareCtx.isSelected(tool.slug)}
                        onClick={() => compareCtx.toggleCompare(tool)}
                        className={`tactile-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                          compareCtx.isSelected(tool.slug)
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {compareCtx.isSelected(tool.slug) ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {compareCtx.isSelected(tool.slug)
                            ? 'Comparing'
                            : 'Compare'}
                        </span>
                      </button>
                    )}

                    <Link
                      to={`/alternatives/${tool.slug}`}
                      className="tactile-press inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    >
                      <span>Alternatives</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            <CuratorBio compact />

            {/* Section View Switcher */}
            <div className="no-scrollbar flex items-center justify-between gap-3 overflow-x-auto py-1">
              <ContinuousTabs
                tabs={sectionTabs}
                activeId={activeTab}
                onChange={(id) => setActiveTab(id as GuideSectionTab)}
                layoutId="guide-section-tabs"
                tone="dark"
                ariaLabel="Guide sections"
              />
            </div>

            {activeTab === 'all' && (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                  How to Work With {tool.name} Effectively
                </h2>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    <FormattedText text={tool.usage_guide.overview} />
                  </p>
                  {sanitizeHttpUrl(tool.usage_guide.video_tutorial_url) && (
                    <a
                      href={sanitizeHttpUrl(tool.usage_guide.video_tutorial_url) ?? '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tactile-press mt-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                    >
                      <PlayCircle className="h-4 w-4" aria-hidden="true" />
                      Watch video walkthrough ↗
                    </a>
                  )}
                </div>
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'agents') &&
              tool.usage_guide.agents &&
              tool.usage_guide.agents.length > 0 && (
                <section id="agents" className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-[var(--ink-primary)]" aria-hidden="true" />
                    <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                      {tool.name} Models, Agents &amp; Modes
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {tool.usage_guide.agents.map((agent) => (
                      <div
                        key={agent.name}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 transition-colors hover:border-[var(--border-strong)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                            {agent.name}
                          </h3>
                          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-0.5 font-mono-code text-[10px] font-medium text-[var(--ink-secondary)]">
                            {agent.role}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                          {agent.use_case}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

            {(activeTab === 'all' || activeTab === 'playbook') && (
              <section className="space-y-4">
                <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                  Step-by-Step Playbook
                </h2>
                <ol className="relative space-y-4">
                  {tool.usage_guide.steps.map((step) => (
                    <li
                      key={step.step_number}
                      className="flex gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-xs font-semibold text-[var(--accent-contrast)] shadow-xs">
                        {step.step_number}
                      </span>
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                          {step.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                          <FormattedText text={step.instruction} />
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'prompts') &&
              tool.usage_guide.starter_prompts.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[var(--ink-primary)]" />
                    <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                      Starter Prompts
                    </h2>
                  </div>

                  <div className="space-y-4">
                    {tool.usage_guide.starter_prompts.map((prompt, index) => (
                      <CopyBlock
                        key={prompt.label + index}
                        title={prompt.label}
                        content={prompt.prompt_text}
                      />
                    ))}
                  </div>
                </section>
              )}

            {(activeTab === 'all' || activeTab === 'practices') &&
              tool.usage_guide.best_practices.length > 0 && (
                <section className="space-y-4">
                  <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                    Best Practices &amp; Limitations
                  </h2>
                  <ul className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-6">
                    {tool.usage_guide.best_practices.map((item, idx) => {
                      const isLimitation = item
                        .toLowerCase()
                        .startsWith('limitation');
                      return (
                        <li key={idx} className="flex items-start gap-3 text-sm">
                          {isLimitation ? (
                            <AlertCircle
                              className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                              aria-hidden="true"
                            />
                          ) : (
                            <Lightbulb
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-primary)]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="leading-relaxed text-[var(--ink-secondary)]">
                            <FormattedText text={item} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

            {/* Tool-specific FAQ Section matching FAQPage JSON-LD */}
            <LandingScrollSection>
              <LandingScrollItem>
                <FaqSection
                  heading={`${tool.name} Frequently Asked Questions`}
                  faqs={toolFaqs}
                />
              </LandingScrollItem>
            </LandingScrollSection>

            {/* Related AI Tools & Guides — eliminates orphan pages */}
            {relatedTools.length > 0 && (
              <LandingScrollSection>
                <LandingScrollItem>
                  <section
                    aria-labelledby="related-tools-heading"
                    className="space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2
                        id="related-tools-heading"
                        className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]"
                      >
                        Related AI Tools &amp; Guides
                      </h2>
                      <div className="flex flex-wrap items-center gap-4">
                        <Link
                          to={`/alternatives/${tool.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-primary)] hover:underline"
                        >
                          <span>Alternatives to {tool.name}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <Link
                          to={`/category/${catSlug}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
                        >
                          <span>All {tool.category} tools</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {relatedTools.map((rel) => (
                        <Link
                          key={rel.id}
                          to={`/guide/${rel.slug}`}
                          className="group flex items-start gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 transition-colors hover:border-[var(--border-strong)]"
                        >
                          <ToolMonogram
                            name={rel.name}
                            slug={rel.slug}
                            logoUrl={rel.logo_url}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="truncate text-sm font-semibold text-[var(--ink-primary)] group-hover:underline">
                                {rel.name}
                              </h3>
                              <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                                {rel.pricing_model}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                              {rel.tagline}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>
                </LandingScrollItem>
              </LandingScrollSection>
            )}

            <LandingScrollSection>
              <LandingScrollItem>
                <CuratorBio />
              </LandingScrollItem>
            </LandingScrollSection>
          </motion.div>
        )}
      </main>

      <Footer onOpenSubmitModal={onOpenSubmitModal} />
    </div>
  );
}
