import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Share2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InlineShareToastProps {
  label: string;
  url?: string;
  className?: string;
}

export function InlineShareToast({
  label,
  url,
  className,
}: InlineShareToastProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const target = url ?? window.location.href;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if restricted
    }
  };

  return (
    <motion.div
      layout="position"
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      className={cn(
        'relative inline-flex h-10 items-center overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] pl-3.5 pr-1.5 shadow-xs',
        className,
      )}
    >
      <AnimatePresence>
        {copied && (
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '0%' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.8, ease: 'linear' }}
            className="pointer-events-none absolute inset-0 bg-emerald-500/15"
          />
        )}
      </AnimatePresence>

      <div className="relative z-10 flex items-center gap-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {!copied ? (
            <motion.div
              key="idle"
              initial={{ opacity: 0, filter: 'blur(3px)', scale: 0.96 }}
              animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
              exit={{ opacity: 0, filter: 'blur(3px)', scale: 0.96 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
              className="flex items-center gap-2.5"
            >
              <span className="max-w-[260px] truncate text-xs font-medium text-[var(--ink-secondary)] sm:max-w-xs">
                {label}
              </span>
              <motion.button
                type="button"
                onClick={handleCopy}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] shadow-2xs hover:border-[var(--border-strong)]"
              >
                <Share2 className="h-3 w-3 text-[var(--ink-secondary)]" aria-hidden="true" />
                <span>Share</span>
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="done"
              initial={{ opacity: 0, filter: 'blur(3px)', scale: 1.06 }}
              animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
              exit={{ opacity: 0, filter: 'blur(3px)', scale: 1.06 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
              className="flex items-center gap-1.5 px-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guide link copied!</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
