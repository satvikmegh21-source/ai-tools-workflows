import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface DiscoveryCategory {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export interface MorphingDiscoveryBarProps {
  categories: DiscoveryCategory[];
  activeCategory: string;
  onCategoryChange: (id: string) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  layoutKey?: string;
  className?: string;
}

const transition = {
  type: 'spring',
  bounce: 0.2,
  duration: 0.35,
} as const;

/**
 * Adapted from Watermelon UI `morphing-discovery-bar`
 * (`https://registry.watermelon.sh/r/morphing-discovery-bar.json`).
 * Category tab bar with sliding active pill that morphs smoothly into a search bar.
 */
export const MorphingDiscoveryBar: React.FC<MorphingDiscoveryBarProps> = ({
  categories,
  activeCategory,
  onCategoryChange,
  searchValue,
  onSearchChange,
  layoutKey = 'default',
  className = '',
}) => {
  const [isSearching, setIsSearching] = useState(Boolean(searchValue));
  const inputRef = useRef<HTMLInputElement>(null);
  const prevSearchRef = useRef(searchValue);

  useEffect(() => {
    const prev = prevSearchRef.current;
    prevSearchRef.current = searchValue;

    if (searchValue && !isSearching) {
      setIsSearching(true);
    } else if (
      prev &&
      !searchValue &&
      isSearching &&
      typeof document !== 'undefined' &&
      document.activeElement !== inputRef.current
    ) {
      setIsSearching(false);
    }
  }, [searchValue, isSearching]);

  useEffect(() => {
    if (isSearching) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 90);
      return () => window.clearTimeout(timer);
    }
  }, [isSearching]);

  return (
    <div className={cn('w-full', className)}>
      <LayoutGroup id={`morphing-discovery-bar-${layoutKey}`}>
        <div className="flex max-w-full flex-wrap items-center gap-2 rounded-3xl p-1">
          {/* Search Morph Target */}
          <div
            style={{ borderRadius: 9999 }}
            className={cn(
              'relative flex shrink-0 items-center overflow-hidden border transition-[width] duration-200',
              'border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-2xs',
              isSearching ? 'h-10 w-full sm:w-80' : 'h-10 w-10',
            )}
          >
            <div className="flex h-full w-full items-center justify-center px-3">
              <Search
                size={15}
                strokeWidth={2.3}
                className="shrink-0 text-[var(--ink-primary)]"
              />

              <AnimatePresence mode="wait">
                {isSearching && (
                  <motion.input
                    key="discovery-search-input"
                    ref={inputRef}
                    type="search"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    placeholder="Filter tools by name or keyword..."
                    aria-label="Filter tools in discovery bar"
                    className="ml-2 w-full border-none bg-transparent text-xs font-medium text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-muted)] sm:text-sm"
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                  />
                )}
              </AnimatePresence>

              {!isSearching && (
                <button
                  type="button"
                  aria-label="Expand inline category search"
                  className="absolute inset-0 z-10 h-full w-full cursor-pointer"
                  onClick={() => setIsSearching(true)}
                />
              )}
            </div>
          </div>

          {/* Category Tabs OR Close Search Button */}
          {!isSearching ? (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5 shadow-2xs">
              {categories.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onCategoryChange(cat.id)}
                    aria-pressed={isActive}
                    className={cn(
                      'relative z-0 flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                      isActive
                        ? 'text-[var(--accent-contrast)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                    )}
                  >
                    {isActive && (
                      <motion.div
                        layoutId={`discovery-pill-bg-${layoutKey}`}
                        className="absolute inset-0 z-[-1] rounded-full bg-[var(--accent-primary)] shadow-xs"
                        transition={transition}
                      />
                    )}
                    <span className="relative z-10 flex items-center">
                      {cat.icon}
                    </span>
                    <span className="relative z-10">{cat.label}</span>
                    {typeof cat.badge === 'number' && (
                      <span
                        className={cn(
                          'relative z-10 rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums',
                          isActive
                            ? 'bg-white/20 text-[var(--accent-contrast)] dark:bg-black/15'
                            : 'border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]',
                        )}
                      >
                        {cat.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsSearching(false);
                onSearchChange('');
              }}
              aria-label="Close inline search and return to category tabs"
              className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 text-xs font-medium text-[var(--ink-primary)] shadow-2xs transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <X size={14} strokeWidth={2.4} />
              <span>Categories</span>
            </button>
          )}
        </div>
      </LayoutGroup>
    </div>
  );
};
