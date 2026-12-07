import React, { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
  type Transition,
} from 'motion/react';
import type { Tool } from '@shared/types';
import { ToolMonogram } from '@/components/ToolMonogram';
import { cn } from '@/lib/utils';

export interface SwipeCardItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  href: string;
  externalUrl?: string;
  icon: ReactNode;
}

interface CardSwipeProps {
  tools?: Tool[];
  items?: SwipeCardItem[];
}

const ITEM_WIDTH = 310;
const GAP = 16;
const CONTAINER_WIDTH = ITEM_WIDTH + GAP;
const DRAG_BUFFER = 45;
const VELOCITY_THRESHOLD = 450;

const SPRING_OPTIONS: Transition = {
  type: 'spring',
  stiffness: 330,
  damping: 30,
};

function CarouselCard({
  item,
  index,
  x,
  itemCount,
}: {
  item: SwipeCardItem;
  index: number;
  x: ReturnType<typeof useMotionValue<number>>;
  itemCount: number;
}) {
  const nextIndex = Math.min(index + 1, itemCount - 1);
  const prevIndex = Math.max(index - 1, 0);

  const range = [
    -(index + 1) * CONTAINER_WIDTH,
    -index * CONTAINER_WIDTH,
    -(index - 1) * CONTAINER_WIDTH,
  ];
  const outputRange = [nextIndex ? 28 : 28, 0, prevIndex ? -28 : -28];

  const rotateY = useTransform(x, range, outputRange, { clamp: true });

  return (
    <motion.div
      style={{
        width: ITEM_WIDTH,
        minHeight: 330,
        rotateY,
        flexShrink: 0,
      }}
      transition={SPRING_OPTIONS}
      className="flex cursor-grab flex-col justify-between rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)] select-none active:cursor-grabbing"
    >
      <div>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] shadow-2xs">
            {item.icon}
          </div>
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)]">
            {item.subtitle}
          </span>
        </div>

        <h3 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)]">
          {item.title}
        </h3>

        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          {item.description}
        </p>
      </div>

      <div className="mt-6 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
        {item.externalUrl && (
          <a
            href={item.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <span>Visit</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
          </a>
        )}
        <Link
          to={item.href}
          onPointerDown={(e) => e.stopPropagation()}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90"
        >
          <span>Open Playbook</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </motion.div>
  );
}

/**
 * Adapted from Watermelon UI `card-swipe`
 * (`https://registry.watermelon.sh/r/card-swipe.json`).
 * Gesture-driven swipeable card stack with 3D `rotateY` perspective and pagination controls.
 */
export const CardSwipe: React.FC<CardSwipeProps> = ({ tools = [], items }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const x = useMotionValue(0);

  const deckItems: SwipeCardItem[] =
    items ??
    tools.slice(0, 6).map((tool) => ({
      id: tool.id,
      title: tool.name,
      subtitle: tool.category,
      description: tool.tagline,
      href: `/guide/${tool.slug}`,
      externalUrl: tool.official_url,
      icon: (
        <ToolMonogram
          name={tool.name}
          slug={tool.slug}
          logoUrl={tool.logo_url}
          size="md"
        />
      ),
    }));

  if (deckItems.length === 0) return null;

  const safeIndex = Math.min(currentIndex, deckItems.length - 1);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const offset = info.offset.x;
    const velocity = info.velocity.x;

    if (offset < -DRAG_BUFFER || velocity < -VELOCITY_THRESHOLD) {
      setCurrentIndex((prev) => Math.min(prev + 1, deckItems.length - 1));
    } else if (offset > DRAG_BUFFER || velocity > VELOCITY_THRESHOLD) {
      setCurrentIndex((prev) => Math.max(prev - 1, 0));
    }
  };

  const leftConstraint = -((ITEM_WIDTH + GAP) * (deckItems.length - 1));

  return (
    <div className="flex flex-col items-center justify-center">
      <div
        className="relative overflow-hidden py-1"
        style={{ width: ITEM_WIDTH }}
      >
        <motion.div
          className="flex"
          drag="x"
          dragConstraints={{ left: leftConstraint, right: 0 }}
          style={{
            gap: GAP,
            perspective: 1000,
            perspectiveOrigin: safeIndex * ITEM_WIDTH + ITEM_WIDTH / 2,
            x,
          }}
          onDragEnd={handleDragEnd}
          animate={{ x: -(safeIndex * CONTAINER_WIDTH) }}
          transition={SPRING_OPTIONS}
        >
          {deckItems.map((item, index) => (
            <CarouselCard
              key={item.id}
              item={item}
              index={index}
              x={x}
              itemCount={deckItems.length}
            />
          ))}
        </motion.div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setCurrentIndex((p) => Math.max(0, p - 1))}
          disabled={safeIndex <= 0}
          aria-label="Previous spotlight card"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-2">
          {deckItems.map((item, i) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Show ${item.title}`}
              onClick={() => setCurrentIndex(i)}
              className={cn(
                'h-2 cursor-pointer rounded-full transition-all duration-200',
                safeIndex === i
                  ? 'w-5 bg-[var(--ink-primary)]'
                  : 'w-2 bg-[var(--border-strong)] hover:bg-[var(--ink-muted)]',
              )}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            setCurrentIndex((p) => Math.min(deckItems.length - 1, p + 1))
          }
          disabled={safeIndex >= deckItems.length - 1}
          aria-label="Next spotlight card"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
