import React, { useState, useEffect } from 'react';
import {
  motion,
  useMotionValue,
  useTransform,
  useMotionTemplate,
  type PanInfo,
} from 'motion/react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Users,
  CreditCard,
  BarChart3,
} from 'lucide-react';
import { FaArrowUpLong } from 'react-icons/fa6';

export interface CardOption {
  id: string;
  label: string;
  description?: string;
}

export interface CardData {
  id: number | string;
  icon: React.ElementType;
  percentage?: string;
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
  options?: CardOption[];
}

const DEFAULT_CARDS: CardData[] = [
  {
    id: 0,
    icon: CreditCard,
    percentage: '2.15%',
    value: '$2,374',
    label: 'Weekly Expense',
  },
  {
    id: 1,
    icon: ShoppingCart,
    percentage: '1.20%',
    value: '$1,589',
    label: 'Weekly Orders',
  },
  {
    id: 2,
    icon: Users,
    percentage: '2.33%',
    value: '$976',
    label: 'Weekly Users',
  },
  {
    id: 3,
    icon: BarChart3,
    percentage: '3.82%',
    value: '$46,748',
    label: 'Weekly Sales',
  },
];

const DRAG_BUFFER = 55;
const VELOCITY_THRESHOLD = 450;

interface WigglingCardProps {
  card: CardData;
  i: number;
  x: ReturnType<typeof useMotionValue<number>>;
  cardWidth: number;
  gap: number;
  selectedOptionId?: string;
  onSelectOption?: (cardId: CardData['id'], optionId: string) => void;
}

