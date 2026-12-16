import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Bot,
  Code2,
  Compass,
  Layers,
  ListChecks,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  animate,
  motion,
  useInView,
  type Variants,
} from 'motion/react';
import {
  buildHomeFaqs,
  buildHomeSeo,
  categoryToSlug,
  type InitialRouteData,
} from '@shared/seo';
import {
  TOOL_CATEGORIES,
  TOOL_INTERFACES,
  type EntryType,
  type SortOption,
  type Tool,
  type ToolInterface,
  type ToolsListResponse,
} from '@shared/types';
import { fetchAgents, fetchTools, upvoteToolBySlug } from '@/api/client';
import { FeaturedSpotlight } from '@/components/FeaturedSpotlight';
import { FilterBar } from '@/components/FilterBar';
import { Header } from '@/components/Header';
import { ToolCard } from '@/components/ToolCard';
import { ToolMonogram } from '@/components/ToolMonogram';
import { CuratorBio } from '@/components/seo/CuratorBio';
import { FaqSection } from '@/components/seo/FaqSection';
import { SeoSync } from '@/components/seo/SeoSync';
import { AnnouncementBar } from '@/components/watermelon/AnnouncementBar';
import { FeedbackAction } from '@/components/watermelon/FeedbackAction';
import { Footer } from '@/components/watermelon/Footer';
import {
  LANDING_CONTAINER_VARIANTS,
  LANDING_ITEM_VARIANTS,
  LandingScrollItem,
  LandingScrollSection,
} from '@/components/watermelon/LandingMotion';
import { PaginationBar } from '@/components/watermelon/PaginationBar';
import { useWorkspace } from '@/context/WorkspaceContext';

import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';

interface DirectoryPageProps {
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  upvotedSlugs: Set<string>;
  onRecordUpvote: (slug: string) => void;
  refreshSignal: number;
  initialData?: InitialRouteData;
}

const PAGE_LIMIT = 12;

const HERO_BG_IMAGE = 'https://assets.watermelon.sh/hero-34-bg.avif';

// Hero-34 entrance choreography
const supportVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', damping: 24, stiffness: 100, delay: 0.12 },
  },
};

const titleContainerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.18, delayChildren: 0.25 },
  },
};

const titleLineVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', damping: 28, stiffness: 120 },
  },
};

const bodyContainerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.16 },
  },
};

const bodyItemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', damping: 24, stiffness: 130 },
  },
};

const footerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.25 },
  },
};

const footerItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', damping: 20, stiffness: 130 },
  },
};

function CountingNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-20px' });
  const prevRef = useRef(value);

  useEffect(() => {
    if (!isInView || !ref.current) return;
    if (prevRef.current === value) {
      ref.current.textContent = value.toLocaleString('en-US');
      return;
    }
    const startVal = prevRef.current;
    prevRef.current = value;
    const controls = animate(startVal, value, {
      duration: 0.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        if (ref.current) {
          ref.current.textContent = Math.floor(latest).toLocaleString('en-US');
        }
      },
    });
    return () => controls.stop();
  }, [isInView, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {value.toLocaleString('en-US')}
    </span>
  );
}

