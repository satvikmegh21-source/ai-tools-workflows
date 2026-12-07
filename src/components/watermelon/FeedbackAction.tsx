import { useState } from 'react';
import { AlertOctagon, Loader2, RotateCw } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';

interface FeedbackActionProps {
  message: string;
  onRetry: () => void;
}

export function FeedbackAction({ message, onRetry }: FeedbackActionProps) {
  const [retrying, setRetrying] = useState(false);

  const handleRetry = () => {
    setRetrying(true);
    onRetry();
    window.setTimeout(() => setRetrying(false), 1200);
  };

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-6 py-12 text-center">
      <MotionConfig transition={{ type: 'spring', bounce: 0.25, duration: 0.5 }}>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <motion.div
            layout
            className="flex items-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-5 py-2.5 shadow-xs"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={retrying ? 'loading' : 'error'}
                initial={{ opacity: 0, scale: 0.4, filter: 'blur(2px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0.4, filter: 'blur(2px)' }}
                className="inline-flex items-center"
              >
                {retrying ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-[var(--ink-primary)]"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertOctagon
                    className="h-4 w-4 text-red-500"
                    aria-hidden="true"
                  />
                )}
              </motion.span>
            </AnimatePresence>
            <span
              className={`text-sm font-medium ${
                retrying
                  ? 'text-[var(--ink-primary)]'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {retrying ? 'Reconnecting to IndexAI...' : message}
            </span>
          </motion.div>

          <AnimatePresence mode="popLayout">
            {!retrying && (
              <motion.button
                type="button"
                onClick={handleRetry}
                initial={{ opacity: 0, x: -16, scale: 0.85 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -16, scale: 0.85 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-medium text-[var(--accent-contrast)] shadow-xs hover:opacity-90"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </div>
  );
}
