import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import {
  BEST_COLLECTIONS,
  categoryToSlug,
  POPULAR_ALTERNATIVE_LINKS,
} from '@shared/seo';
import { TOOL_CATEGORIES } from '@shared/types';
import { subscribeDigest } from '@/api/client';
import { cn } from '@/lib/utils';
import { MorphingButton } from '@/components/watermelon/MorphingButton';
import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';

interface FooterProps {
  onOpenSubmitModal?: (preset?: AddNewEntityKind) => void;
  totalTools?: number;
}

function Crosshair({
  position,
}: {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}) {
  const isTop = position.startsWith('top');
  const isLeft = position.endsWith('left');

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute hidden h-6 w-6 lg:block',
        isTop ? 'top-0' : 'bottom-0',
        isLeft ? 'left-0' : 'right-0',
      )}
    >
      <div
        className={cn(
          'absolute h-full w-px bg-[var(--border-strong)]',
          isTop ? 'top-0' : 'bottom-0',
          isLeft ? 'left-3' : 'right-3',
        )}
      />
      <div
        className={cn(
          'absolute h-px w-full bg-[var(--border-strong)]',
          isTop ? 'top-3' : 'bottom-3',
          isLeft ? 'left-0' : 'right-0',
        )}
      />
    </div>
  );
}

export function Footer({ onOpenSubmitModal, totalTools = 0 }: FooterProps) {
  const [digestNote, setDigestNote] = useState<string | null>(null);
  const [digestError, setDigestError] = useState<string | null>(null);

  return (
    <footer className="relative mt-20 overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-primary)]">
      <Crosshair position="top-left" />
      <Crosshair position="top-right" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-14 pb-10 sm:px-6 lg:px-8">
        <div className="relative grid grid-cols-1 gap-12 border-b border-[var(--border-subtle)] pb-12 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col items-start lg:col-span-5 lg:pr-8">
            <div className="mb-4 flex items-center gap-2 font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
              <span>{'//'}</span>
              <span>KoshAI Directory</span>
            </div>

            <p className="text-2xl font-semibold tracking-tight text-balance text-[var(--ink-primary)] sm:text-3xl">
              Practical playbooks for modern{' '}
              <span className="font-editorial text-[1.12em] font-normal italic">
                AI workflows
              </span>
            </p>

            <p className="mt-3 mb-6 max-w-md text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
              Structured tool guides, direct platform links, and copy-ready prompts tested on real inputs and workflows.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <MorphingButton
                buttonText="Weekly Digest"
                placeholder="you@company.com"
                onSubmit={async (email) => {
                  setDigestError(null);
                  try {
                    const res = await subscribeDigest(email);
                    setDigestNote(
                      res.created
                        ? `Saved ${res.email} to digest (${res.total} total)`
                        : `${res.email} is already subscribed`,
                    );
                    window.setTimeout(() => setDigestNote(null), 4000);
                  } catch (err) {
                    setDigestError(
                      err instanceof Error
                        ? err.message
                        : 'Unable to subscribe.',
                    );
                  }
                }}
              />

              {onOpenSubmitModal && (
                <button
                  type="button"
                  onClick={() => onOpenSubmitModal()}
                  className="tactile-press inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  <span>Add New</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                </button>
              )}
            </div>

            {digestNote && (
              <p className="mt-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {digestNote}
              </p>
            )}
            {digestError && (
              <p className="mt-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                {digestError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:border-l lg:border-[var(--border-subtle)] lg:pl-10">
            <div className="space-y-3.5">
              <h2 className="font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                {'//'} Categories
              </h2>
              <ul className="space-y-2.5">
                {TOOL_CATEGORIES.slice(0, 4).map((category) => (
                  <li key={category}>
                    <Link
                      to={`/category/${categoryToSlug(category)}`}
                      className="text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                    >
                      {category}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3.5">
              <h2 className="font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                {'//'} Tracks
              </h2>
              <ul className="space-y-2.5">
                {TOOL_CATEGORIES.slice(4).map((category) => (
                  <li key={category}>
                    <Link
                      to={`/category/${categoryToSlug(category)}`}
                      className="text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                    >
                      {category}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3.5">
              <h2 className="font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                {'//'} Index &amp; Info
              </h2>
              <ul className="space-y-2.5">
                <li>
                  <Link
                    to="/"
                    className="text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                  >
                    Full AI Directory
                  </Link>
                </li>
                <li>
                  <Link
                    to="/about"
                    className="text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                  >
                    About &amp; Methodology
                  </Link>
                </li>
                <li>
                  <Link
                    to="/dashboard"
                    className="text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                  >
                    Library Dashboard
                  </Link>
                </li>
                <li>
                  <a
                    href="/sitemap.xml"
                    className="text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                  >
                    XML Sitemap
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Popular Searches & Collections — Programmatic SEO Internal Linking Hub */}
        <section
          aria-label="Popular Searches and Collections"
          className="border-b border-[var(--border-subtle)] py-7"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
              {'//'} Popular Searches &amp; Collections
            </h2>
            <span className="text-[11px] text-[var(--ink-muted)]">
              Curated developer tracks &amp; top alternatives
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                Curated AI Collections
              </p>
              <div className="flex flex-wrap gap-2">
                {BEST_COLLECTIONS.map((col) => (
                  <Link
                    key={col.slug}
                    to={`/best/${col.slug}`}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    {col.navLabel}
                  </Link>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                Top Tool Alternatives
              </p>
              <div className="flex flex-wrap gap-2">
                {POPULAR_ALTERNATIVE_LINKS.map((alt) => (
                  <Link
                    key={alt.slug}
                    to={`/alternatives/${alt.slug}`}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    {alt.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        <div className="relative flex flex-col items-center justify-between gap-4 border-b border-[var(--border-subtle)] py-5 md:flex-row">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-secondary)] uppercase">
              {totalTools > 0
                ? `${totalTools} Tools Indexed • Tested by Satvik`
                : 'Curated AI Tools & Agents • Tested by Satvik'}
            </span>
          </div>

          <div className="hidden items-center gap-0.5 opacity-60 lg:flex" aria-hidden="true">
            {Array.from({ length: 24 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-3 w-1 rounded-[1px]',
                  i < 14 ? 'bg-[var(--ink-primary)]' : 'bg-[var(--border-subtle)]',
                )}
              />
            ))}
          </div>

          <span className="font-mono-code text-[11px] tracking-widest text-[var(--ink-muted)] uppercase">
            {'[ KOSHAI ]'}
          </span>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 pt-6 text-xs text-[var(--ink-muted)] sm:flex-row">
          <p>&copy; 2026 KoshAI Directory &amp; Workflow Guides.</p>
          <p>
            Press{' '}
            <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--surface-card)] px-1.5 py-0.5 font-mono-code text-[10px] text-[var(--ink-primary)]">
              ⌘K
            </kbd>{' '}
            to quick-jump across tools
          </p>
        </div>
      </div>
    </footer>
  );
}