export function DirectoryPage({
  onOpenSubmitModal,
  upvotedSlugs,
  onRecordUpvote,
  refreshSignal,
  initialData,
}: DirectoryPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings } = useWorkspace();

  const urlSearch = searchParams.get('search') ?? '';
  const urlTypeParam = searchParams.get('type');
  const selectedType: 'all' | EntryType =
    urlTypeParam === 'agent' || urlTypeParam === 'tool' ? urlTypeParam : 'all';
  const selectedCategory = searchParams.get('category') ?? 'All';
  const selectedPricing = searchParams.get('pricing') ?? 'All';
  const urlSort = searchParams.get('sort');
  const sortBy: SortOption =
    urlSort === 'newest' || urlSort === 'popular'
      ? urlSort
      : settings.defaultSort;
  const currentPage = Math.max(
    1,
    Number.parseInt(searchParams.get('page') ?? '1', 10) || 1,
  );
  const openSource =
    searchParams.get('openSource') === '1' ||
    searchParams.get('openSource') === 'true';
  const freeOrByok =
    searchParams.get('freeOrByok') === '1' ||
    searchParams.get('freeOrByok') === 'true';
  const localModels =
    searchParams.get('local') === '1' ||
    searchParams.get('local') === 'true';
  const mcpSupport =
    searchParams.get('mcp') === '1' ||
    searchParams.get('mcp') === 'true';
  const rawInterfaceParam = searchParams.get('interface') ?? '';
  const selectedInterfaces: ToolInterface[] = rawInterfaceParam
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ToolInterface =>
      (TOOL_INTERFACES as readonly string[]).includes(s),
    );
  const interfaceKey = selectedInterfaces.join(',');

  const isDefaultView =
    !urlSearch &&
    selectedType === 'all' &&
    selectedCategory === 'All' &&
    selectedPricing === 'All' &&
    !openSource &&
    !freeOrByok &&
    !localModels &&
    !mcpSupport &&
    selectedInterfaces.length === 0 &&
    sortBy === 'popular' &&
    currentPage === 1 &&
    refreshSignal === 0;

  const hasInitialHome =
    initialData?.routeType === 'home' && Boolean(initialData.toolsData);

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);

  const [data, setData] = useState<ToolsListResponse | null>(
    hasInitialHome ? (initialData?.toolsData ?? null) : null,
  );
  const [loading, setLoading] = useState(!(hasInitialHome && isDefaultView));
  const [error, setError] = useState<string | null>(null);
  const skippedInitialFetchRef = useRef(hasInitialHome && isDefaultView);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    setSearchInput(urlSearch);
    setDebouncedSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) {
        next.set('search', searchInput.trim());
      } else {
        next.delete('search');
      }
      if (searchInput.trim() !== urlSearch) {
        next.delete('page');
      }
      if (next.toString() !== searchParams.toString()) {
        setSearchParams(next, { replace: true });
      }
    }, 220);

    return () => window.clearTimeout(timer);
  }, [searchInput, searchParams, setSearchParams, urlSearch]);

  const loadTools = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result =
          selectedType === 'agent'
            ? await fetchAgents({
                search: debouncedSearch,
                category: selectedCategory,
                pricing: selectedPricing,
                sort: sortBy,
                page: currentPage,
                limit: PAGE_LIMIT,
                openSource,
                freeOrByok,
                local: localModels,
                mcp: mcpSupport,
                interfaces: selectedInterfaces,
                signal,
              })
            : await fetchTools({
                search: debouncedSearch,
                category: selectedCategory,
                pricing: selectedPricing,
                entryType: selectedType,
                sort: sortBy,
                page: currentPage,
                limit: PAGE_LIMIT,
                openSource,
                freeOrByok,
                local: localModels,
                mcp: mcpSupport,
                interfaces: selectedInterfaces,
                signal,
              });
        if (signal?.aborted) return;
        setData(result);
      } catch (err) {
        if (signal?.aborted || (err as Error).name === 'AbortError') return;
        setError(
          err instanceof Error ? err.message : 'Unable to load AI directory.',
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [
      debouncedSearch,
      selectedType,
      selectedCategory,
      selectedPricing,
      sortBy,
      currentPage,
      openSource,
      freeOrByok,
      localModels,
      mcpSupport,
      interfaceKey,
      refreshSignal,
    ],
  );

  useEffect(() => {
    if (skippedInitialFetchRef.current && isDefaultView) {
      skippedInitialFetchRef.current = false;
      return;
    }
    const controller = new AbortController();
    loadTools(controller.signal);
    return () => controller.abort();
  }, [loadTools, isDefaultView]);

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All' || (key === 'type' && value === 'all')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key === 'type') {
      next.delete('category');
    }
    if (key !== 'page') {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const toggleBooleanFilter = (
    key: 'openSource' | 'freeOrByok' | 'local' | 'mcp',
    currentValue: boolean,
  ) => {
    const next = new URLSearchParams(searchParams);
    if (currentValue) {
      next.delete(key);
    } else {
      next.set(key, '1');
    }
    next.delete('page');
    setSearchParams(next);
  };

  const toggleInterfaceFilter = (iface: ToolInterface) => {
    const nextSet = new Set(selectedInterfaces);
    if (nextSet.has(iface)) {
      nextSet.delete(iface);
    } else {
      nextSet.add(iface);
    }
    const next = new URLSearchParams(searchParams);
    if (nextSet.size === 0) {
      next.delete('interface');
    } else {
      next.set('interface', Array.from(nextSet).join(','));
    }
    next.delete('page');
    setSearchParams(next);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    const next = new URLSearchParams();
    const compareParam = searchParams.get('compare');
    if (compareParam) {
      next.set('compare', compareParam);
    }
    setSearchParams(next);
  };

  const handleUpvote = (slug: string) => {
    if (upvotedSlugs.has(slug)) return;

    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tools: prev.tools.map((tool: Tool) =>
          tool.slug === slug
            ? { ...tool, upvotes_count: tool.upvotes_count + 1 }
            : tool,
        ),
      };
    });

    onRecordUpvote(slug);

    upvoteToolBySlug(slug)
      .then((res) => {
        setData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tools: prev.tools.map((tool: Tool) =>
              tool.slug === slug
                ? { ...tool, upvotes_count: res.upvotes_count }
                : tool,
            ),
          };
        });
      })
      .catch(() => {
        setData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tools: prev.tools.map((tool: Tool) =>
              tool.slug === slug
                ? { ...tool, upvotes_count: Math.max(0, tool.upvotes_count - 1) }
                : tool,
            ),
          };
        });
      });
  };

  const tools = data?.tools ?? [];
  const pagination = data?.pagination ?? {
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  };
  const categoryCounts = data?.categoryCounts ?? {};
  const entryCounts = data?.entryCounts;
  const totalIndexed = entryCounts?.all ?? categoryCounts.All ?? pagination.total;
  const totalUpvotesVisible = tools.reduce((sum, t) => sum + t.upvotes_count, 0);
  const featuredTools = tools.filter((t) => t.is_featured);
  const activeFilterCount =
    (debouncedSearch ? 1 : 0) +
    (selectedType !== 'all' ? 1 : 0) +
    (selectedCategory !== 'All' ? 1 : 0) +
    (selectedPricing !== 'All' ? 1 : 0) +
    (openSource ? 1 : 0) +
    (freeOrByok ? 1 : 0) +
    (localModels ? 1 : 0) +
    (mcpSupport ? 1 : 0) +
    selectedInterfaces.length;
  const hasActiveFilters = activeFilterCount > 0;

  const baseUrl =
    initialData?.baseUrl ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:3001');
  const homeSeo = buildHomeSeo(baseUrl, totalIndexed);
  const homeFaqs = buildHomeFaqs(totalIndexed);

  const statsCards = [
    {
      label: 'Indexed Platforms',
      value: totalIndexed,
      icon: Layers,
    },
    {
      label: 'Workflow Tracks',
      value: TOOL_CATEGORIES.length,
      icon: Code2,
    },
    {
      label: 'Featured Playbooks',
      value: featuredTools.length,
      icon: BookOpen,
    },
    {
      label: 'User Upvotes',
      value: totalUpvotesVisible,
      icon: Sparkles,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <SeoSync seo={homeSeo} baseUrl={initialData?.baseUrl} />
      <AnnouncementBar />

      <Header
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        onOpenSubmitModal={onOpenSubmitModal}
      />

      {/* Watermelon Hero-34 Layout with Exact Atmospheric Backdrop */}
      <section className="relative min-h-[84vh] w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[#FAF9F5] font-sans antialiased selection:bg-green-200 selection:text-green-900">
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img
            src={HERO_BG_IMAGE}
            alt="Nature landscape backdrop for KoshAI curated AI directory"
            width={1920}
            height={1080}
            fetchPriority="high"
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-r from-[#FAF9F5]/80 via-[#FAF9F5]/45 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-44 bg-linear-to-t from-[#FAF9F5]/90 via-[#FAF9F5]/50 to-transparent"
          />
        </div>

        <div className="relative z-10 mx-auto flex min-h-[84vh] w-full max-w-7xl flex-col justify-between px-4 pt-12 pb-10 sm:px-6 lg:px-8">
          <div className="my-auto flex max-w-4xl flex-col items-start py-6">
            {/* Overlapping verified tools indicator (Hero-34 Social Proof Slot) */}
            <motion.div
              variants={supportVariants}
              initial="hidden"
              animate="show"
              className="mb-7 flex flex-wrap items-center gap-3.5"
            >
              <div className="flex shrink-0 items-center -space-x-2">
                {tools.slice(0, 4).map((t) => (
                  <div
                    key={t.slug}
                    className="h-8 w-8 shrink-0 overflow-hidden rounded-full border-2 border-[#FAF9F5] bg-white shadow-sm ring-1 ring-black/10"
                  >
                    <ToolMonogram
                      name={t.name}
                      slug={t.slug}
                      logoUrl={t.logo_url}
                      size="sm"
                      priority
                    />
                  </div>
                ))}
              </div>
              <p className="text-sm font-medium tracking-tight text-stone-900">
                {totalIndexed} Hands-On Tested AI Tools &amp; Agents
              </p>
            </motion.div>

            {/* Headline — two lines staggered, blur+rise from Hero-34 */}
            <motion.h1
              variants={titleContainerVariants}
              initial="hidden"
              animate="show"
              className="mb-6 max-w-3xl text-[2.75rem] leading-[1.05] font-normal tracking-[-0.02em] text-stone-800 sm:text-[3.5rem] lg:text-[4rem]"
            >
              <motion.span variants={titleLineVariants} className="block">
                Curated AI Tools
              </motion.span>
              <motion.span variants={titleLineVariants} className="block">
                Tested for Real Workflows
              </motion.span>
            </motion.h1>

            {/* Subtitle + Hero-34 CTA Pair */}
            <motion.div
              variants={bodyContainerVariants}
              initial="hidden"
              animate="show"
              className="flex flex-col items-start gap-8"
            >
              <motion.p
                variants={bodyItemVariants}
                className="max-w-lg text-base leading-[1.45] font-normal text-pretty text-stone-700 sm:text-[1.2rem]"
              >
                Direct platform links, step-by-step setup playbooks, agent model roles, and copy-ready prompts verified on real work.
              </motion.p>

              <motion.div
                variants={bodyItemVariants}
                className="flex flex-wrap items-center gap-5"
              >
                <a
                  href="#directory"
                  className="group flex min-h-[44px] items-center gap-2 rounded-sm bg-[#343F33] px-7 py-3.5 text-[15px] font-medium text-white shadow-[0_4px_14px_rgba(0,0,0,0.12)] transition-all will-change-transform hover:bg-[#252D24] active:scale-[0.96]"
                >
                  <span>Browse Directory</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </a>

                <Link
                  to="/dashboard"
                  className="group flex min-h-[44px] items-center gap-3 rounded-sm px-2 py-3 text-[15px] font-medium text-[#2C3329] transition-all will-change-transform hover:opacity-80 active:scale-[0.96]"
                >
                  <span>Open Dashboard</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2C3329] text-white shadow-md transition-transform group-hover:scale-105">
                    <Compass className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-sm border border-stone-800/20 bg-white/75 px-4 py-3 text-xs font-semibold tracking-wider text-stone-900 uppercase backdrop-blur-xs hover:bg-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Filters</span>
                  </button>
                )}
              </motion.div>
            </motion.div>
          </div>

          {/* Hero-34 Bottom 3-Column Feature Strip + Scroll to Discover */}
          <motion.div
            variants={footerContainerVariants}
            initial="hidden"
            animate="show"
            className="flex w-full flex-col items-start justify-between gap-8 pt-6 lg:flex-row lg:items-end"
          >
            <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-3 md:gap-10 lg:w-3/4">
              <motion.div
                variants={footerItemVariants}
                className="flex flex-col gap-2.5"
              >
                <ListChecks
                  className="h-5 w-5 stroke-[1.75] text-stone-800"
                  aria-hidden="true"
                />
                <p className="max-w-[240px] text-[13px] leading-snug font-medium text-pretty text-stone-900">
                  Practical step-by-step playbooks tested on concrete inputs and outputs.
                </p>
              </motion.div>

              <motion.div
                variants={footerItemVariants}
                className="flex flex-col gap-2.5"
              >
                <Bot
                  className="h-5 w-5 stroke-[1.75] text-stone-800"
                  aria-hidden="true"
                />
                <p className="max-w-[240px] text-[13px] leading-snug font-medium text-pretty text-stone-900">
                  Every specialized agent and model role documented per platform.
                </p>
              </motion.div>

              <motion.div
                variants={footerItemVariants}
                className="flex flex-col gap-2.5"
              >
                <Sparkles
                  className="h-5 w-5 stroke-[1.75] text-stone-800"
                  aria-hidden="true"
                />
                <p className="max-w-[240px] text-[13px] leading-snug font-medium text-pretty text-stone-900">
                  Real community upvotes stored persistently with zero fake numbers.
                </p>
              </motion.div>
            </div>

            <motion.a
              href="#directory"
              variants={footerItemVariants}
              className="group flex shrink-0 items-center gap-2 pb-1 text-sm font-medium text-stone-800 hover:text-black"
            >
              <span>Scroll to Discover</span>
              <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-1" />
            </motion.a>
          </motion.div>
        </div>
      </section>

      {/* Landing-01 Telemetry Stats Strip with Scroll Reveal */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--surface-page)]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <LandingScrollSection className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            {statsCards.map((stat) => {
              const Icon = stat.icon;
              return (
                <motion.div
                  key={stat.label}
                  variants={LANDING_ITEM_VARIANTS}
                  className="group relative border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
                >
                  <div className="absolute top-0 left-0 h-2 w-2 border-t border-l border-[var(--ink-primary)]/40" />
                  <div className="absolute top-0 right-0 h-2 w-2 border-t border-r border-[var(--ink-primary)]/40" />
                  <div className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-[var(--ink-primary)]/40" />
                  <div className="absolute right-0 bottom-0 h-2 w-2 border-r border-b border-[var(--ink-primary)]/40" />

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code text-[10px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                      {stat.label}
                    </span>
                    <Icon
                      className="h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-300 group-hover:scale-110"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-2 font-mono-code text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                    <CountingNumber value={stat.value} />
                  </div>
                </motion.div>
              );
            })}
          </LandingScrollSection>
        </div>
      </section>

      {/* ExpandableProfileCard Featured Spotlight */}
      {!hasActiveFilters &&
        currentPage === 1 &&
        settings.showSpotlight &&
        featuredTools.length > 0 && (
          <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <FeaturedSpotlight
              tools={tools}
              upvotedSlugs={upvotedSlugs}
              onUpvote={handleUpvote}
            />
          </section>
        )}

      <FilterBar
        selectedType={selectedType}
        onTypeChange={(entryType) => updateFilter('type', entryType)}
        selectedCategory={selectedCategory}
        onCategoryChange={(cat) => updateFilter('category', cat)}
        selectedPricing={selectedPricing}
        onPricingChange={(pricing) => updateFilter('pricing', pricing)}
        sortBy={sortBy}
        onSortChange={(sort) => updateFilter('sort', sort)}
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        totalResults={pagination.total}
        categoryCounts={categoryCounts}
        entryCounts={entryCounts}
        openSource={openSource}
        onToggleOpenSource={() => toggleBooleanFilter('openSource', openSource)}
        freeOrByok={freeOrByok}
        onToggleFreeOrByok={() => toggleBooleanFilter('freeOrByok', freeOrByok)}
        localModels={localModels}
        onToggleLocalModels={() => toggleBooleanFilter('local', localModels)}
        mcpSupport={mcpSupport}
        onToggleMcpSupport={() => toggleBooleanFilter('mcp', mcpSupport)}
        selectedInterfaces={selectedInterfaces}
        onToggleInterface={toggleInterfaceFilter}
        activeFilterCount={activeFilterCount}
        onResetFilters={handleResetFilters}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-12 px-4 py-8 sm:px-6 lg:px-8">
        {error ? (
          <FeedbackAction message={error} onRetry={() => loadTools()} />
        ) : loading && tools.length === 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-6 space-y-4"
              >
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 shrink-0 rounded-xl bg-[var(--surface-page)]" />
                  <div className="flex-1 space-y-2 min-w-0">
                    <div className="h-5 w-3/4 bg-[var(--surface-page)] rounded" />
                    <div className="h-4 w-1/2 bg-[var(--surface-page)] rounded" />
                    <div className="h-4 w-1/3 bg-[var(--surface-page)] rounded" />
                    <div className="h-3 w-full bg-[var(--surface-page)] rounded" />
                    <div className="h-3 w-2/3 bg-[var(--surface-page)] rounded" />
                  </div>
                </div>
                <div className="h-4 w-full bg-[var(--surface-page)] rounded" />
                <div className="h-4 w-5/6 bg-[var(--surface-page)] rounded" />
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                  <div className="h-8 w-20 bg-[var(--surface-page)] rounded-xl" />
                  <div className="h-8 w-20 bg-[var(--surface-page)] rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : tools.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-6 py-16 text-center">
            <p className="text-base font-semibold text-[var(--ink-primary)]">
              {selectedType === 'agent'
                ? 'No matching AI agents found'
                : 'No matching AI tools found'}
            </p>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              Try broadening your search keywords or clearing category and pricing filters.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="tactile-press mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-contrast)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {selectedType === 'agent' ? 'Show all agents' : 'Show all tools'}
            </button>
          </div>
        ) : (
          <>
            <motion.div
              key={`${selectedType}-${selectedCategory}-${selectedPricing}-${sortBy}-${debouncedSearch}-${openSource}-${freeOrByok}-${localModels}-${mcpSupport}-${interfaceKey}`}
              variants={LANDING_CONTAINER_VARIANTS}
              initial={false}
              animate="visible"
              className={`grid grid-cols-1 gap-6 transition-opacity duration-150 md:grid-cols-2 lg:grid-cols-3 ${
                loading ? 'opacity-65' : 'opacity-100'
              }`}
            >
              {tools.map((tool, index) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  index={index}
                  compact={settings.compactCards}
                  hasUpvoted={upvotedSlugs.has(tool.slug)}
                  onUpvote={handleUpvote}
                />
              ))}
            </motion.div>

            <PaginationBar
              page={currentPage}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              pageLimit={pagination.limit}
              itemLabel={selectedType === 'agent' ? 'agents' : 'tools'}
              onPageChange={(nextPage) =>
                updateFilter('page', String(nextPage))
              }
            />
          </>
        )}

        {/* Crawl-friendly Category Hub */}
        <LandingScrollSection>
          <LandingScrollItem>
            <section
              aria-labelledby="category-hub-heading"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="category-hub-heading"
                  className="font-mono-code text-xs font-semibold tracking-widest text-[var(--ink-primary)] uppercase"
                >
                  {'//'} Browse by AI Category
                </h2>
                <Link
                  to="/about"
                  className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
                >
                  Review methodology &rarr;
                </Link>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {TOOL_CATEGORIES.map((category) => (
                  <Link
                    key={category}
                    to={`/category/${categoryToSlug(category)}`}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    {category}
                    {typeof categoryCounts[category] === 'number'
                      ? ` (${categoryCounts[category]})`
                      : ''}
                  </Link>
                ))}
              </div>
            </section>
          </LandingScrollItem>
        </LandingScrollSection>

        <LandingScrollSection>
          <LandingScrollItem>
            <FaqSection heading="AI Directory FAQ" faqs={homeFaqs} />
          </LandingScrollItem>
        </LandingScrollSection>

        <LandingScrollSection>
          <LandingScrollItem>
            <CuratorBio />
          </LandingScrollItem>
        </LandingScrollSection>
      </main>

      <Footer
        onOpenSubmitModal={onOpenSubmitModal}
        totalTools={totalIndexed}
      />
    </div>
  );
}
