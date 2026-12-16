import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bot,
  ChevronDown,
  Command,
  Compass,
  Cpu,
  GitBranch,
  Layers,
  Menu,
  Search,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { categoryToSlug } from '@shared/seo';
import { sanitizeHttpUrl } from '@shared/security';
import { TOOL_CATEGORIES } from '@shared/types';
import {
  CreateNewDisclosure,
  type AddNewEntityKind,
} from '@/components/watermelon/create-new-disclosure';
import { ThemeEditBadge } from '@/components/watermelon/edit-badge';
import { useTheme } from '@/context/ThemeProvider';
import { useWorkspace } from '@/context/WorkspaceContext';
import { cn } from '@/lib/utils';

const loadCommandSearchDialog = () =>
  import('@/components/watermelon/CommandSearchDialog');
const loadAgentMatcherModal = () => import('@/components/AgentMatcherModal');
const loadDashboardPage = () => import('@/pages/DashboardPage');

const LazyCommandSearchDialog = lazy(() =>
  loadCommandSearchDialog().then((m) => ({
    default: m.CommandSearchDialog,
  })),
);
const LazyAgentMatcherModal = lazy(() =>
  loadAgentMatcherModal().then((m) => ({
    default: m.AgentMatcherModal,
  })),
);

const GITHUB_URL = 'https://github.com/satvikmegh21-source/ai-tools-workflows';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenSubmitModal: (preset?: AddNewEntityKind) => void;
  showSearch?: boolean;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function GithubMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

