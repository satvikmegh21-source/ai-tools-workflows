import type { ReactNode } from 'react';
import {
  AudioLines,
  Bot,
  Code2,
  Compass,
  Cpu,
  Film,
  Flame,
  Globe,
  Image,
  Layers,
  LayoutGrid,
  MessageSquare,
  Sparkles,
  UserCheck,
  Workflow,
  Zap,
} from 'lucide-react';
import {
  AGENT_CATEGORIES,
  PRICING_MODELS,
  TOOL_CATEGORIES,
  type AgentCategory,
  type EntryType,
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
  selectedType: 'all' | EntryType;
  onTypeChange: (entryType: 'all' | EntryType) => void;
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
  entryCounts?: {
    all: number;
    tool: number;
    agent: number;
  };
}

const TOOL_CATEGORY_ICONS: Record<'All' | ToolCategory, ReactNode> = {
  All: <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />,
  'LLMs & Chat': <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />,
  'Image Generation': <Image className="h-3.5 w-3.5" aria-hidden="true" />,
  'Video & Motion': <Film className="h-3.5 w-3.5" aria-hidden="true" />,
  'Coding & Dev': <Code2 className="h-3.5 w-3.5" aria-hidden="true" />,
  'Audio & Voice': <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />,
  'Research & Search': <Compass className="h-3.5 w-3.5" aria-hidden="true" />,
  Productivity: <Zap className="h-3.5 w-3.5" aria-hidden="true" />,
};

const AGENT_CATEGORY_ICONS: Record<'All' | AgentCategory, ReactNode> = {
  All: <Bot className="h-3.5 w-3.5" aria-hidden="true" />,
  Coding: <Code2 className="h-3.5 w-3.5" aria-hidden="true" />,
  'Browser & Computer Use': <Globe className="h-3.5 w-3.5" aria-hidden="true" />,
  'Multi-Agent Orchestration': <Cpu className="h-3.5 w-3.5" aria-hidden="true" />,
  'Research & Search': <Compass className="h-3.5 w-3.5" aria-hidden="true" />,
  'Personal Assistant': <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />,
  'Workflow Automation': <Workflow className="h-3.5 w-3.5" aria-hidden="true" />,
};

export function FilterBar({
  selectedType,
  onTypeChange,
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
  entryCounts,
}: FilterBarProps) {
  const typeTabs: ContinuousTabItem[] = [
    {
      id: 'all',
      label: 'All Index',
      icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />,
      badge: entryCounts?.all,
    },
    {
      id: 'tool',
      label: 'AI Tools',
      icon: <Zap className="h-3.5 w-3.5" aria-hidden="true" />,
      badge: entryCounts?.tool,
    },
    {
      id: 'agent',
      label: 'AI Agents',
      icon: <Bot className="h-3.5 w-3.5" aria-hidden="true" />,
      badge: entryCounts?.agent,
    },
  ];

  const categories: DiscoveryCategory[] =
    selectedType === 'agent'
      ? (['All', ...AGENT_CATEGORIES] as Array<'All' | AgentCategory>).map(
          (category) => ({
            id: category,
            label: category,
            icon: AGENT_CATEGORY_ICONS[category],
            badge:
              typeof categoryCounts[category] === 'number'
                ? categoryCounts[category]
                : undefined,
          }),
        )
      : (['All', ...TOOL_CATEGORIES] as Array<'All' | ToolCategory>).map(
          (category) => ({
            id: category,
            label: category,
            icon: TOOL_CATEGORY_ICONS[category],
            badge:
              typeof categoryCounts[category] === 'number'
                ? categoryCounts[category]
                : undefined,
          }),
        );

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

  const itemNoun =
    selectedType === 'agent'
      ? totalResults === 1
        ? 'agent'
        : 'agents'
      : totalResults === 1
        ? 'tool'
        : 'tools';

  return (
    <section
      id="directory"
      aria-label="Filter AI tools and agents"
      className="border-y border-[var(--border-subtle)] bg-[var(--surface-subtle)]/70"
    >
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        {/* Entry Type Switcher: All / AI Tools / AI Agents */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="no-scrollbar max-w-full overflow-x-auto py-0.5">
            <ContinuousTabs
              tabs={typeTabs}
              activeId={selectedType}
              onChange={(id) => onTypeChange(id as 'all' | EntryType)}
              layoutId="entry-type-tabs"
              tone="dark"
              ariaLabel="Browse AI tools or AI agents"
            />
          </div>

          <p className="text-xs text-[var(--ink-muted)]">
            {selectedType === 'agent'
              ? 'Open-source & hosted autonomous AI agents synced with GitHub'
              : 'Curated AI platforms & autonomous agents with how-to playbooks'}
          </p>
        </div>

        {/* Watermelon MorphingDiscoveryBar */}
        <MorphingDiscoveryBar
          categories={categories}
          activeCategory={selectedCategory}
          onCategoryChange={onCategoryChange}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          layoutKey={selectedType}
        />

        {/* Secondary bar: Pricing filter, Result counter, Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="no-scrollbar flex min-w-0 max-w-full items-center gap-2 overflow-x-auto py-0.5">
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
              {itemNoun}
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
