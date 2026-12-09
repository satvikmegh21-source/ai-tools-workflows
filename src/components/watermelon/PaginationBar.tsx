import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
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
  const trackRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measureActivePill = useCallback(() => {
    const track = trackRef.current;
    const activeBtn = buttonRefs.current[page];
    if (!track || !activeBtn) return;

    setPill({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [page]);

  useLayoutEffect(() => {
    measureActivePill();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measureActivePill());
    observer.observe(track);
    return () => observer.disconnect();
  }, [measureActivePill, totalPages]);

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

      <div className="inline-flex max-w-full items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 p-1.5 shadow-md backdrop-blur-md">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="tactile-press inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back</span>
        </button>

        <div
          ref={trackRef}
          className="no-scrollbar relative flex min-w-0 items-center gap-1 overflow-x-auto"
        >
          {pill.ready && (
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ x: pill.left, width: pill.width }}
              transition={{
                type: 'spring',
                stiffness: 420,
                damping: 34,
                mass: 0.8,
              }}
              className="pointer-events-none absolute top-0 left-0 h-8 rounded-xl bg-[var(--accent-primary)] shadow-sm"
            />
          )}

          {Array.from({ length: totalPages }).map((_, idx) => {
            const pageNum = idx + 1;
            const isCurrent = pageNum === page;
            return (
              <button
                key={pageNum}
                ref={(el) => {
                  buttonRefs.current[pageNum] = el;
                }}
                type="button"
                onClick={() => onPageChange(pageNum)}
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  'relative h-8 w-8 shrink-0 cursor-pointer rounded-xl text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)]',
                  isCurrent
                    ? cn(
                        'text-[var(--accent-contrast)]',
                        !pill.ready && 'bg-[var(--accent-primary)] shadow-sm',
                      )
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]',
                )}
              >
                <span className="relative z-10 tabular-nums">{pageNum}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="tactile-press inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
