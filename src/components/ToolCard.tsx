import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  ChevronDown,
  GitBranch,
  Scale,
  Sparkles,
  Star,
} from 'lucide-react';
import { motion } from 'motion/react';
import { sanitizeHttpUrl } from '@shared/security';
import type { PricingModel, Tool } from '@shared/types';
import {
  LANDING_ITEM_VARIANTS,
  LandingUpvoteButton,
} from '@/components/watermelon/LandingMotion';
import { ShimmerButton } from '@/components/watermelon/ShimmerButton';
import { useOptionalCompare } from '@/context/CompareContext';
import { ToolMonogram } from './ToolMonogram';

interface ToolCardProps {
  tool: Tool;
  hasUpvoted: boolean;
  onUpvote: (slug: string) => void;
  index?: number;
  compact?: boolean;
}

const PRICING_BADGE_STYLES: Record<PricingModel, string> = {
  Free: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300',
  Freemium:
    'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)]',
  Paid: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300',
  'Open Source':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-300',
};

function formatStarsCount(stars: number): string {
  if (stars >= 1000) {
    return `${(stars / 1000).toFixed(stars >= 10000 ? 0 : 1)}k`;
  }
  return String(stars);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function ToolCard({
  tool,
  hasUpvoted,
  onUpvote,
  index = 0,
  compact = false,
}: ToolCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [agentsExpanded, setAgentsExpanded] = useState(false);
  const compareCtx = useOptionalCompare();
  const isComparing = compareCtx ? compareCtx.isSelected(tool.slug) : false;

  const [sheen, setSheen] = useState({
    x: 50,
    y: 50,
    isHovered: false,
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener('change', updatePreference);
    return () => mediaQuery.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (prefersReducedMotion || event.pointerType === 'touch') return;
      const el = cardRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const relX = (event.clientX - rect.left) / rect.width;
      const relY = (event.clientY - rect.top) / rect.height;

      const sheenX = clamp(relX * 100, 0, 100);
      const sheenY = clamp(relY * 100, 0, 100);

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = requestAnimationFrame(() => {
        setSheen({
          x: sheenX,
          y: sheenY,
          isHovered: true,
        });
      });
    },
    [prefersReducedMotion],
  );

  const handlePointerLeave = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    setSheen({
      x: 50,
      y: 50,
      isHovered: false,
    });
  }, []);

  return (
    <motion.div
      variants={LANDING_ITEM_VARIANTS}
      className="h-full"
    >
      <article
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`tilt-card-surface relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-md ${
          compact ? 'p-4' : 'p-6'
        }`}
      >
        {/* Subtle radial cursor sheen */}
        {!prefersReducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-200"
            style={{
              opacity: sheen.isHovered ? 1 : 0,
              background: `radial-gradient(340px circle at ${sheen.x}% ${sheen.y}%, rgba(148, 163, 184, 0.08), transparent 65%)`,
            }}
          />
        )}

        <div className="relative z-10 space-y-4">
          {/* Card header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3.5">
              <ToolMonogram
                name={tool.name}
                slug={tool.slug}
                logoUrl={tool.logo_url}
                size={compact ? 'sm' : 'md'}
                priority={index < 3}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
                    <Link
                      to={`/guide/${tool.slug}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {tool.name}
                    </Link>
                  </h2>
                  {tool.entry_type === 'agent' && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono-code text-[10px] font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                      <Bot className="h-2.5 w-2.5" aria-hidden="true" />
                      Agent
                    </span>
                  )}
                  {tool.is_featured && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2 py-0.5 font-mono-code text-[10px] font-medium tracking-wider text-[var(--ink-secondary)] uppercase">
                      <Sparkles
                        className="h-2.5 w-2.5 text-amber-500"
                        aria-hidden="true"
                      />
                      Featured
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-page)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                    {tool.entry_type === 'agent' && tool.agent_category
                      ? tool.agent_category
                      : tool.category}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${PRICING_BADGE_STYLES[tool.pricing_model]}`}
                  >
                    {tool.pricing_model}
                  </span>
                  {tool.entry_type === 'agent' &&
                    typeof tool.stars_count === 'number' &&
                    tool.stars_count > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 font-mono-code text-[10px] font-medium text-amber-700 dark:text-amber-300">
                        <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                        {formatStarsCount(tool.stars_count)}
                      </span>
                    )}
                </div>
                {tool.entry_type === 'agent' && tool.framework_or_stack && (
                  <p className="mt-1 truncate font-mono-code text-[10px] text-[var(--ink-muted)]">
                    Stack: {tool.framework_or_stack}
                  </p>
                )}
              </div>
            </div>

            <LandingUpvoteButton
              toolName={tool.name}
              count={tool.upvotes_count}
              hasUpvoted={hasUpvoted}
              onClick={() => onUpvote(tool.slug)}
              layout="vertical"
            />
          </div>

          <p className="line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            {tool.tagline}
          </p>

          {tool.agents && tool.agents.length > 0 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono-code text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  <Bot className="h-3 w-3 text-[var(--ink-primary)]" aria-hidden="true" />
                  <span>Models &amp; Agents ({tool.agents.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAgentsExpanded((v) => !v)}
                  aria-expanded={agentsExpanded}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[var(--ink-primary)] hover:underline"
                >
                  <span>{agentsExpanded ? 'Hide uses' : 'View uses'}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-200 ${
                      agentsExpanded ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {!agentsExpanded ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tool.agents.slice(0, 3).map((agent) => (
                    <span
                      key={agent.name}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]"
                    >
                      {agent.name}
                    </span>
                  ))}
                  {tool.agents.length > 3 && (
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]">
                      +{tool.agents.length - 3} more
                    </span>
                  )}
                </div>
              ) : (
                <ul className="mt-2.5 space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
                  {tool.agents.map((agent) => (
                    <li key={agent.name} className="text-xs leading-relaxed">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {agent.name}
                        </span>
                        <span className="rounded border border-[var(--border-subtle)] bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                          {agent.role}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                        {agent.use_case}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div
          className={`relative z-10 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-4 ${
            compact ? 'mt-4' : 'mt-6'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <a
              href={sanitizeHttpUrl(tool.official_url) ?? '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="group/ext tactile-press inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
            >
              <span>
                {tool.entry_type === 'agent' ? 'Visit Agent' : 'Visit Tool'}
              </span>
              <ArrowUpRight
                className="arrow-external-icon h-3.5 w-3.5 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
            </a>

            {tool.entry_type === 'agent' &&
              sanitizeHttpUrl(tool.repo_url) &&
              sanitizeHttpUrl(tool.repo_url) !== sanitizeHttpUrl(tool.official_url) && (
                <a
                  href={sanitizeHttpUrl(tool.repo_url) ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open GitHub Repository"
                  aria-label={`${tool.name} GitHub repository`}
                  className="tactile-press inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}

            {compareCtx && (
              <button
                type="button"
                aria-pressed={isComparing}
                onClick={() => compareCtx.toggleCompare(tool)}
                title={
                  isComparing
                    ? `Remove ${tool.name} from comparison`
                    : `Add ${tool.name} to comparison`
                }
                className={`tactile-press inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors ${
                  isComparing
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-page)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {isComparing ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isComparing ? 'Added' : 'Compare'}</span>
              </button>
            )}
          </div>

          <Link to={`/guide/${tool.slug}`} className="group/int">
            <ShimmerButton
              as="span"
              className="cursor-pointer px-3.5 py-2 text-xs"
            >
              <span>How to Use</span>
              <ArrowRight
                className="arrow-internal-icon h-3.5 w-3.5"
                aria-hidden="true"
              />
            </ShimmerButton>
          </Link>
        </div>
      </article>
    </motion.div>
  );
}
