import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Compass,
  Cpu,
  DollarSign,
  Lock,
  RotateCcw,
  Sparkles,
  Star,
  Terminal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { sanitizeHttpUrl } from '@shared/security';
import type { Tool } from '@shared/types';
import { fetchAgents } from '@/api/client';
import { ToolMonogram } from '@/components/ToolMonogram';
import {
  WigglingCards,
  type CardData,
} from '@/components/watermelon/wiggling-cards';

interface AgentMatcherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface AgentPreferenceChoices {
  pricing?: 'free_os' | 'freemium_byok' | 'paid_ent';
  source?: 'open_local' | 'cloud_managed';
  environment?: 'cli' | 'ide' | 'web';
  capability?: 'mcp_autonomous' | 'copilot';
}

export interface ScoredAgentMatch {
  agent: Tool;
  score: number;
  reasons: string[];
}

const PREFERENCE_CARDS: CardData[] = [
  {
    id: 'pricing',
    icon: DollarSign,
    badge: 'Step 1 of 4',
    value: 'Pricing Preference',
    subtitle: 'How do you want to pay for and run the agent?',
    label: 'Pricing Preference',
    options: [
      {
        id: 'free_os',
        label: 'Free / Open Source',
        description: 'Zero subscription cost or Apache/MIT repo',
      },
      {
        id: 'freemium_byok',
        label: 'Freemium / BYOK',
        description: 'Bring your own API key or free starter tier',
      },
      {
        id: 'paid_ent',
        label: 'Paid / Hosted Pro',
        description: 'Managed team plans & enterprise support',
      },
    ],
  },
  {
    id: 'source',
    icon: Lock,
    badge: 'Step 2 of 4',
    value: 'Source & Privacy',
    subtitle: 'Where should your code and agent data execute?',
    label: 'Source & Privacy',
    options: [
      {
        id: 'open_local',
        label: 'Open-Source / Local (Ollama)',
        description: 'Self-hostable weights, Ollama/vLLM, full privacy',
      },
      {
        id: 'cloud_managed',
        label: 'Cloud / Proprietary',
        description: 'Instant hosted execution with managed infra',
      },
    ],
  },
  {
    id: 'environment',
    icon: Terminal,
    badge: 'Step 3 of 4',
    value: 'Environment & Interface',
    subtitle: 'Where do you want to invoke this agent daily?',
    label: 'Environment & Interface',
    options: [
      {
        id: 'cli',
        label: 'CLI & Terminal',
        description: 'Runs cleanly inside shell scripts & git pipelines',
      },
      {
        id: 'ide',
        label: 'IDE Extension / Editor',
        description: 'Deep integration inside VS Code, Cursor, or JetBrains',
      },
      {
        id: 'web',
        label: 'Browser / Web Autonomous',
        description: 'Web workspace, browser control, or API orchestration',
      },
    ],
  },
  {
    id: 'capability',
    icon: Cpu,
    badge: 'Step 4 of 4',
    value: 'Agent Capabilities',
    subtitle: 'Pick your ideal autonomy depth & protocol support.',
    label: 'Agent Capabilities',
    options: [
      {
        id: 'mcp_autonomous',
        label: 'MCP Protocol & Multi-Step Autonomous',
        description: 'Tool-calling orchestration, MCP servers, end-to-end tasks',
      },
      {
        id: 'copilot',
        label: 'Lightweight Copilot / Focused Helper',
        description: 'Fast guided suggestions & single-scope tasks',
      },
    ],
  },
];

