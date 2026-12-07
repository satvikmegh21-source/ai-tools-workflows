import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Rocket, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export function AnnouncementBar() {
  const [dismissed, setDismissed] = useState(false);

  return (
    <AnimatePresence initial={false}>
      {!dismissed && (
        <motion.div
          initial={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5 text-xs sm:text-[13px]">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-2.5 py-0.5 font-mono-code text-[10px] font-semibold tracking-wider text-[var(--accent-contrast)] uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Curated
              </span>
              <p className="truncate text-[var(--ink-secondary)]">
                Every indexed AI tool includes a step-by-step workflow playbook &amp; copy-ready starter prompts.
              </p>
              <Link
                to="/guide/claude-sonnet"
                className="group relative hidden shrink-0 items-center gap-1 font-medium text-[var(--ink-primary)] sm:inline-flex"
              >
                <span className="relative before:absolute before:-bottom-0.5 before:left-0 before:h-px before:w-full before:origin-right before:scale-x-0 before:bg-[var(--ink-primary)] before:transition-transform before:duration-300 before:ease-out group-hover:before:origin-left group-hover:before:scale-x-100">
                  Explore featured guide
                </span>
                <Rocket
                  className="h-3.5 w-3.5 text-[var(--ink-primary)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss announcement"
              className="shrink-0 cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
