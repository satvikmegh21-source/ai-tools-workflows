import { type ReactNode, useEffect, useState } from 'react';
import { ArrowUpRight, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { sanitizeHttpUrl } from '@shared/security';
import { cn } from '@/lib/utils';

export interface ExpandableProfileCardProps {
  id: string;
  imageSrc?: string | null;
  visual?: ReactNode;
  expandedVisual?: ReactNode;
  title: string;
  subtitle: string;
  summary?: string;
  badge?: string;
  content?: ReactNode | ((isOpen: boolean) => ReactNode);
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/**
 * Adapted from Watermelon UI `expandable-profile-card`
 * (`https://registry.watermelon.sh/r/expandable-profile-card.json`).
 * Morphs via shared-element `layoutId` from a calm surface spotlight card into
 * a side-by-side detail modal.
 */
export function ExpandableProfileCard({
  id,
  imageSrc,
  visual,
  expandedVisual,
  title,
  subtitle,
  summary,
  badge,
  content,
  onOpenChange,
  className,
}: ExpandableProfileCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const safeImageSrc = sanitizeHttpUrl(imageSrc);
  const layoutId = `expandable-profile-card-${id}`;

  useEffect(() => {
    setImgError(false);
  }, [safeImageSrc]);

  const setOpen = (next: boolean) => {
    setIsOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const resolvedContent =
    typeof content === 'function' ? content(isOpen) : content;

  return (
    <>
      <motion.div
        layoutId={layoutId}
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        whileHover="hover"
        aria-label={`Inspect ${title} spotlight preview`}
        className={cn(
          'group relative h-52 w-full cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-colors hover:border-[var(--border-strong)] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)] focus-visible:ring-offset-2',
          className,
        )}
      >
        {safeImageSrc && !imgError ? (
          <motion.img
            layoutId={`image-${layoutId}`}
            src={safeImageSrc}
            alt={`${title} official preview icon`}
            width={400}
            height={208}
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-20"
            variants={{
              hover: { scale: 1.04 },
            }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          />
        ) : (
          <motion.div
            layoutId={`visual-${layoutId}`}
            variants={{
              hover: { scale: 1.02 },
            }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            {visual}
          </motion.div>
        )}

        {badge && (
          <div className="absolute top-4 left-4 z-10 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
            <Sparkles className="h-2.5 w-2.5 text-amber-500" aria-hidden="true" />
            <span>{badge}</span>
          </div>
        )}

        <div className="pointer-events-none absolute top-4 right-4 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-muted)] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:border-[var(--border-strong)] group-hover:text-[var(--ink-primary)]">
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </div>

        <div className="absolute bottom-0 left-0 z-10 w-full translate-y-1 p-5 transition-transform duration-300 ease-out group-hover:translate-y-0">
          <motion.p
            layoutId={`subtitle-${layoutId}`}
            className="mb-1 font-mono-code text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase"
          >
            {subtitle}
          </motion.p>
          <motion.h3
            layoutId={`title-${layoutId}`}
            className="text-lg font-semibold tracking-tight text-[var(--ink-primary)] sm:text-xl"
          >
            {title}
          </motion.h3>
          {summary && (
            <p className="mt-1 line-clamp-1 text-xs text-[var(--ink-secondary)]">
              {summary}
            </p>
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`${title} details`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-black/45 backdrop-blur-sm"
            />

            <motion.div
              layoutId={layoutId}
              className="relative z-10 flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-2xl md:h-[78vh] md:flex-row"
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close spotlight preview"
                className="absolute top-3 right-3 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/95 text-[var(--ink-primary)] shadow-sm backdrop-blur-sm transition-colors hover:bg-[var(--surface-elevated)] md:top-4 md:right-4"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="relative h-56 w-full shrink-0 overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] md:h-full md:w-[42%] md:border-r md:border-b-0">
                {safeImageSrc && !imgError ? (
                  <motion.img
                    layoutId={`image-${layoutId}`}
                    src={safeImageSrc}
                    alt={`${title} official preview icon`}
                    width={380}
                    height={380}
                    loading="lazy"
                    decoding="async"
                    onError={() => setImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <motion.div
                    layoutId={`visual-${layoutId}`}
                    className="h-full w-full"
                  >
                    {expandedVisual ?? visual}
                  </motion.div>
                )}
              </div>

              <div className="flex h-full w-full flex-col overflow-y-auto p-6 sm:p-8 md:w-[58%]">
                <motion.p
                  layoutId={`subtitle-${layoutId}`}
                  className="mb-2 font-mono-code text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase"
                >
                  {subtitle}
                </motion.p>
                <motion.h3
                  layoutId={`title-${layoutId}`}
                  className="mb-5 border-b border-[var(--border-subtle)] pb-4 text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-3xl"
                >
                  {title}
                </motion.h3>

                <motion.div
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ delay: 0.14, duration: 0.25 }}
                  className="grow text-sm leading-relaxed text-[var(--ink-secondary)]"
                >
                  {resolvedContent}
                </motion.div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
