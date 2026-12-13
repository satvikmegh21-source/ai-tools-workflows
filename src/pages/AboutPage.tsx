import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Code2, FileCheck2, ShieldCheck } from 'lucide-react';
import { buildAboutSeo, categoryToSlug, type InitialRouteData } from '@shared/seo';
import { TOOL_CATEGORIES } from '@shared/types';
import { Header } from '@/components/Header';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { SeoSync } from '@/components/seo/SeoSync';
import { AnnouncementBar } from '@/components/watermelon/AnnouncementBar';
import { Footer } from '@/components/watermelon/Footer';
import {
  LandingScrollItem,
  LandingScrollSection,
} from '@/components/watermelon/LandingMotion';

import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';

interface AboutPageProps {
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  initialData?: InitialRouteData;
}

const TESTING_CRITERIA = [
  {
    title: 'Concrete Input / Output Checks',
    body: 'Every tool is evaluated on realistic developer or creative inputs—such as multi-file refactors, SQL optimization, PDF extraction, or typography rendering—rather than cherry-picked marketing demos.',
    icon: Code2,
  },
  {
    title: 'Explicit Limitations & Failure Modes',
    body: 'Each playbook documents where a model breaks down: context-recall dropoff, temporal video artifacts, licensing constraints, or hallucinated citations.',
    icon: ShieldCheck,
  },
  {
    title: 'Copy-Ready Starter Prompts',
    body: 'Every guide includes tested starter prompt templates using clear placeholders so builders can reproduce consistent output formats on their first run.',
    icon: FileCheck2,
  },
];

export function AboutPage({
  onOpenSubmitModal,
  initialData,
}: AboutPageProps) {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const seo = buildAboutSeo(
    initialData?.baseUrl ||
      (typeof window !== 'undefined'
        ? window.location.origin
        : 'http://localhost:3001'),
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <SeoSync seo={seo} baseUrl={initialData?.baseUrl} />
      <AnnouncementBar />

      <Header
        searchQuery=""
        onSearchChange={() => {}}
        onOpenSubmitModal={onOpenSubmitModal}
        showSearch={false}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-10 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <Breadcrumbs
            items={[
              { name: 'Home', path: '/' },
              { name: 'About', path: '/about' },
            ]}
          />

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-8">
            <p className="font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
              {'//'} Editorial Standards &amp; Methodology
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              About KoshAI &amp; Our Review Methodology
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              KoshAI exists to replace vague AI tool roundups with practical engineering documentation. Instead of listing hundreds of unverified wrappers, every indexed platform includes exact setup steps, copy-ready starter prompts, pricing transparency, and real failure modes.
            </p>
          </section>
        </div>

        {/* Curator Bio Card */}
        <LandingScrollSection>
          <LandingScrollItem>
            <section
              aria-labelledby="curator-bio-heading"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-6 sm:p-8"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div
                  aria-hidden="true"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-primary)] font-mono-code text-lg font-bold text-[var(--accent-contrast)]"
                >
                  SA
                </div>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="curator-bio-heading"
                      className="text-xl font-semibold text-[var(--ink-primary)]"
                    >
                      Tested &amp; curated by Satvik, B.Tech CS student &amp; AI builder
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Independent Curator
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    I build full-stack web applications, local LLM tooling, and developer automation workflows while completing my B.Tech in Computer Science. KoshAI started as my personal field notebook tracking which models and tools hold up under real codebase constraints, latency budgets, and repeatable prompt structures.
                  </p>
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    <strong>Editorial Independence:</strong> KoshAI accepts zero paid placements, affiliate rankings, or sponsored badges. Pricing tags (Free, Freemium, Paid, Open Source) reflect actual public access tiers at the time of testing.
                  </p>
                </div>
              </div>
            </section>
          </LandingScrollItem>
        </LandingScrollSection>

        {/* Testing Criteria */}
        <LandingScrollSection>
          <section aria-labelledby="testing-criteria-heading" className="space-y-4">
            <LandingScrollItem>
              <h2
                id="testing-criteria-heading"
                className="text-xl font-semibold tracking-tight text-[var(--ink-primary)]"
              >
                How Every Tool Guide Is Evaluated
              </h2>
            </LandingScrollItem>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {TESTING_CRITERIA.map((item) => {
                const Icon = item.icon;
                return (
                  <LandingScrollItem key={item.title}>
                    <article className="h-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
                      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-primary)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {item.body}
                      </p>
                    </article>
                  </LandingScrollItem>
                );
              })}
            </div>
          </section>
        </LandingScrollSection>

        {/* Category Hub Links */}
        <LandingScrollSection>
          <LandingScrollItem>
            <section
              aria-labelledby="browse-categories-heading"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-8"
            >
              <h2
                id="browse-categories-heading"
                className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]"
              >
                Browse Tested Categories
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {TOOL_CATEGORIES.map((category) => (
                  <Link
                    key={category}
                    to={`/category/${categoryToSlug(category)}`}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-3 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    <span>{category}</span>
                    <ArrowRight className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          </LandingScrollItem>
        </LandingScrollSection>
      </main>

      <Footer onOpenSubmitModal={onOpenSubmitModal} />
    </div>
  );
}