export function scoreAgentsForPreferences(
  agents: Tool[],
  prefs: AgentPreferenceChoices,
): ScoredAgentMatch[] {
  const results: ScoredAgentMatch[] = agents.map((agent) => {
    let score = 0;
    const reasons: string[] = [];

    if (prefs.pricing === 'free_os') {
      if (agent.is_open_source || agent.pricing_model === 'Open Source' || agent.pricing_tier === 'free') {
        score += 3;
        reasons.push(agent.is_open_source ? 'Open Source' : 'Free Tier');
      }
    } else if (prefs.pricing === 'freemium_byok') {
      if (agent.pricing_tier === 'byok' || agent.pricing_tier === 'freemium' || agent.pricing_model === 'Freemium') {
        score += 3;
        reasons.push(agent.pricing_tier === 'byok' ? 'BYOK Ready' : 'Freemium');
      } else if (agent.pricing_tier === 'free') {
        score += 2;
        reasons.push('Free Core');
      }
    } else if (prefs.pricing === 'paid_ent') {
      if (agent.pricing_model === 'Paid' || agent.pricing_model === 'Freemium') {
        score += 3;
        reasons.push('Hosted / Pro');
      }
    }

    if (prefs.source === 'open_local') {
      if (agent.supports_local_models) {
        score += 3;
        reasons.push('Local / Ollama');
      }
      if (agent.is_open_source) {
        score += 2;
        if (!reasons.includes('Open Source')) reasons.push('Open Source');
      }
    } else if (prefs.source === 'cloud_managed') {
      if (!agent.supports_local_models || agent.interfaces?.includes('web')) {
        score += 2;
        reasons.push('Cloud Ready');
      }
    }

    const interfaces = agent.interfaces ?? [];
    if (prefs.environment === 'cli' && interfaces.includes('cli')) {
      score += 3;
      reasons.push('CLI');
    } else if (prefs.environment === 'ide' && interfaces.includes('ide')) {
      score += 3;
      reasons.push('IDE');
    } else if (
      prefs.environment === 'web' &&
      (interfaces.includes('web') ||
        agent.agent_category === 'Browser & Computer Use')
    ) {
      score += 3;
      reasons.push(
        agent.agent_category === 'Browser & Computer Use'
          ? 'Browser Autonomous'
          : 'Web Workspace',
      );
    }

    if (prefs.capability === 'mcp_autonomous') {
      if (agent.supports_mcp) {
        score += 3;
        reasons.push('MCP Support');
      }
      if (
        agent.agent_category === 'Multi-Agent Orchestration' ||
        agent.agent_category === 'Coding' ||
        agent.agent_category === 'Workflow Automation'
      ) {
        score += 2;
        reasons.push(agent.agent_category);
      }
    } else if (prefs.capability === 'copilot') {
      if (
        agent.agent_category === 'Personal Assistant' ||
        agent.agent_category === 'Research & Search' ||
        agent.agent_category === 'Coding'
      ) {
        score += 2;
        reasons.push(agent.agent_category);
      }
    }

    // Gentle tie-breaker toward starred/featured agents
    const starBoost = agent.stars_count && agent.stars_count >= 5000 ? 0.5 : 0;
    const featuredBoost = agent.is_featured ? 0.25 : 0;

    const uniqueReasons = Array.from(new Set(reasons));
    if (uniqueReasons.length === 0) {
      uniqueReasons.push(
        agent.agent_category || agent.category,
        agent.pricing_model,
      );
    }

    return {
      agent,
      score: score + starBoost + featuredBoost,
      reasons: uniqueReasons.slice(0, 4),
    };
  });

  return results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.agent.stars_count ?? 0) - (a.agent.stars_count ?? 0);
  });
}

