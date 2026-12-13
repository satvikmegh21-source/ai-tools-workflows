import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  MotionConfig,
  type Transition,
} from 'motion/react';
import {
  Check,
  Loader2,
  Monitor,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { BiSolidPencil } from 'react-icons/bi';
import { FaCircleCheck } from 'react-icons/fa6';
import { BsDashCircleFill } from 'react-icons/bs';
import { MdTimelapse } from 'react-icons/md';
import { LuTimer } from 'react-icons/lu';
import { HiPencil } from 'react-icons/hi2';
import { cn } from '@/lib/utils';
import type { ResolvedTheme, ThemeMode } from '@/context/ThemeProvider';

/*  TYPES  */

export type BadgeIconType = 'loader' | 'clock' | 'timer' | 'check' | 'minus';

export interface BadgeConfig {
  text: string;
  icon: BadgeIconType;
  color: string;
}

const DEFAULT_BADGE: BadgeConfig = {
  text: 'Completed',
  icon: 'check',
  color: 'green',
};

const COLORS = [
  {
    id: 'blue',
    bg: 'bg-[#016FFE]',
    badgeBg: 'bg-[#E7F1FD] dark:bg-[#016FFE]/10',
    text: 'text-[#016FFE] dark:text-[#3890FF]',
  },
  {
    id: 'yellow',
    bg: 'bg-[#2EBE52]',
    badgeBg: 'bg-[#E0FAE7] dark:bg-[#2EBE52]/10',
    text: 'text-[#2EBE52] dark:text-[#4ADE80]',
  },
  {
    id: 'orange',
    bg: 'bg-[#FFC405]',
    badgeBg: 'bg-[#FBF1DE] dark:bg-[#FFC405]/10',
    text: 'text-[#FFC405] dark:text-[#FFD700]',
  },
  {
    id: 'green',
    bg: 'bg-emerald-500',
    badgeBg: 'bg-emerald-50 dark:bg-emerald-500/10',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'red',
    bg: 'bg-[#FE322B]',
    badgeBg: 'bg-[#FCECEC] dark:bg-[#FE322B]/10',
    text: 'text-[#FE322B] dark:text-[#FF5C57]',
  },
];

const ICONS: Record<BadgeIconType, React.ElementType> = {
  loader: Loader2,
  clock: MdTimelapse,
  timer: LuTimer,
  check: FaCircleCheck,
  minus: BsDashCircleFill,
};

const springTransition: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 38,
  mass: 1,
};

type EditBadgeProps = {
  initialBadge?: BadgeConfig;
  onChange?: (badge: BadgeConfig) => void;
};

