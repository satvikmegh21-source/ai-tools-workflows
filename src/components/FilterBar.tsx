import type { ReactNode } from 'react';
import {
  AudioLines,
  Bot,
  Check,
  Code2,
  Compass,
  Cpu,
  Film,
  Flame,
  GitBranch,
  Globe,
  HardDrive,
  Image,
  KeyRound,
  Layers,
  LayoutGrid,
  MessageSquare,
  Plug,
  RotateCcw,
  Sparkles,
  Terminal,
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
  type ToolInterface,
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
  openSource: boolean;
  onToggleOpenSource: () => void;
  freeOrByok: boolean;
  onToggleFreeOrByok: () => void;
  localModels: boolean;
  onToggleLocalModels: () => void;
  mcpSupport: boolean;
  onToggleMcpSupport: () => void;
  selectedInterfaces: ToolInterface[];
  onToggleInterface: (iface: ToolInterface) => void;
  activeFilterCount: number;
  onResetFilters: () => void;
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
  openSource,
  onToggleOpenSource,
  freeOrByok,
  onToggleFreeOrByok,
  localModels,
  onToggleLocalModels,
  mcpSupport,
  onToggleMcpSupport,
  selectedInterfaces,
  onToggleInterface,
  activeFilterCount,
  onResetFilters,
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

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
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

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={onResetFilters}
                className="tactile-press inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-1 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset Filters</span>
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-[10px] font-semibold text-[var(--accent-contrast)] tabular-nums">
                  {activeFilterCount}
                </span>
              </button>
            )}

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

        {/* Developer Constraint Pill Bar (single scrollable row) */}
        <div className="flex items-center gap-2 border-t border-[var(--border-subtle)]/70 pt-3">
          <div
            role="group"
            aria-label="Developer constraint quick filters"
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5"
          >
            <span className="mr-0.5 shrink-0 font-mono-code text-[11px] font-medium tracking-wider text-[var(--ink-muted)] uppercase">
              Stack:
            </span>

            {(
              [
                {
                  id: 'openSource',
                  label: 'Open Source',
                  active: openSource,
                  onClick: onToggleOpenSource,
                  icon: <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />,
                },
                {
                  id: 'freeOrByok',
                  label: 'Free Tier / BYOK',
                  active: freeOrByok,
                  onClick: onToggleFreeOrByok,
                  icon: <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />,
                },
                {
                  id: 'local',
                  label: 'Local / Ollama',
                  active: localModels,
                  onClick: onToggleLocalModels,
                  icon: <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />,
                },
                {
                  id: 'mcp',
                  label: 'MCP Support',
                  active: mcpSupport,
                  onClick: onToggleMcpSupport,
                  icon: <Plug className="h-3.5 w-3.5" aria-hidden="true" />,
                },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                aria-pressed={pill.active}
                onClick={pill.onClick}
                className={`tactile-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  pill.active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {pill.active ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : (
                  pill.icon
                )}
                <span>{pill.label}</span>
              </button>
            ))}

            <span
              aria-hidden="true"
              className="mx-0.5 h-4 w-px shrink-0 bg-[var(--border-subtle)]"
            />

            {(
              [
                {
                  iface: 'cli' as ToolInterface,
                  label: 'CLI',
                  icon: <Terminal className="h-3.5 w-3.5" aria-hidden="true" />,
                },
                {
                  iface: 'ide' as ToolInterface,
                  label: 'IDE',
                  icon: <Code2 className="h-3.5 w-3.5" aria-hidden="true" />,
                },
                {
                  iface: 'web' as ToolInterface,
                  label: 'Web',
                  icon: <Globe className="h-3.5 w-3.5" aria-hidden="true" />,
                },
              ] as const
            ).map(({ iface, label, icon }) => {
              const active = selectedInterfaces.includes(iface);
              return (
                <button
                  key={iface}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleInterface(iface)}
                  className={`tactile-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {active ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    icon
                  )}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
