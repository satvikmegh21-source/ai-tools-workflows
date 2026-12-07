import type { ReactNode } from 'react';
import {
  AudioLines,
  Code2,
  Compass,
  Film,
  Flame,
  Image,
  LayoutGrid,
  MessageSquare,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  PRICING_MODELS,
  TOOL_CATEGORIES,
  type SortOption,
  type ToolCategory,
} from '@shared/types';
import {
  ContinuousTabs,
  type ContinuousTabItem,
} from '@/components/watermelon/ContinuousTabs';
import {
  MorphingDiscoveryBar,
  type DiscoveryCategory,
} from '@/components/watermelon/MorphingDiscoveryBar';

interface FilterBarProps {
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  selectedPricing: string;
  onPricingChange: (pricing: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  totalResults: number;
  categoryCounts: Record<string, number>;
}

const CATEGORY_ICONS: Record<'All' | ToolCategory, ReactNode> = {
  All: <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />,
  'LLMs & Chat': <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />,
  'Image Generation': <Image className="h-3.5 w-3.5" aria-hidden="true" />,
  'Video & Motion': <Film className="h-3.5 w-3.5" aria-hidden="true" />,
  'Coding & Dev': <Code2 className="h-3.5 w-3.5" aria-hidden="true" />,
  'Audio & Voice': <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />,
  'Research & Search': <Compass className="h-3.5 w-3.5" aria-hidden="true" />,
  Productivity: <Zap className="h-3.5 w-3.5" aria-hidden="true" />,
};

export function FilterBar({
  selectedCategory,
  onCategoryChange,
  selectedPricing,
  onPricingChange,
  sortBy,
  onSortChange,
  searchValue,
  onSearchChange,
  totalResults,
  categoryCounts,
}: FilterBarProps) {
  const categories: DiscoveryCategory[] = (
    ['All', ...TOOL_CATEGORIES] as Array<'All' | ToolCategory>
  ).map((category) => ({
    id: category,
    label: category,
    icon: CATEGORY_ICONS[category],
    badge:
      typeof categoryCounts[category] === 'number'
        ? categoryCounts[category]
        : undefined,
  }));

  const pricingTabs: ContinuousTabItem[] = ['All', ...PRICING_MODELS].map(
    (pricing) => ({
      id: pricing,
      label: pricing === 'All' ? 'All Models' : pricing,
    }),
  );

  const sortTabs: ContinuousTabItem[] = [
    {
      id: 'popular',
      label: 'Popular',
      icon: <Flame className="h-3 w-3" aria-hidden="true" />,
    },
    {
      id: 'newest',
      label: 'Newest',
      icon: <Sparkles className="h-3 w-3" aria-hidden="true" />,
    },
  ];

  return (
    <section
      id="directory"
      aria-label="Filter AI tools"
      className="border-y border-[var(--border-subtle)] bg-[var(--surface-subtle)]/70"
    >
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        {/* Watermelon MorphingDiscoveryBar */}
        <MorphingDiscoveryBar
          categories={categories}
          activeCategory={selectedCategory}
          onCategoryChange={onCategoryChange}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
        />

        {/* Secondary bar: Pricing filter, Result counter, Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="no-scrollbar flex max-w-full items-center gap-2 overflow-x-auto py-0.5">
            <span className="mr-0.5 shrink-0 font-mono-code text-[11px] font-medium tracking-wider text-[var(--ink-muted)] uppercase">
              Pricing:
            </span>
            <ContinuousTabs
              tabs={pricingTabs}
              activeId={selectedPricing}
              onChange={onPricingChange}
              layoutId="pricing-tabs"
              tone="light"
              ariaLabel="Filter by pricing model"
            />
          </div>

          <div className="flex items-center gap-3.5">
            <p
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1 text-xs font-medium text-[var(--ink-secondary)]"
              aria-live="polite"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
                {totalResults}
              </span>{' '}
              {totalResults === 1 ? 'tool' : 'tools'}
            </p>

            <ContinuousTabs
              tabs={sortTabs}
              activeId={sortBy}
              onChange={(id) => onSortChange(id as SortOption)}
              layoutId="sort-tabs"
              tone="dark"
              ariaLabel="Sort tools"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
