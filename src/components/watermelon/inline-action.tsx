import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  MotionConfig,
  type Transition,
} from 'motion/react';
import { AlertCircle, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type InlineActionStatus = 'idle' | 'loading' | 'success' | 'error';

interface InlineActionProps {
  label?: string;
  icon?: React.ReactNode;
  actionText: string;
  successText?: string;
  errorText?: string;
  onAction?: () => Promise<void> | void;
  status?: InlineActionStatus;
  type?: 'button' | 'submit';
  disabled?: boolean;
  variant?: 'row' | 'button';
  theme?: 'light' | 'dark' | 'system';
  className?: string;
}

const springTransition: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 35,
  mass: 1,
};

export const InlineAction: React.FC<InlineActionProps> = ({
  label,
  icon,
  actionText,
  successText = 'Saved!',
  errorText,
  onAction,
  status: controlledStatus,
  type = 'button',
  disabled = false,
  variant = 'button',
  theme = 'system',
  className,
}) => {
  const [internalStatus, setInternalStatus] =
    useState<InlineActionStatus>('idle');
  const [internalError, setInternalError] = useState<string | null>(null);

  const isControlled = controlledStatus !== undefined;
  const status = isControlled ? controlledStatus : internalStatus;
  const resolvedError = errorText ?? internalError;

  const handleTrigger = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || status === 'loading') {
      e.preventDefault();
      return;
    }
    if (!onAction) return;
    if (type === 'button') {
      e.preventDefault();
    }
    if (!isControlled) {
      setInternalStatus('loading');
      setInternalError(null);
    }
    try {
      await onAction();
      if (!isControlled) {
        setInternalStatus('success');
      }
    } catch (err) {
      if (!isControlled) {
        setInternalStatus('error');
        setInternalError(
          err instanceof Error ? err.message : 'Action failed. Try again.',
        );
      }
    }
  };

  useEffect(() => {
    if (isControlled) return;
    if (internalStatus === 'success') {
      const timer = window.setTimeout(() => setInternalStatus('idle'), 2000);
      return () => window.clearTimeout(timer);
    }
    if (internalStatus === 'error') {
      const timer = window.setTimeout(() => {
        setInternalStatus('idle');
        setInternalError(null);
      }, 3200);
      return () => window.clearTimeout(timer);
    }
  }, [internalStatus, isControlled]);

  const forcedTheme =
    theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : '';

  if (variant === 'button') {
    const isBusy = status === 'loading';
    return (
      <MotionConfig transition={springTransition}>
        <div className={cn('inline-flex flex-col items-end gap-1', forcedTheme)}>
          <motion.button
            type={type}
            disabled={disabled || isBusy}
            onClick={type === 'button' ? handleTrigger : undefined}
            aria-busy={isBusy}
            animate={{
              minWidth:
                status === 'success'
                  ? 112
                  : status === 'loading'
                    ? 136
                    : undefined,
            }}
            className={cn(
              'tactile-press relative inline-flex h-10 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-full px-5 text-xs font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60',
              status === 'success'
                ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                : status === 'error'
                  ? 'border border-red-500/40 bg-red-600 text-white'
                  : 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-95',
              className,
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {(status === 'idle' || status === 'error') && (
                <motion.span
                  key={status}
                  initial={{ opacity: 0, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, filter: 'blur(4px)' }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {status === 'error' ? (
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    icon
                  )}
                  <span>{status === 'error' ? 'Retry' : actionText}</span>
                </motion.span>
              )}

              {status === 'loading' && (
                <motion.span
                  key="loading"
                  initial={{ opacity: 0, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, filter: 'blur(4px)' }}
                  className="flex w-24 items-center justify-center"
                >
                  <span className="relative h-1.5 w-full overflow-hidden rounded-full bg-current/25">
                    <motion.span
                      className="absolute top-0 bottom-0 w-[35%] rounded-full bg-current"
                      initial={{ left: '0%' }}
                      animate={{ left: '65%' }}
                      transition={{
                        duration: 0.75,
                        repeat: Infinity,
                        repeatType: 'reverse',
                        ease: 'easeInOut',
                      }}
                    />
                  </span>
                </motion.span>
              )}

              {status === 'success' && (
                <motion.span
                  key="success"
                  initial={{ opacity: 0, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, filter: 'blur(4px)' }}
                  className="relative inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <motion.span
                    initial={{ x: '-100%' }}
                    animate={{ x: '160%' }}
                    transition={{ duration: 0.65, ease: 'easeOut' }}
                    className="pointer-events-none absolute inset-0 skew-x-[-30deg] bg-linear-to-r from-transparent via-white/40 to-transparent"
                  />
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                  <span>{successText}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          {status === 'error' && resolvedError && (
            <span className="text-[11px] font-medium text-red-600 dark:text-red-400">
              {resolvedError}
            </span>
          )}
        </div>
      </MotionConfig>
    );
  }

  return (
    <div
      className={cn(
        'flex w-full items-center justify-center px-2',
        forcedTheme,
        className,
      )}
    >
      <div className="flex w-full max-w-sm items-center justify-between overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5 shadow-sm transition-colors duration-300">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && (
            <div className="flex shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] p-2.5 text-[var(--ink-primary)]">
              {icon}
            </div>
          )}
          <span className="truncate text-sm font-bold text-[var(--ink-primary)]">
            {label ?? actionText}
          </span>
        </div>

        <MotionConfig transition={springTransition}>
          <motion.div
            className="relative flex h-10 items-center overflow-hidden rounded-full bg-[var(--surface-subtle)] px-2 py-1"
            animate={{
              width: status === 'success' ? 44 : 112,
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {(status === 'idle' || status === 'error') && (
                <motion.button
                  key={status}
                  type={type}
                  disabled={disabled}
                  onClick={handleTrigger}
                  initial={{ opacity: 0, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, filter: 'blur(4px)' }}
                  className="w-full cursor-pointer rounded-full text-xs font-bold whitespace-nowrap text-[var(--ink-primary)]"
                >
                  {status === 'error' ? 'Retry' : actionText}
                </motion.button>
              )}

              {status === 'loading' && (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, filter: 'blur(4px)' }}
                  className="w-full px-1"
                >
                  <div className="relative h-1.5 flex-1 rounded-full bg-[var(--border-strong)]">
                    <motion.div
                      className="absolute top-0 bottom-0 w-[30%] rounded-full bg-[var(--ink-primary)]"
                      initial={{ left: '0%' }}
                      animate={{ left: '70%' }}
                      transition={{
                        duration: 0.8,
                        repeat: Infinity,
                        repeatType: 'reverse',
                        ease: 'easeInOut',
                      }}
                    />
                  </div>
                </motion.div>
              )}

              {status === 'success' && (
                <motion.div
                  key="success"
                  initial={{ filter: 'blur(4px)', opacity: 0 }}
                  animate={{ filter: 'blur(0px)', opacity: 1 }}
                  exit={{ filter: 'blur(4px)', opacity: 0 }}
                  className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                >
                  <Check className="h-4 w-4 stroke-2" aria-hidden="true" />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </MotionConfig>
      </div>
    </div>
  );
};
