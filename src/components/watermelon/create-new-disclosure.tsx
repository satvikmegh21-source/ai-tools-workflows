'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FC,
  type ReactNode,
} from 'react';
import {
  Bot,
  Cpu,
  MessageSquare,
  Plus,
  Workflow,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

export type AddNewEntityKind = 'agent' | 'llm' | 'chatbot' | 'workflow';

export interface DisclosureItem {
  id: string;
  icon: ReactNode;
  label: string;
  description?: string;
}

export interface CreateNewDisclosureProps {
  items?: DisclosureItem[];
  initialOpen?: boolean;
  triggerLabel?: string;
  panelTitle?: string;
  layoutMode?: 'popover' | 'inline';
  onSelect?: (item: DisclosureItem) => void;
  className?: string;
  triggerClassName?: string;
}

export const DEFAULT_KOSHAI_DISCLOSURE_ITEMS: DisclosureItem[] = [
  {
    id: 'agent',
    icon: <Bot className="h-5 w-5" aria-hidden="true" />,
    label: 'AI Agent',
    description: 'Autonomous multi-step workflows, CLI/browser agents',
  },
  {
    id: 'llm',
    icon: <Cpu className="h-5 w-5" aria-hidden="true" />,
    label: 'LLM / Model',
    description: 'Foundation models, open-weights, local/API models',
  },
  {
    id: 'chatbot',
    icon: <MessageSquare className="h-5 w-5" aria-hidden="true" />,
    label: 'Chatbot / Assistant',
    description: 'Conversational interfaces & copilots',
  },
  {
    id: 'workflow',
    icon: <Workflow className="h-5 w-5" aria-hidden="true" />,
    label: 'Workflow / MCP Tool',
    description: 'Developer utilities, MCP servers, automation tools',
  },
];

export const CreateNewDisclosure: FC<CreateNewDisclosureProps> = ({
  items,
  initialOpen = false,
  triggerLabel = 'Add New',
  panelTitle = 'Add to KoshAI',
  layoutMode = 'popover',
  onSelect,
  className,
  triggerClassName,
}) => {
  const [open, setOpen] = useState<boolean>(initialOpen);
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceId = useId();
  const disclosureItems = items ?? DEFAULT_KOSHAI_DISCLOSURE_ITEMS;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleChoose = (item: DisclosureItem) => {
    setOpen(false);
    onSelect?.(item);
  };

  const expandedCard = (
    <motion.div
      key="expanded"
      layoutId={`disclosure-shell-${instanceId}`}
      initial={{ opacity: 0, scale: 0.96, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{
        opacity: 0,
        scale: 0.96,
        y: -4,
        transition: { duration: 0.12 },
      }}
      style={{ borderRadius: 22 }}
      transition={{ type: 'spring', bounce: 0.12, duration: 0.35 }}
      className={cn(
        'border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-1.5 text-[var(--ink-primary)] shadow-2xl',
        layoutMode === 'popover'
          ? 'absolute top-0 right-0 z-50 w-[min(92vw,372px)]'
          : 'w-full',
      )}
    >
      <div className="flex items-center justify-between px-3.5 py-2.5">
        <motion.p
          layoutId={`disclosure-label-${instanceId}`}
          className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase"
        >
          {panelTitle}
        </motion.p>
        <motion.button
          type="button"
          onClick={() => setOpen(false)}
          whileTap={{ scale: 0.92 }}
          aria-label="Close Add New menu"
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--ink-muted)] ring-1 ring-[var(--border-subtle)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </motion.button>
      </div>

      <div className="grid grid-cols-1 gap-1.5 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2 sm:grid-cols-2">
        {disclosureItems.map((item) => (
          <motion.button
            key={item.id}
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleChoose(item)}
            className="group flex cursor-pointer items-start gap-2.5 rounded-2xl border border-transparent p-2.5 text-left transition-all duration-150 hover:border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)] focus-visible:outline-none"
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] text-[var(--ink-secondary)] transition-colors group-hover:border-[var(--border-strong)] group-hover:text-[var(--ink-primary)]">
              {item.icon}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold tracking-tight text-[var(--ink-primary)]">
                {item.label}
              </div>
              {item.description && (
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
                  {item.description}
                </p>
              )}
            </div>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative',
        layoutMode === 'inline' ? 'w-full' : 'inline-flex shrink-0',
        className,
      )}
    >
      <motion.button
        type="button"
        layoutId={`disclosure-shell-${instanceId}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        style={{ borderRadius: 12 }}
        transition={{ type: 'spring', bounce: 0.1, duration: 0.35 }}
        className={cn(
          'tactile-press inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 text-xs font-semibold whitespace-nowrap text-[var(--accent-contrast)] shadow-xs transition-opacity hover:opacity-90',
          layoutMode === 'popover' ? 'h-9' : 'w-full py-2.5 text-sm',
          triggerClassName,
        )}
      >
        <motion.div
          layoutId={`disclosure-label-${instanceId}`}
          className="flex items-center gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{triggerLabel}</span>
        </motion.div>
      </motion.button>

      <AnimatePresence mode="popLayout">
        {open && expandedCard}
      </AnimatePresence>
    </div>
  );
};
