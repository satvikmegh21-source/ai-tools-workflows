import type { ReactNode } from 'react';
import { ChevronUp } from 'lucide-react';
import { motion, type Variants } from 'motion/react';
import { cn } from '@/lib/utils';
import { RollingNumber } from './RollingNumber';

/**
 * Scroll-reveal variants adapted from Watermelon UI `landing-01`.
 * Animates only GPU-composited opacity + transform for zero CLS.
 */
export const LANDING_CONTAINER_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

export const LANDING_ITEM_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.75, ease: [0.2, 0, 0, 1] },
  },
};

export function LandingScrollSection({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <motion.div
      id={id}
      variants={LANDING_CONTAINER_VARIANTS}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 'some' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function LandingScrollItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div variants={LANDING_ITEM_VARIANTS} className={className}>
      {children}
    </motion.div>
  );
}

interface LandingUpvoteButtonProps {
  toolName: string;
  count: number;
  hasUpvoted: boolean;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  layout?: 'vertical' | 'horizontal';
  className?: string;
}

/**
 * Architectural corner-bracketed upvote button inspired by Watermelon UI `landing-01`.
 */
export function LandingUpvoteButton({
  toolName,
  count,
  hasUpvoted,
  onClick,
  layout = 'vertical',
  className,
}: LandingUpvoteButtonProps) {
  const isHorizontal = layout === 'horizontal';

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      aria-label={`Upvote ${toolName} (${count} upvotes)`}
      aria-pressed={hasUpvoted}
      className={cn(
        'group/upvote relative inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden border font-mono-code transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)]',
        isHorizontal ? 'gap-2.5 px-3.5 py-2' : 'min-w-[54px] flex-col gap-0.5 px-2.5 py-2',
        hasUpvoted
          ? 'border-[var(--ink-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
          : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-card)]',
        className,
      )}
    >
      {/* Subtle architectural dot matrix background on hover */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,currentColor_1px,transparent_1px)] bg-[length:8px_8px] transition-opacity duration-300',
          hasUpvoted ? 'opacity-10' : 'opacity-0 group-hover/upvote:opacity-[0.07]',
        )}
      />

      {/* Corner brackets */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-0 left-0 h-1.5 w-1.5 border-t border-l transition-colors',
          hasUpvoted
            ? 'border-emerald-400'
            : 'border-[var(--ink-primary)]/45 group-hover/upvote:border-[var(--ink-primary)]',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-0 right-0 h-1.5 w-1.5 border-t border-r transition-colors',
          hasUpvoted
            ? 'border-emerald-400'
            : 'border-[var(--ink-primary)]/45 group-hover/upvote:border-[var(--ink-primary)]',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute bottom-0 left-0 h-1.5 w-1.5 border-b border-l transition-colors',
          hasUpvoted
            ? 'border-emerald-400'
            : 'border-[var(--ink-primary)]/45 group-hover/upvote:border-[var(--ink-primary)]',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute right-0 bottom-0 h-1.5 w-1.5 border-r border-b transition-colors',
          hasUpvoted
            ? 'border-emerald-400'
            : 'border-[var(--ink-primary)]/45 group-hover/upvote:border-[var(--ink-primary)]',
        )}
      />

      <span className="relative z-10 inline-flex items-center gap-1">
        <ChevronUp
          className={cn(
            'h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover/upvote:-translate-y-0.5',
            hasUpvoted && 'text-emerald-400',
          )}
          aria-hidden="true"
        />
        {isHorizontal && (
          <span className="text-[11px] font-semibold tracking-wider uppercase">
            {hasUpvoted ? 'Upvoted' : 'Upvote'}
          </span>
        )}
      </span>

      <RollingNumber
        value={count}
        className={cn(
          'relative z-10 font-bold tracking-tight tabular-nums',
          isHorizontal ? 'text-xs' : 'text-[13px]',
        )}
      />
    </motion.button>
  );
}
