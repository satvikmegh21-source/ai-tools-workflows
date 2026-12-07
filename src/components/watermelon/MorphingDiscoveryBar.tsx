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
  className?: string;
}

const transition = {
  type: 'spring',
  bounce: 0.22,
  duration: 0.55,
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
  className = '',
}) => {
  const [isSearching, setIsSearching] = useState(Boolean(searchValue));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchValue && !isSearching) {
      setIsSearching(true);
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
      <LayoutGroup id="morphing-discovery-bar">
        <motion.div
          layout
          transition={transition}
          className="flex max-w-full flex-nowrap items-center gap-2 rounded-3xl p-1"
        >
          {/* Search Morph Target */}
          <motion.div
            layout
            style={{ borderRadius: 9999 }}
            transition={transition}
            className={cn(
              'relative flex shrink-0 items-center overflow-hidden border transition-colors',
              'border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-2xs',
              isSearching ? 'h-10 w-full sm:w-80' : 'h-10 w-10',
            )}
          >
            <div className="flex h-full w-full items-center justify-center px-3">
              <motion.div layout="position" transition={transition}>
                <Search
                  size={15}
                  strokeWidth={2.3}
                  className="shrink-0 text-[var(--ink-primary)]"
                />
              </motion.div>

              <AnimatePresence mode="wait">
                {isSearching && (
                  <motion.input
                    key="discovery-search-input"
                    ref={inputRef}
                    type="search"
                    initial={{
                      opacity: 0,
                      scaleX: 0.7,
                      filter: 'blur(4px)',
                      transformOrigin: 'left center',
                    }}
                    animate={{
                      opacity: 1,
                      scaleX: 1,
                      filter: 'blur(0px)',
                    }}
                    exit={{
                      opacity: 0,
                      scaleX: 0.7,
                      filter: 'blur(4px)',
                    }}
                    transition={{ duration: 0.16 }}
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
          </motion.div>

          {/* Category Tabs OR Close Search Button */}
          <AnimatePresence mode="popLayout">
            {!isSearching ? (
              <motion.div
                key="categories-list"
                layout
                initial={{ opacity: 0, scale: 0.96, filter: 'blur(6px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0.96, filter: 'blur(6px)' }}
                transition={transition}
                className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 shadow-2xs"
              >
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      layout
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
                          layoutId="discovery-pill-bg"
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
                    </motion.button>
                  );
                })}
              </motion.div>
            ) : (
              <motion.button
                key="close-discovery-search"
                type="button"
                layout
                initial={{ opacity: 0, scale: 0.85, filter: 'blur(6px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0.85, filter: 'blur(6px)' }}
                transition={transition}
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setIsSearching(false);
                  onSearchChange('');
                }}
                aria-label="Close inline search and return to category tabs"
                className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 text-xs font-medium text-[var(--ink-primary)] shadow-2xs transition-colors hover:bg-[var(--surface-subtle)]"
              >
                <X size={14} strokeWidth={2.4} />
                <span>Categories</span>
              </motion.button>
            )}
          </AnimatePresence>
        </motion.div>
      </LayoutGroup>
    </div>
  );
};
