import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { buildNotFoundSeo, categoryToSlug, type InitialRouteData } from '@shared/seo';
import { TOOL_CATEGORIES } from '@shared/types';
import { Header } from '@/components/Header';
import { SeoSync } from '@/components/seo/SeoSync';
import { Footer } from '@/components/watermelon/Footer';

import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';

interface NotFoundPageProps {
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  initialData?: InitialRouteData;
}

export function NotFoundPage({
  onOpenSubmitModal,
  initialData,
}: NotFoundPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const seo = buildNotFoundSeo(location.pathname);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <SeoSync seo={seo} baseUrl={initialData?.baseUrl} />

      <Header
        searchQuery=""
        onSearchChange={() => {}}
        onOpenSubmitModal={onOpenSubmitModal}
        showSearch={false}
      />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 text-center sm:p-12">
          <p className="font-mono-code text-xs font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
            HTTP 404 &bull; Not Found
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
            Page Not Found
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
            The requested AI tool guide or route (<code className="font-mono-code">{location.pathname}</code>) does not exist or may have moved.
          </p>

          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto mt-6 flex max-w-md items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search AI tools (e.g. Cursor, Claude)..."
                aria-label="Search AI directory"
                className="h-10 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-10 cursor-pointer rounded-full bg-[var(--accent-primary)] px-5 text-xs font-semibold text-[var(--accent-contrast)]"
            >
              Search
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Return to Directory</span>
            </Link>
            <Link
              to="/about"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <span>About &amp; Methodology</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 border-t border-[var(--border-subtle)] pt-8 text-left">
            <h2 className="font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
              {'//'} Browse Top AI Categories
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {TOOL_CATEGORIES.map((category) => (
                <Link
                  key={category}
                  to={`/category/${categoryToSlug(category)}`}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  {category}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>

      <Footer onOpenSubmitModal={onOpenSubmitModal} />
    </div>
  );
}
