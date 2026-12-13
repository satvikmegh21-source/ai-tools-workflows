import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Scale, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MAX_COMPARE_ITEMS, useCompare } from '@/context/CompareContext';
import { ToolMonogram } from './ToolMonogram';

export function ComparisonTray() {
  const location = useLocation();
  const {
    selectedItems,
    selectedSlugs,
    removeCompare,
    clearCompare,
    notice,
    dismissNotice,
  } = useCompare();

  const onCompareRoute = location.pathname === '/compare';
  const compareHref = `/compare?tools=${encodeURIComponent(selectedSlugs.join(','))}`;
  const canCompare = selectedItems.length >= 2;

  return (
    <>
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            role="status"
            aria-live="polite"
            className="fixed right-4 bottom-24 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border border-amber-500/35 bg-[var(--surface-card)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-primary)] shadow-lg"
          >
            <Scale className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
            <span className="flex-1">{notice}</span>
            <button
              type="button"
              onClick={dismissNotice}
              aria-label="Dismiss notice"
              className="cursor-pointer rounded p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!onCompareRoute && selectedItems.length > 0 && (
          <motion.aside
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            aria-label="Tool comparison tray"
            className="pointer-events-none fixed inset-x-0 bottom-3 z-40 px-3 sm:px-6"
          >
            <div className="pointer-events-auto mx-auto flex max-w-5xl flex-col gap-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)]/95 p-3 shadow-2xl backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div className="hidden shrink-0 items-center gap-1.5 pr-1 sm:inline-flex">
                  <Scale className="h-4 w-4 text-[var(--ink-primary)]" aria-hidden="true" />
                  <span className="font-mono-code text-[11px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
                    Compare ({selectedItems.length}/{MAX_COMPARE_ITEMS})
                  </span>
                </div>

                <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
                  {selectedItems.map((item) => (
                    <span
                      key={item.slug}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] py-1 pr-1.5 pl-1.5 text-xs font-medium text-[var(--ink-primary)]"
                    >
                      <ToolMonogram
                        name={item.name}
                        slug={item.slug}
                        logoUrl={item.logo_url ?? null}
                        size="sm"
                      />
                      <span className="max-w-[110px] truncate">{item.name}</span>
                      <button
                        type="button"
                        onClick={() => removeCompare(item.slug)}
                        aria-label={`Remove ${item.name} from comparison`}
                        className="cursor-pointer rounded-md p-0.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                <button
                  type="button"
                  onClick={clearCompare}
                  className="tactile-press inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>

                {canCompare ? (
                  <Link
                    to={compareHref}
                    className="tactile-press inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] shadow-sm transition-opacity hover:opacity-95"
                  >
                    <span>Compare Now ({selectedItems.length})</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title="Select at least 2 tools to compare"
                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--ink-muted)] opacity-75"
                  >
                    <span>Compare Now ({selectedItems.length})</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
