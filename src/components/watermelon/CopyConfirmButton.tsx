import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CopyConfirmButtonProps {
  copied: boolean;
  onClick: () => void;
  copyLabel?: string;
  copiedLabel?: string;
  className?: string;
}

export function CopyConfirmButton({
  copied,
  onClick,
  copyLabel = 'Copy prompt',
  copiedLabel = 'Copied',
  className,
}: CopyConfirmButtonProps) {
  const activeText = copied ? copiedLabel : copyLabel;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={activeText}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.96 }}
      className={cn(
        'relative inline-flex cursor-pointer items-center justify-center gap-1.5 overflow-hidden rounded-full border px-3 py-1.5 text-xs font-medium shadow-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)] focus-visible:ring-offset-1',
        copied
          ? 'border-[#15803D] bg-[#15803D] text-white'
          : 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]',
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={copied ? 'check' : 'copy'}
          initial={{ opacity: 0, scale: 0.35, filter: 'blur(3px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.35, filter: 'blur(3px)' }}
          transition={{ type: 'spring', duration: 0.28, bounce: 0 }}
          className="inline-flex items-center"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 stroke-[2.4]" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </motion.span>
      </AnimatePresence>

      <span
        aria-hidden="true"
        className="inline-flex tracking-tight will-change-transform"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {activeText.split('').map((char, index) => (
            <motion.span
              key={`${copied ? 'c' : 'u'}-${index}-${char}`}
              initial={{ opacity: 0, y: 4, scale: 0.75 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: {
                  type: 'spring',
                  stiffness: 280,
                  damping: 22,
                  delay: 0.018 * index,
                },
              }}
              exit={{ opacity: 0, y: -4, scale: 0.75 }}
            >
              {char === ' ' ? '\u00A0' : char}
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
    </motion.button>
  );
}
