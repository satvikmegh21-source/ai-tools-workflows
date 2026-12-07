import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

interface CuratorBioProps {
  compact?: boolean;
}

export function CuratorBio({ compact = false }: CuratorBioProps) {
  return (
    <aside
      aria-label="Curator and editorial verification"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-5 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-primary)] font-mono-code text-xs font-bold text-[var(--accent-contrast)]"
          >
            SA
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                Tested &amp; curated by Satvik, B.Tech CS student &amp; AI builder
              </p>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Hands-On Verified
              </span>
            </div>
            {!compact && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Every workflow guide is tested on concrete engineering or creative tasks—checking real inputs, token/context constraints, pricing tiers, and failure modes with zero sponsored placements.
              </p>
            )}
          </div>
        </div>

        <Link
          to="/about"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
        >
          <span>Review Methodology</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
