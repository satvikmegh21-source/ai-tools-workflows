import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { sanitizeHttpUrl } from '@shared/security';
import type { Tool, ToolWithGuide } from '@shared/types';
import { fetchToolBySlug } from '@/api/client';
import { ToolMonogram } from '@/components/ToolMonogram';
import { CopyConfirmButton } from '@/components/watermelon/CopyConfirmButton';
import { ExpandableProfileCard } from '@/components/watermelon/ExpandableProfileCard';
import { LandingUpvoteButton } from '@/components/watermelon/LandingMotion';
import { ShimmerButton } from '@/components/watermelon/ShimmerButton';

interface FeaturedSpotlightProps {
  tools: Tool[];
  upvotedSlugs: Set<string>;
  onUpvote: (slug: string) => void;
}

function SpotlightModalContent({
  tool,
  guide,
  loading,
}: {
  tool: Tool;
  guide: ToolWithGuide | null;
  loading: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const firstPrompt = guide?.usage_guide.starter_prompts[0];

  const handleCopy = async () => {
    if (!firstPrompt) return;
    try {
      await navigator.clipboard.writeText(firstPrompt.prompt_text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard restricted
    }
  };

  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          {tool.description}
        </p>

        {loading && !guide ? (
          <div className="space-y-3">
            <div className="h-16 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
            <div className="h-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
          </div>
        ) : guide ? (
          <>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--ink-primary)] uppercase">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Workflow Overview</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {guide.usage_guide.overview}
              </p>
            </div>

            {guide.usage_guide.agents && guide.usage_guide.agents.length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-semibold tracking-wider text-[var(--ink-primary)] uppercase">
                  Models &amp; Agents ({guide.usage_guide.agents.length})
                </h4>
                <div className="space-y-2">
                  {guide.usage_guide.agents.slice(0, 3).map((agent) => (
                    <div
                      key={agent.name}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-primary)]">
                          {agent.name}
                        </span>
                        <span className="text-[10px] font-medium text-[var(--ink-muted)]">
                          {agent.role}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                        {agent.use_case}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {guide.usage_guide.steps.length > 0 && (
              <div>
                <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-[var(--ink-primary)] uppercase">
                  Quick Playbook ({guide.usage_guide.steps.length} steps)
                </h4>
                <ol className="space-y-2">
                  {guide.usage_guide.steps.slice(0, 3).map((step) => (
                    <li
                      key={step.step_number}
                      className="flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[10px] font-semibold text-[var(--accent-contrast)]">
                        {step.step_number}
                      </span>
                      <span className="pt-0.5 font-medium text-[var(--ink-primary)]">
                        {step.title}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {firstPrompt && (
              <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)]">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2">
                  <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
                    Starter Prompt: {firstPrompt.label}
                  </span>
                  <CopyConfirmButton
                    copied={copied}
                    onClick={handleCopy}
                    copyLabel="Copy"
                    copiedLabel="Copied"
                    className="px-2.5 py-1 text-[11px]"
                  />
                </div>
                <pre className="font-mono-code max-h-24 overflow-y-auto whitespace-pre-wrap p-3 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {firstPrompt.prompt_text}
                </pre>
              </div>
            )}
          </>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
        <a
          href={sanitizeHttpUrl(tool.official_url) ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="tactile-press inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
        >
          <span>Visit Platform</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
        </a>

        <Link to={`/guide/${tool.slug}`}>
          <ShimmerButton
            type="button"
            tabIndex={-1}
            className="cursor-pointer px-4 py-2 text-xs"
          >
            <span>Open Full Workflow Guide</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </ShimmerButton>
        </Link>
      </div>
    </div>
  );
}

export function FeaturedSpotlight({
  tools,
  upvotedSlugs,
  onUpvote,
}: FeaturedSpotlightProps) {
  const featured = tools.filter((t) => t.is_featured).slice(0, 3);
  const [guidesBySlug, setGuidesBySlug] = useState<
    Record<string, ToolWithGuide>
  >({});
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);

  if (featured.length === 0) return null;

  const handleOpenChange = (slug: string, open: boolean) => {
    if (!open || guidesBySlug[slug]) return;
    setLoadingSlug(slug);
    fetchToolBySlug(slug)
      .then((res) => {
        setGuidesBySlug((prev) => ({ ...prev, [slug]: res }));
      })
      .catch(() => {
        // Fallback: modal still shows tool description and links cleanly
      })
      .finally(() => {
        setLoadingSlug((curr) => (curr === slug ? null : curr));
      });
  };

  return (
    <section aria-label="Featured AI Spotlight">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--ink-primary)]" aria-hidden="true" />
          <h2 className="font-mono-code text-xs font-semibold tracking-widest text-[var(--ink-primary)] uppercase">
            {'//'} Featured Spotlight
          </h2>
        </div>
        <span className="text-xs text-[var(--ink-muted)]">
          Click any card for a side-by-side playbook preview
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {featured.map((tool) => {
          const hasUpvoted = upvotedSlugs.has(tool.slug);

          return (
            <ExpandableProfileCard
              key={tool.id}
              id={tool.slug}
              imageSrc={tool.logo_url}
              badge={tool.pricing_model}
              subtitle={tool.category}
              title={tool.name}
              summary={tool.tagline}
              onOpenChange={(open) => handleOpenChange(tool.slug, open)}
              visual={
                <div className="relative flex h-full w-full items-start justify-end bg-linear-to-b from-[var(--surface-card)] to-[var(--surface-subtle)] p-5">
                  <div
                    aria-hidden="true"
                    className="bg-editorial-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top_right,black_20%,transparent_75%)]"
                  />
                  <div className="relative z-10 mt-8 mr-1">
                    <ToolMonogram
                      name={tool.name}
                      slug={tool.slug}
                      logoUrl={tool.logo_url}
                      size="md"
                    />
                  </div>
                </div>
              }
              expandedVisual={
                <div className="relative flex h-full w-full flex-col justify-between bg-[var(--surface-subtle)] p-7 text-[var(--ink-primary)]">
                  <div
                    aria-hidden="true"
                    className="bg-editorial-grid pointer-events-none absolute inset-0 opacity-60"
                  />

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1 text-[11px] font-medium text-[var(--ink-primary)]">
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      {tool.pricing_model}
                    </span>

                    <LandingUpvoteButton
                      toolName={tool.name}
                      count={tool.upvotes_count}
                      hasUpvoted={hasUpvoted}
                      layout="horizontal"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpvote(tool.slug);
                      }}
                    />
                  </div>

                  <div className="relative z-10 my-auto flex flex-col items-start gap-4 py-4">
                    <ToolMonogram
                      name={tool.name}
                      slug={tool.slug}
                      logoUrl={tool.logo_url}
                      size="lg"
                    />
                    <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {tool.tagline}
                    </p>
                  </div>

                  <div className="relative z-10 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--ink-muted)]">
                    Category:{' '}
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {tool.category}
                    </span>
                  </div>
                </div>
              }
              content={() => (
                <SpotlightModalContent
                  tool={tool}
                  guide={guidesBySlug[tool.slug] ?? null}
                  loading={loadingSlug === tool.slug}
                />
              )}
            />
          );
        })}
      </div>
    </section>
  );
}