export function AgentMatcherModal({
  isOpen,
  onClose,
}: AgentMatcherModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [prefs, setPrefs] = useState<AgentPreferenceChoices>({});
  const [viewMode, setViewMode] = useState<'deck' | 'results'>('deck');
  const [agents, setAgents] = useState<Tool[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || agents.length > 0) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchAgents({ limit: 100, sort: 'popular', signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setAgents(res.tools);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || (err as Error).name === 'AbortError') {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load AI agents for matching.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [isOpen, agents.length]);

  const answeredCount = Object.keys(prefs).length;

  const matches = useMemo(
    () => scoreAgentsForPreferences(agents, prefs).slice(0, 6),
    [agents, prefs],
  );

  const handleSelectOption = (cardId: string | number, optionId: string) => {
    const nextPrefs = {
      ...prefs,
      [String(cardId)]: optionId,
    } as AgentPreferenceChoices;
    setPrefs(nextPrefs);

    if (activeIndex < PREFERENCE_CARDS.length - 1) {
      window.setTimeout(() => {
        setActiveIndex((prev) =>
          Math.min(prev + 1, PREFERENCE_CARDS.length - 1),
        );
      }, 180);
    } else {
      window.setTimeout(() => {
        setViewMode('results');
      }, 220);
    }
  };

  const handleResetDeck = () => {
    setPrefs({});
    setActiveIndex(0);
    setViewMode('deck');
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="discover-agents-title"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 14 }}
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-page)] text-[var(--ink-primary)] shadow-2xl"
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]/70 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)]">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="discover-agents-title"
                  className="text-base font-bold tracking-tight text-[var(--ink-primary)] sm:text-lg"
                >
                  Discover AI Agents
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  {viewMode === 'deck'
                    ? 'Swipe or select preferences to match verified autonomous agents'
                    : `Top recommendations from ${agents.length} indexed AI agents`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Discover Agents modal"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            {viewMode === 'deck' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-1 font-mono-code text-[11px]">
                    <Sparkles className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                    {answeredCount}/{PREFERENCE_CARDS.length} preferences selected
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Tip: drag card left/right or click options
                  </span>
                </div>

                <WigglingCards
                  cards={PREFERENCE_CARDS}
                  activeIndex={activeIndex}
                  onActiveIndexChange={setActiveIndex}
                  selections={prefs as Record<string, string>}
                  onSelectOption={handleSelectOption}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                  <button
                    type="button"
                    onClick={handleResetDeck}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Deck</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('results')}
                    className="tactile-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
                  >
                    <span>
                      {answeredCount > 0
                        ? `Show Matches (${agents.length > 0 ? matches.length : '...'})`
                        : 'Show All Matches'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {answeredCount === 0 ? (
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)]">
                        Showing top starred agents
                      </span>
                    ) : (
                      Object.entries(prefs).map(([k, v]) => {
                        const card = PREFERENCE_CARDS.find((c) => c.id === k);
                        const opt = card?.options?.find((o) => o.id === v);
                        if (!opt) return null;
                        return (
                          <span
                            key={k}
                            className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                          >
                            {opt.label}
                          </span>
                        );
                      })
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewMode('deck')}
                      className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                    >
                      Edit Deck
                    </button>
                    <button
                      type="button"
                      onClick={handleResetDeck}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Reset Deck</span>
                    </button>
                  </div>
                </div>

                {error ? (
                  <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-700 dark:text-red-300">
                    {error}
                  </div>
                ) : loading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-24 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]"
                      />
                    ))}
                  </div>
                ) : matches.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-6 text-center text-sm text-[var(--ink-secondary)]">
                    No AI agents found yet. Reset deck or sync GitHub agents in Admin.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {matches.map(({ agent, reasons }) => (
                      <article
                        key={agent.slug}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 transition-colors hover:border-[var(--border-strong)] sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <ToolMonogram
                            name={agent.name}
                            slug={agent.slug}
                            logoUrl={agent.logo_url}
                            size="sm"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/guide/${agent.slug}`}
                                onClick={onClose}
                                className="text-sm font-semibold text-[var(--ink-primary)] hover:underline"
                              >
                                {agent.name}
                              </Link>
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono-code text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                                <Bot className="h-2.5 w-2.5" aria-hidden="true" />
                                {agent.agent_category || agent.category}
                              </span>
                              {typeof agent.stars_count === 'number' &&
                                agent.stars_count > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 font-mono-code text-[10px] text-amber-700 dark:text-amber-300">
                                    <Star className="h-2.5 w-2.5 fill-current" />
                                    {agent.stars_count.toLocaleString('en-US')}
                                  </span>
                                )}
                            </div>
                            <p className="line-clamp-1 text-xs text-[var(--ink-secondary)]">
                              {agent.tagline}
                            </p>
                            <p className="font-mono-code text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              Matches: {reasons.join(' • ')}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <a
                            href={sanitizeHttpUrl(agent.official_url) ?? '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                          >
                            <span>Visit</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </a>
                          <Link
                            to={`/guide/${agent.slug}`}
                            onClick={onClose}
                            className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-contrast)]"
                          >
                            <span>Playbook</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