export function EditBadge({
  initialBadge = DEFAULT_BADGE,
  onChange,
}: EditBadgeProps) {
  const [badge, setBadge] = useState<BadgeConfig>(initialBadge);
  const [tempBadge, setTempBadge] = useState<BadgeConfig>(initialBadge);
  const [isEditing, setIsEditing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentColor = COLORS.find((c) => c.id === badge.color) || COLORS[0];
  const IconComponent = ICONS[badge.icon];

  const handleOpen = () => {
    setTempBadge(badge);
    setIsEditing(true);
  };

  const handleUpdate = () => {
    setBadge(tempBadge);
    onChange?.(tempBadge);
    setIsEditing(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsEditing(false);
      }
    };
    if (isEditing) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isEditing]);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      ref={containerRef}
    >
      <MotionConfig transition={springTransition}>
        <AnimatePresence>
          {!isEditing ? (
            <div key="close" className="flex items-center gap-2">
              <motion.div
                layoutId="eb-container"
                style={{ borderRadius: 32 }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <motion.div
                  layoutId="badge-container"
                  className={`flex items-center gap-2 rounded-full px-3 py-1.5 ${currentColor.badgeBg} ${currentColor.text} cursor-default text-xs font-bold select-none`}
                >
                  <motion.div layoutId={badge.icon}>
                    <IconComponent
                      className={`h-4 w-4 ${badge.icon === 'loader' ? 'animate-spin' : ''}`}
                    />
                  </motion.div>
                  <motion.span
                    layoutId="badge-text"
                    className="tracking-tight capitalize"
                  >
                    {badge.text}
                  </motion.span>
                </motion.div>
              </motion.div>
              <motion.button
                type="button"
                onClick={handleOpen}
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                aria-label="Edit status badge"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#edecf0] bg-[#F6F5FA] text-[#28272A] dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-100"
              >
                <BiSolidPencil className="h-3.5 w-3.5 fill-current" />
              </motion.button>
            </div>
          ) : (
            <motion.div
              key="open"
              layoutId="eb-container"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0 } }}
              style={{ borderRadius: 24 }}
              className="absolute top-0 right-0 z-50 w-72 rounded-3xl border-2 border-[#EBEBF0] bg-[#fefefe] p-5 shadow-2xl dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#87868F] dark:text-neutral-400">
                  Edit Badge
                </h2>
                <button
                  type="button"
                  title="close"
                  onClick={() => setIsEditing(false)}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B0B0B7] text-[#fefefe] dark:bg-neutral-700 dark:text-neutral-300"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={3} />
                </button>
              </div>

              <div className="mb-4">
                <motion.input
                  layoutId="badge-text"
                  type="text"
                  autoFocus
                  value={tempBadge.text}
                  onChange={(e) =>
                    setTempBadge((prev) => ({ ...prev, text: e.target.value }))
                  }
                  className="w-full rounded-xl border-2 border-[#EBEBF0] bg-white px-3 py-2 text-sm font-bold text-neutral-900 capitalize transition-colors focus:border-neutral-900 focus:outline-none dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100 dark:focus:border-neutral-100"
                  placeholder="Enter status..."
                />
              </div>

              <div className="mb-4 grid grid-cols-5 gap-2">
                {(Object.keys(ICONS) as BadgeIconType[]).map((iconKey) => {
                  const Icon = ICONS[iconKey];
                  const isSelected = tempBadge.icon === iconKey;
                  return (
                    <motion.button
                      key={iconKey}
                      type="button"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() =>
                        setTempBadge((prev) => ({ ...prev, icon: iconKey }))
                      }
                      className="relative flex aspect-square items-center justify-center rounded-xl border-2 border-[#EBEBF0] text-[#AFAEB7] transition-all dark:border-neutral-800 dark:text-neutral-300"
                    >
                      {isSelected && (
                        <motion.div
                          layout
                          layoutId="selected-pill"
                          className="absolute inset-0 rounded-xl border-2 border-[#28272A] bg-transparent dark:border-neutral-100"
                        />
                      )}
                      <Icon className="h-4 w-4" />
                    </motion.button>
                  );
                })}
              </div>

              <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#EBEBF0] p-2 dark:border-neutral-800">
                {COLORS.map((color) => {
                  const isSelected = tempBadge.color === color.id;
                  return (
                    <motion.button
                      key={color.id}
                      type="button"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() =>
                        setTempBadge((prev) => ({ ...prev, color: color.id }))
                      }
                      className={`h-7 w-7 rounded-full ${color.bg} relative flex items-center justify-center shadow-sm`}
                    >
                      {isSelected && (
                        <HiPencil className="h-3.5 w-3.5 text-[#fefefe]" />
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleUpdate}
                className="w-full rounded-full bg-[#28272A] py-2.5 text-sm font-bold text-[#FBFBFD] shadow-md dark:bg-neutral-100 dark:text-neutral-900"
              >
                Update Badge
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </MotionConfig>
    </div>
  );
}

interface ThemeEditBadgeProps {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  onSelectTheme: (mode: ThemeMode) => void;
  compact?: boolean;
  labelClassName?: string;
  align?: 'right' | 'left';
  className?: string;
}

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ElementType;
  badgeStyle: string;
}> = [
  {
    id: 'light',
    label: 'Light',
    shortLabel: 'Light',
    description: 'Clean bright workspace',
    icon: Sun,
    badgeStyle:
      'border-amber-200 bg-amber-50/90 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
  },
  {
    id: 'dark',
    label: 'Dark',
    shortLabel: 'Dark',
    description: 'Low-glare dark mode',
    icon: Moon,
    badgeStyle:
      'border-indigo-200 bg-indigo-50/90 text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200',
  },
  {
    id: 'system',
    label: 'System',
    shortLabel: 'System',
    description: 'Follow OS appearance',
    icon: Monitor,
    badgeStyle:
      'border-emerald-200 bg-emerald-50/90 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200',
  },
];

export function ThemeEditBadge({
  theme,
  resolvedTheme,
  onSelectTheme,
  compact = false,
  labelClassName,
  align = 'right',
  className,
}: ThemeEditBadgeProps) {
  const [isEditing, setIsEditing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = useId();

  const activeMeta =
    THEME_OPTIONS.find((opt) => opt.id === theme) ?? THEME_OPTIONS[0];
  const ActiveIcon = activeMeta.icon;

  useEffect(() => {
    if (!isEditing) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsEditing(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsEditing(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isEditing]);

  return (
    <div
      ref={containerRef}
      className={cn('relative inline-flex shrink-0 items-center', className)}
    >
      <MotionConfig transition={springTransition}>
        <motion.button
          type="button"
          layoutId={`theme-badge-${uid}`}
          onClick={() => setIsEditing((prev) => !prev)}
          aria-expanded={isEditing}
          aria-haspopup="listbox"
          aria-label={`Theme: ${activeMeta.label}. Click to change theme mode`}
          title={`Theme: ${activeMeta.label} (${resolvedTheme})`}
          style={{ borderRadius: 999 }}
          className={cn(
            'tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors',
            activeMeta.badgeStyle,
          )}
        >
          <ActiveIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span
            className={
              labelClassName ?? (compact ? 'hidden sm:inline' : 'inline')
            }
          >
            Theme: {activeMeta.shortLabel}
          </span>
          <BiSolidPencil
            className="ml-0.5 h-3 w-3 opacity-70"
            aria-hidden="true"
          />
        </motion.button>

        <AnimatePresence>
          {isEditing && (
            <motion.div
              key="theme-editor"
              layoutId={`theme-badge-${uid}`}
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -4, transition: { duration: 0.12 } }}
              style={{ borderRadius: 20 }}
              role="listbox"
              aria-label="Select theme mode"
              className={cn(
                'absolute top-0 z-50 w-60 border border-[var(--border-strong)] bg-[var(--surface-card)] p-3 text-[var(--ink-primary)] shadow-2xl',
                align === 'right' ? 'right-0' : 'left-0',
              )}
            >
              <div className="mb-2.5 flex items-center justify-between px-1">
                <span className="font-mono-code text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  Appearance Mode
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  aria-label="Close theme selector"
                  className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-1">
                {THEME_OPTIONS.map((option) => {
                  const OptionIcon = option.icon;
                  const selected = theme === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onSelectTheme(option.id);
                        setIsEditing(false);
                      }}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors',
                        selected
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                          : 'border-transparent bg-[var(--surface-subtle)]/70 text-[var(--ink-primary)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)]',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <OptionIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold">
                            {option.label}
                          </div>
                          <div
                            className={cn(
                              'truncate text-[10px]',
                              selected
                                ? 'text-[var(--accent-contrast)]/75'
                                : 'text-[var(--ink-muted)]',
                            )}
                          >
                            {option.description}
                          </div>
                        </div>
                      </div>
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </MotionConfig>
    </div>
  );
}
