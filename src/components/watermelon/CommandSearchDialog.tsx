import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Search, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { sanitizeHttpUrl } from '@shared/security';
import type { Tool } from '@shared/types';
import { fetchTools } from '@/api/client';
import { ToolMonogram } from '@/components/ToolMonogram';

interface CommandSearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandSearchDialog({
  isOpen,
  onClose,
}: CommandSearchDialogProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Tool[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetchTools({
        search: query.trim() || undefined,
        sort: 'popular',
        limit: 8,
        signal: controller.signal,
      })
        .then((res) => {
          setResults(res.tools);
          setActiveIndex(0);
        })
        .catch((err) => {
          if ((err as Error).name !== 'AbortError') {
            setResults([]);
          }
        })
        .finally(() => setLoading(false));
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0 ? 0 : (prev + 1) % results.length,
        );
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0
            ? 0
            : (prev - 1 + results.length) % results.length,
        );
      } else if (event.key === 'Enter' && results[activeIndex]) {
        event.preventDefault();
        navigate(`/guide/${results[activeIndex].slug}`);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, isOpen, navigate, onClose, results]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Quick jump to AI tool guide"
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh] backdrop-blur-[3px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to any AI tool or workflow playbook..."
                className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick jump"
                className="cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2">
              <div className="flex items-center justify-between px-2.5 py-1.5 font-mono-code text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3" />
                  {query.trim() ? 'Matching Tools' : 'Popular Playbooks'}
                </span>
                {loading && (
                  <span className="text-[10px] font-normal normal-case">
                    Searching...
                  </span>
                )}
              </div>

              {results.length === 0 && !loading ? (
                <div className="px-4 py-8 text-center text-xs text-[var(--ink-muted)]">
                  No tools matched &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <ul className="space-y-1">
                  {results.map((tool, index) => {
                    const isSelected = index === activeIndex;
                    return (
                      <li key={tool.id}>
                        <div
                          onMouseEnter={() => setActiveIndex(index)}
                          className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                            isSelected
                              ? 'bg-[var(--surface-elevated)]'
                              : 'hover:bg-[var(--surface-subtle)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              navigate(`/guide/${tool.slug}`);
                              onClose();
                            }}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                          >
                            <ToolMonogram
                              name={tool.name}
                              slug={tool.slug}
                              logoUrl={tool.logo_url}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                                  {tool.name}
                                </span>
                                <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-page)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                                  {tool.category}
                                </span>
                              </div>
                              <p className="truncate text-xs text-[var(--ink-muted)]">
                                {tool.tagline}
                              </p>
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <a
                              href={sanitizeHttpUrl(tool.official_url) ?? '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Visit ${tool.name}`}
                              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                navigate(`/guide/${tool.slug}`);
                                onClose();
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--accent-contrast)]"
                            >
                              <span>Guide</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-[11px] text-[var(--ink-muted)]">
              <span>Use ↑ ↓ arrows to navigate, Enter to open guide</span>
              <span>ESC to close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