export function Header({
  searchQuery,
  onSearchChange,
  onOpenSubmitModal,
  showSearch = true,
}: HeaderProps) {
  const [commandOpen, setCommandOpen] = useState(false);
  const [matcherOpen, setMatcherOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileAccordionOpen, setMobileAccordionOpen] = useState(true);
  const closeTimeoutRef = useRef<number | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { profile, setProfileModalOpen } = useWorkspace();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (event.key === 'Escape') {
        setMegaMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setMegaMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  const openMegaMenu = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setMegaMenuOpen(true);
  };

  const scheduleCloseMegaMenu = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = window.setTimeout(() => {
      setMegaMenuOpen(false);
    }, 140);
  };

  return (
    <>
      <header
        ref={navRef}
        className="sticky top-0 z-30 w-full border-b border-[var(--border-subtle)] bg-[var(--surface-page)]/95 backdrop-blur-md"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 2xl:px-8">
          {/* Left: Brand + Navigation2 Desktop Mega-Menu */}
          <div className="flex min-w-0 flex-1 items-center gap-2 2xl:gap-4">
            <Link
              to="/"
              className="group flex shrink-0 items-center gap-2 text-[var(--ink-primary)] focus:outline-none"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--ink-primary)] transition-transform duration-200 group-hover:scale-105">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5 fill-current 2xl:h-6 2xl:w-6"
                  aria-hidden="true"
                >
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </span>
              <span className="text-base font-bold tracking-tight whitespace-nowrap text-[var(--ink-primary)] 2xl:text-lg">
                KoshAI
              </span>
            </Link>

            <nav
              aria-label="Primary Navigation"
              className="no-scrollbar hidden min-w-0 items-center gap-0.5 overflow-x-auto whitespace-nowrap lg:flex"
            >
              <Link
                to="/"
                className="shrink-0 rounded-xl px-1.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] xl:px-2 2xl:px-2.5 2xl:text-sm"
              >
                AI Tools
              </Link>

              <Link
                to="/?type=agent#directory"
                className="inline-flex shrink-0 items-center gap-1 rounded-xl px-1.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] xl:px-2 2xl:gap-1.5 2xl:px-2.5 2xl:text-sm"
              >
                <Bot className="h-3.5 w-3.5 text-[var(--ink-primary)]" aria-hidden="true" />
                <span>AI Agents</span>
              </Link>

              <button
                type="button"
                onClick={() => setMatcherOpen(true)}
                onMouseEnter={() => {
                  void loadAgentMatcherModal();
                }}
                onFocus={() => {
                  void loadAgentMatcherModal();
                }}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-1.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] xl:px-2 2xl:gap-1.5 2xl:px-2.5 2xl:text-sm"
              >
                <Compass className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                <span>Discover Agents</span>
              </button>

              <Link
                to="/about"
                className="flex shrink-0 items-center gap-1.5 rounded-xl px-1.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] xl:px-2 2xl:px-2.5 2xl:text-sm"
              >
                <span>Methodology</span>
                <span className="hidden h-5 items-center rounded-full bg-[var(--accent-primary)] px-2 text-[10px] font-semibold text-[var(--accent-contrast)] 2xl:inline-flex">
                  E-E-A-T
                </span>
              </Link>

              <div
                onMouseEnter={openMegaMenu}
                onMouseLeave={scheduleCloseMegaMenu}
                className="shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setMegaMenuOpen((prev) => !prev)}
                  aria-expanded={megaMenuOpen}
                  aria-haspopup="true"
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1 rounded-xl px-1.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors xl:px-2 2xl:px-2.5 2xl:text-sm',
                    megaMenuOpen
                      ? 'bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]',
                  )}
                >
                  <span>Categories</span>
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-200',
                      megaMenuOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <Link
                to="/dashboard"
                onMouseEnter={() => {
                  void loadDashboardPage();
                }}
                onFocus={() => {
                  void loadDashboardPage();
                }}
                className="shrink-0 rounded-xl px-1.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] xl:px-2 2xl:px-2.5 2xl:text-sm"
              >
                Dashboard
              </Link>
            </nav>
          </div>

          {/* Right: Quick Search, GitHub, Theme EditBadge, Profile, Add New Disclosure */}
          <div className="hidden shrink-0 items-center gap-1 lg:flex 2xl:gap-1.5">
            {showSearch ? (
              <>
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  onMouseEnter={() => {
                    void loadCommandSearchDialog();
                  }}
                  title="Search tools (⌘K)"
                  aria-label="Open quick jump search"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] xl:hidden"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <div className="relative hidden w-32 items-center xl:flex 2xl:mr-0.5 2xl:w-40">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)] 2xl:left-3"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onFocus={() => {
                      void loadCommandSearchDialog();
                    }}
                    placeholder="Search tools..."
                    aria-label="Search AI tools"
                    className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] pr-11 pl-7 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors focus:border-[var(--ink-primary)] focus:bg-[var(--surface-card)] focus:outline-none 2xl:pr-14 2xl:pl-8"
                  />
                  <button
                    type="button"
                    onClick={() => setCommandOpen(true)}
                    onMouseEnter={() => {
                      void loadCommandSearchDialog();
                    }}
                    title="Quick Jump Palette (⌘K)"
                    aria-label="Open quick jump search"
                    className="absolute right-1.5 top-1/2 inline-flex -translate-y-1/2 cursor-pointer items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <Command className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>K</span>
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Open quick jump search"
                className="mr-1 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Search</span>
                <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--surface-card)] px-1 text-[10px] text-[var(--ink-muted)]">
                  ⌘K
                </kbd>
              </button>
            )}

            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub Repository"
              title="GitHub Repositories"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              <GithubMark className="h-5 w-5" />
            </a>

            <ThemeEditBadge
              theme={theme}
              resolvedTheme={resolvedTheme}
              onSelectTheme={setTheme}
              labelClassName="hidden xl:inline"
            />

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              title={
                profile.fullName
                  ? `Profile settings (${profile.fullName})`
                  : 'Set up your profile'
              }
              aria-label="Open profile settings"
              className="mr-0.5 inline-flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
            >
              {sanitizeHttpUrl(profile.avatarUrl) ? (
                <img
                  src={sanitizeHttpUrl(profile.avatarUrl) ?? undefined}
                  alt={`${profile.fullName} profile avatar`}
                  width={36}
                  height={36}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{getInitials(profile.fullName)}</span>
              )}
            </button>

            <CreateNewDisclosure
              triggerLabel="Add New"
              layoutMode="popover"
              onSelect={(item) =>
                onOpenSubmitModal(item.id as AddNewEntityKind)
              }
            />
          </div>

          {/* Mobile Controls (Navigation2 Mobile Row) */}
          <div className="flex items-center gap-1 lg:hidden">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Search tools"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub Repository"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              <GithubMark className="h-5 w-5" />
            </a>

            <ThemeEditBadge
              theme={theme}
              resolvedTheme={resolvedTheme}
              onSelectTheme={setTheme}
              compact
            />

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Full-Width Navigation2 Mega Menu Dropdown */}
        {megaMenuOpen && (
          <div
            onMouseEnter={openMegaMenu}
            onMouseLeave={scheduleCloseMegaMenu}
            className="absolute inset-x-0 top-full z-40 hidden w-full border-b border-[var(--border-subtle)] bg-[var(--surface-page)] shadow-lg lg:block"
          >
            <div className="mx-auto grid max-w-6xl grid-cols-4 gap-6 divide-x divide-[var(--border-subtle)] px-6 py-8">
              {/* Column 1 */}
              <div className="flex flex-col pr-4">
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-subtle)]">
                  <Cpu className="h-5 w-5 text-[var(--ink-primary)]" aria-hidden="true" />
                </div>
                <h3 className="mb-1 text-sm font-medium text-[var(--ink-primary)]">
                  Curated AI Stack
                </h3>
                <p className="mb-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Browse tools verified with real prompts, setup workflows, and model breakdowns.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/"
                    onClick={() => setMegaMenuOpen(false)}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    All Tools
                  </Link>
                  <Link
                    to="/?pricing=Free"
                    onClick={() => setMegaMenuOpen(false)}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                    Free Tier
                  </Link>
                  <Link
                    to="/?pricing=Open+Source"
                    onClick={() => setMegaMenuOpen(false)}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                    Open Source
                  </Link>
                </div>
              </div>

              {/* Column 2 */}
              <div className="flex flex-col gap-3 px-6">
                <h4 className="mb-1 text-xs font-medium text-[var(--ink-muted)] uppercase">
                  Core Tracks
                </h4>
                {TOOL_CATEGORIES.slice(0, 4).map((category) => (
                  <Link
                    key={category}
                    to={`/category/${categoryToSlug(category)}`}
                    onClick={() => setMegaMenuOpen(false)}
                    className="text-sm font-medium tracking-tight text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                  >
                    {category}
                  </Link>
                ))}
              </div>

              {/* Column 3 */}
              <div className="flex flex-col gap-3 px-6">
                <h4 className="mb-1 text-xs font-medium text-[var(--ink-muted)] uppercase">
                  Workflows &amp; Guides
                </h4>
                {TOOL_CATEGORIES.slice(4).map((category) => (
                  <Link
                    key={category}
                    to={`/category/${categoryToSlug(category)}`}
                    onClick={() => setMegaMenuOpen(false)}
                    className="text-sm font-medium tracking-tight text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                  >
                    {category}
                  </Link>
                ))}
                <Link
                  to="/about"
                  onClick={() => setMegaMenuOpen(false)}
                  className="text-sm font-medium tracking-tight text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                >
                  Review Methodology
                </Link>
              </div>

              {/* Column 4: Featured Guide Highlight */}
              <div className="flex flex-col pl-6">
                <h4 className="mb-3 text-xs font-medium text-[var(--ink-muted)] uppercase">
                  Featured
                </h4>
                <Link
                  to="/guide/claude-sonnet"
                  onClick={() => setMegaMenuOpen(false)}
                  className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-5 transition-all hover:border-[var(--border-strong)]"
                >
                  <div>
                    <span className="mb-3 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]">
                      <Sparkles className="h-3 w-3 text-amber-500" aria-hidden="true" />
                      Curated Playbook
                    </span>
                    <h4 className="mb-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                      Claude Models &amp; Agents Guide
                    </h4>
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Explore Sonnet, Opus, Haiku, and Claude Code agent workflows with starter prompts.
                    </p>
                  </div>
                  <div className="mt-4 flex items-center text-xs font-semibold text-[var(--ink-primary)]">
                    <span>Read playbook</span>
                    <ArrowUpRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Navigation2 Sheet */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs lg:hidden"
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="flex h-full w-[300px] flex-col gap-5 overflow-y-auto border-l border-[var(--border-subtle)] bg-[var(--surface-page)] p-6 text-[var(--ink-primary)] sm:w-[360px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 text-[var(--ink-primary)]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5 fill-current"
                  aria-hidden="true"
                >
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
                <span className="text-base font-bold tracking-tight">KoshAI</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-medium text-[var(--ink-primary)]"
              >
                AI Tools
              </Link>
              <Link
                to="/?type=agent#directory"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 py-2 text-base font-medium text-[var(--ink-primary)]"
              >
                <Bot className="h-4 w-4 text-[var(--ink-primary)]" aria-hidden="true" />
                <span>AI Agents</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setMatcherOpen(true);
                }}
                className="flex cursor-pointer items-center gap-2 py-2 text-left text-base font-medium text-[var(--ink-primary)]"
              >
                <Compass className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                <span>Discover Agents</span>
              </button>
              <Link
                to="/about"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between py-2 text-base font-medium text-[var(--ink-primary)]"
              >
                <span>Methodology</span>
                <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-contrast)]">
                  E-E-A-T
                </span>
              </Link>

              <div>
                <button
                  type="button"
                  onClick={() => setMobileAccordionOpen((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between py-2 text-base font-medium text-[var(--ink-primary)]"
                >
                  <span>Categories</span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 transition-transform',
                      mobileAccordionOpen && 'rotate-180',
                    )}
                  />
                </button>
                {mobileAccordionOpen && (
                  <div className="mt-1 ml-2 flex flex-col gap-2 border-l border-[var(--border-subtle)] pl-4">
                    {TOOL_CATEGORIES.map((category) => (
                      <Link
                        key={category}
                        to={`/category/${categoryToSlug(category)}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className="py-1 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      >
                        {category}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-medium text-[var(--ink-primary)]"
              >
                Dashboard
              </Link>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setProfileModalOpen(true);
                }}
                className="py-2 text-left text-base font-medium text-[var(--ink-primary)]"
              >
                Profile Settings
              </button>
            </div>

            <div className="mt-auto flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  Theme
                </span>
                <ThemeEditBadge
                  theme={theme}
                  resolvedTheme={resolvedTheme}
                  onSelectTheme={setTheme}
                />
              </div>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)]"
              >
                <GithubMark className="h-4 w-4" />
                <span>GitHub Repositories</span>
              </a>
              <CreateNewDisclosure
                triggerLabel="Add New"
                layoutMode="inline"
                onSelect={(item) => {
                  setMobileMenuOpen(false);
                  onOpenSubmitModal(item.id as AddNewEntityKind);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {commandOpen && (
        <Suspense fallback={null}>
          <LazyCommandSearchDialog
            isOpen={commandOpen}
            onClose={() => setCommandOpen(false)}
          />
        </Suspense>
      )}

      {matcherOpen && (
        <Suspense fallback={null}>
          <LazyAgentMatcherModal
            isOpen={matcherOpen}
            onClose={() => setMatcherOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}
