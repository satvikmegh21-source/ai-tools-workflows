import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface MorphingButtonProps {
  buttonText?: string;
  placeholder?: string;
  onSubmit?: (email: string) => void;
  className?: string;
}

/**
 * Adapted from Watermelon UI `morphing-button`
 * (`https://registry.watermelon.sh/r/morphing-button.json`).
 * Smoothly morphs from a compact pill trigger into an inline email capture bar.
 */
export const MorphingButton: React.FC<MorphingButtonProps> = ({
  buttonText = 'Weekly Digest',
  placeholder = 'you@domain.com',
  onSubmit,
  className = '',
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [email, setEmail] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsExpanded(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isExpanded && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isExpanded]);

  const submitValue = () => {
    const trimmed = email.trim();
    if (!trimmed) return;
    onSubmit?.(trimmed);
    setSubmitted(true);
    setIsExpanded(false);
    setEmail('');
    window.setTimeout(() => setSubmitted(false), 2400);
  };

  const handleToggle = (e: React.MouseEvent) => {
    if (submitted) return;
    if (!isExpanded) {
      e.stopPropagation();
      setIsExpanded(true);
    } else if (email.trim()) {
      submitValue();
    } else {
      inputRef.current?.focus();
    }
  };

  const springConfig = {
    type: 'spring',
    stiffness: 260,
    damping: 20,
    mass: 1,
  } as const;

  return (
    <div className={cn('inline-flex items-center will-change-transform', className)}>
      <motion.div
        ref={containerRef}
        layout
        transition={springConfig}
        style={{ borderRadius: 9999 }}
        className={cn(
          'relative flex items-center overflow-hidden border transition-colors duration-300',
          'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
          isExpanded ? 'w-72 p-1 shadow-sm sm:w-80' : 'w-auto p-0.5',
        )}
      >
        <AnimatePresence mode="popLayout">
          {isExpanded && (
            <motion.div
              key="input-container"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={springConfig}
              className="flex flex-1 items-center pl-3.5 pr-2"
            >
              <motion.input
                ref={inputRef}
                layout
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={placeholder}
                aria-label="Email address for weekly AI digest"
                className="w-full bg-transparent text-xs font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none sm:text-sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && email.trim()) {
                    e.preventDefault();
                    submitValue();
                  } else if (e.key === 'Escape') {
                    setIsExpanded(false);
                  }
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          layout
          type="button"
          onClick={handleToggle}
          transition={springConfig}
          className={cn(
            'relative flex cursor-pointer items-center justify-center gap-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors duration-200 sm:text-sm',
            submitted
              ? 'bg-emerald-600 px-4 py-2 text-white'
              : isExpanded
                ? 'bg-[var(--accent-primary)] px-4 py-2 text-[var(--accent-contrast)] shadow-xs'
                : 'bg-[var(--surface-card)] px-4 py-2 text-[var(--ink-primary)] shadow-2xs hover:bg-[var(--surface-page)]',
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {submitted ? (
              <motion.span
                key="check"
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.4 }}
                transition={springConfig}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </motion.span>
            ) : !isExpanded ? (
              <motion.span
                key="bell-icon"
                layout
                initial={{ opacity: 0, scale: 0, filter: 'blur(4px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0, filter: 'blur(4px)' }}
                transition={springConfig}
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              </motion.span>
            ) : null}
          </AnimatePresence>

          <motion.span layout="position" className="tracking-tight">
            {submitted ? 'Subscribed' : isExpanded ? 'Subscribe' : buttonText}
          </motion.span>
        </motion.button>
      </motion.div>
    </div>
  );
};
