import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ShimmerButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'dark' | 'light';
}

/**
 * Adapted from Watermelon UI `shimmer-button`
 * (`https://ui.watermelon.sh/animated-components/shimmer-button`).
 */
export function ShimmerButton({
  children,
  className,
  variant = 'dark',
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      className={cn(
        'group tactile-press relative inline-flex items-center justify-center overflow-hidden rounded-xl font-medium transition-all duration-300',
        variant === 'dark'
          ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs hover:opacity-92'
          : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]',
        className,
      )}
      {...props}
    >
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {children}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 -translate-x-full transition-transform duration-700 ease-out group-hover:translate-x-full',
          variant === 'dark'
            ? 'bg-linear-to-r from-transparent via-white/20 to-transparent dark:via-black/15'
            : 'bg-linear-to-r from-transparent via-slate-900/5 to-transparent dark:via-white/10',
        )}
      />
    </button>
  );
}
