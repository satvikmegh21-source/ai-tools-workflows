import type { ReactNode } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface ContinuousTabItem {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: number | string;
}

interface ContinuousTabsProps {
  tabs: ContinuousTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  layoutId: string;
  size?: 'sm' | 'md';
  tone?: 'dark' | 'light';
  className?: string;
  ariaLabel?: string;
}

/**
 * Adapted from Watermelon UI `continuous-tabs`
 * (`https://ui.watermelon.sh/animated-components/continuous-tabs`).
 */
export function ContinuousTabs({
  tabs,
  activeId,
  onChange,
  layoutId,
  size = 'sm',
  tone = 'dark',
  className,
  ariaLabel,
}: ContinuousTabsProps) {
  return (
    <LayoutGroup id={layoutId}>
      <nav
        aria-label={ariaLabel}
        className={cn(
          'relative inline-flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1',
          className,
        )}
      >
        {tabs.map((tab) => {
          const isActive = activeId === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-pressed={isActive}
              className={cn(
                'relative cursor-pointer rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)] focus-visible:ring-offset-1',
                size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs sm:text-sm',
              )}
            >
              {isActive && (
                <motion.div
                  layoutId={`${layoutId}-pill`}
                  transition={{
                    type: 'spring',
                    stiffness: 380,
                    damping: 30,
                    mass: 0.9,
                  }}
                  className={cn(
                    'absolute inset-0 rounded-full',
                    tone === 'dark'
                      ? 'bg-[var(--accent-primary)] shadow-xs'
                      : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-xs',
                  )}
                />
              )}

              <span
                className={cn(
                  'relative z-10 inline-flex items-center gap-1.5 font-medium whitespace-nowrap transition-colors duration-200',
                  isActive
                    ? tone === 'dark'
                      ? 'text-[var(--accent-contrast)]'
                      : 'font-semibold text-[var(--ink-primary)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {tab.icon && (
                  <span className="flex shrink-0 items-center justify-center">
                    {tab.icon}
                  </span>
                )}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums',
                      isActive
                        ? tone === 'dark'
                          ? 'bg-white/18 text-[var(--accent-contrast)] dark:bg-black/15'
                          : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]'
                        : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-muted)]',
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </nav>
    </LayoutGroup>
  );
}
