import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface RollingNumberProps {
  value: number;
  className?: string;
}

const digitVariants = {
  initial: (dir: number) => ({
    y: dir >= 0 ? 12 : -12,
    opacity: 0,
    scale: 0.7,
    filter: 'blur(2px)',
  }),
  animate: {
    y: 0,
    opacity: 1,
    scale: 1,
    filter: 'blur(0px)',
  },
  exit: (dir: number) => ({
    y: dir >= 0 ? -12 : 12,
    opacity: 0,
    scale: 0.7,
    filter: 'blur(2px)',
  }),
};

/**
 * Adapted from Watermelon UI `stepper`
 * (`https://ui.watermelon.sh/animated-components/stepper`).
 * Provides spring-based rolling digit transitions whenever a counter updates.
 */
export function RollingNumber({ value, className }: RollingNumberProps) {
  const [prevValue, setPrevValue] = useState(value);
  const direction = value >= prevValue ? 1 : -1;

  useEffect(() => {
    setPrevValue(value);
  }, [value]);

  const digits = String(value).split('');

  return (
    <span
      className={cn(
        'inline-flex items-center tabular-nums leading-none',
        className,
      )}
    >
      {digits.map((digit, idx) => (
        <span
          key={`${idx}-${digits.length}`}
          className="relative inline-flex h-[1.15em] w-[0.62em] items-center justify-center overflow-hidden"
        >
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            <motion.span
              key={`${idx}-${digit}`}
              custom={direction}
              variants={digitVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={{
                type: 'spring',
                stiffness: 260,
                damping: 20,
                mass: 0.9,
              }}
              className="absolute inset-0 flex items-center justify-center"
            >
              {digit}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}