const WigglingCard = ({
  card,
  i,
  x,
  cardWidth,
  gap,
  selectedOptionId,
  onSelectOption,
}: WigglingCardProps) => {
  const Icon = card.icon;
  const center = -(i * (cardWidth + gap));

  const distance = useTransform(x, (v: number) => v - center);

  const rotate = useTransform(
    distance,
    [-cardWidth, -cardWidth * 0.1, 0, cardWidth * 0.1, cardWidth],
    [10, 10, 0, -10, -10],
  );

  const blur = useTransform(
    distance,
    [-cardWidth, -cardWidth * 0.2, 0, cardWidth * 0.2, cardWidth],
    [4, 2, 0, 2, 4],
  );

  const opacity = useTransform(
    distance,
    [-cardWidth, -cardWidth * 0.2, 0, cardWidth * 0.2, cardWidth],
    [0.15, 0.8, 1, 0.8, 0.15],
  );

  const filter = useMotionTemplate`blur(${blur}px)`;
  const hasOptions = Boolean(card.options && card.options.length > 0);

  return (
    <motion.div
      style={{
        opacity,
        rotate,
        filter,
        minWidth: cardWidth,
        maxWidth: cardWidth,
      }}
      className={`relative flex flex-col justify-between rounded-[28px] border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:rounded-[32px] sm:p-5 ${
        hasOptions ? 'min-h-[280px]' : 'h-72 sm:h-80'
      }`}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] sm:h-12 sm:w-12">
            <Icon
              className="h-5 w-5 text-[var(--ink-primary)] sm:h-6 sm:w-6"
              strokeWidth={1.75}
            />
          </div>

          {(card.badge || card.percentage) && (
            <div className="flex w-fit items-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-1 font-mono-code text-[11px] font-semibold text-[var(--ink-secondary)]">
              {card.percentage && !card.badge && (
                <FaArrowUpLong className="mr-1 h-2.5 w-2.5" />
              )}
              <span>{card.badge ?? card.percentage}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-0.5">
          <h3
            className={
              hasOptions
                ? 'text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-xl'
                : 'text-3xl font-bold text-[var(--ink-primary)] sm:text-[42px]'
            }
          >
            {card.value}
          </h3>
          <p className="text-xs font-medium text-[var(--ink-secondary)] sm:text-sm">
            {card.subtitle ?? card.label}
          </p>
        </div>

        {hasOptions && card.options && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="mt-1 flex flex-col gap-1.5"
          >
            {card.options.map((opt) => {
              const selected = selectedOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectOption?.(card.id, opt.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-left transition-all ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold sm:text-sm ${
                        selected
                          ? 'text-[var(--accent-contrast)]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      {opt.label}
                    </div>
                    {opt.description && (
                      <div
                        className={`text-[11px] ${
                          selected
                            ? 'text-[var(--accent-contrast)]/80'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {opt.description}
                      </div>
                    )}
                  </div>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected
                        ? 'border-current/40 bg-current/15 text-[var(--accent-contrast)]'
                        : 'border-[var(--border-strong)] text-transparent'
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!hasOptions && (
        <div className="absolute right-6 bottom-7 sm:right-7 sm:bottom-9">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-200 sm:h-12 sm:w-12 dark:bg-neutral-800">
            <ArrowUpRight className="h-5 w-5 text-neutral-900 sm:h-6 sm:w-6 dark:text-neutral-100" />
          </div>
        </div>
      )}
    </motion.div>
  );
};

export interface WigglingCardsProps {
  cards?: CardData[];
  initialIndex?: number;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  selections?: Record<string | number, string>;
  onSelectOption?: (cardId: CardData['id'], optionId: string) => void;
}

export function WigglingCards({
  cards,
  initialIndex,
  activeIndex,
  onActiveIndexChange,
  selections,
  onSelectOption,
}: WigglingCardsProps) {
  const data = cards ?? DEFAULT_CARDS;
  const resolvedDefault =
    typeof initialIndex === 'number' ? initialIndex : cards ? 0 : 1;
  const [internalIndex, setInternalIndex] = useState(resolvedDefault);
  const index = activeIndex !== undefined ? activeIndex : internalIndex;

  const setIndex = (updater: number | ((prev: number) => number)) => {
    const next =
      typeof updater === 'function' ? updater(index) : updater;
    const clamped = Math.max(0, Math.min(next, data.length - 1));
    if (activeIndex === undefined) {
      setInternalIndex(clamped);
    }
    onActiveIndexChange?.(clamped);
  };

  const [dimensions, setDimensions] = useState({ cardWidth: 320, gap: 64 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateDimensions = () => {
      const width = window.innerWidth;
      if (width < 640) {
        setDimensions({
          cardWidth: Math.min(width - 72, 310),
          gap: 28,
        });
      } else {
        setDimensions({
          cardWidth: 348,
          gap: 64,
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const { cardWidth, gap } = dimensions;
  const x = useMotionValue(-(index * (cardWidth + gap)));

  useEffect(() => {
    x.set(-(index * (cardWidth + gap)));
  }, [cardWidth, gap, index, x]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const offset = info.offset.x;
    const velocity = info.velocity.x;

    if (offset < -DRAG_BUFFER || velocity < -VELOCITY_THRESHOLD) {
      setIndex((prev) => Math.min(prev + 1, data.length - 1));
    } else if (offset > DRAG_BUFFER || velocity > VELOCITY_THRESHOLD) {
      setIndex((prev) => Math.max(prev - 1, 0));
    }
  };

  return (
    <div className="flex w-full flex-col items-center overflow-hidden py-1">
      <div style={{ width: cardWidth }} className="relative mt-1">
        <motion.div
          className="flex cursor-grab touch-pan-y active:cursor-grabbing"
          drag="x"
          dragConstraints={{
            left: -(data.length - 1) * (cardWidth + gap),
            right: 0,
          }}
          style={{
            x,
            gap: `${gap}px`,
            perspective: 1000,
          }}
          animate={{
            x: -(index * (cardWidth + gap)),
          }}
          transition={{
            type: 'spring',
            stiffness: 300,
            damping: 36,
          }}
          onDragEnd={handleDragEnd}
        >
          {data.map((card, i) => (
            <WigglingCard
              key={card.id}
              card={card}
              i={i}
              x={x}
              cardWidth={cardWidth}
              gap={gap}
              selectedOptionId={selections?.[card.id]}
              onSelectOption={onSelectOption}
            />
          ))}
        </motion.div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setIndex((prev) => Math.max(prev - 1, 0))}
          disabled={index === 0}
          aria-label="Previous preference card"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition-colors hover:border-neutral-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          {data.map((card, i) => (
            <button
              key={card.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Go to card ${i + 1}: ${card.value}`}
              className={`h-2.5 cursor-pointer rounded-full transition-all duration-200 ease-out ${
                i === index
                  ? 'w-6 bg-neutral-900 dark:bg-neutral-100'
                  : 'w-2.5 bg-neutral-300 hover:bg-neutral-400 dark:bg-neutral-700'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIndex((prev) => Math.min(prev + 1, data.length - 1))}
          disabled={index >= data.length - 1}
          aria-label="Next preference card"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition-colors hover:border-neutral-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
