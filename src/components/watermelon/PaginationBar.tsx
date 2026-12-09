import { ChevronLeft, ChevronRight } from 'lucide-react';
import { LayoutGroup, motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageLimit: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageLimit,
  itemLabel = 'tools',
  onPageChange,
}: PaginationBarProps) {
  if (totalPages <= 1) return null;

  const start = (page - 1) * pageLimit + 1;
  const end = Math.min(page * pageLimit, totalItems);

  return (
    <nav
      aria-label="Directory pagination"
      className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-8 sm:flex-row"
    >
      <p className="text-xs text-[var(--ink-muted)]">
        Showing{' '}
        <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
          {start}–{end}
        </span>{' '}
        of{' '}
        <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
          {totalItems}
        </span>{' '}
        {itemLabel}
      </p>

      <LayoutGroup id="directory-pagination">
        <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 p-1.5 shadow-md backdrop-blur-md">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="tactile-press inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageNum = idx + 1;
              const isCurrent = pageNum === page;
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onPageChange(pageNum)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    'relative h-8 w-8 cursor-pointer rounded-xl text-xs font-medium transition-colors',
                    isCurrent
                      ? 'text-[var(--accent-contrast)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]',
                  )}
                >
                  {isCurrent && (
                    <motion.span
                      layoutId="active-page-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 30,
                      }}
                      className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 tabular-nums">{pageNum}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="tactile-press inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </LayoutGroup>
    </nav>
  );
}
