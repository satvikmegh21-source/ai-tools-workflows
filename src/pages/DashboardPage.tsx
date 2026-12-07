import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  Globe,
  Layers,
  LayoutDashboard,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import { sanitizeHttpUrl } from '@shared/security';
import { TOOL_CATEGORIES, type Tool } from '@shared/types';
import { fetchSubscriberCount, fetchTools } from '@/api/client';
import { ToolMonogram } from '@/components/ToolMonogram';
import { useTheme, type ThemeMode } from '@/context/ThemeProvider';
import { useWorkspace } from '@/context/WorkspaceContext';
import { cn } from '@/lib/utils';

interface DashboardPageProps {
  onOpenSubmitModal: () => void;
}

type DashboardSection = 'overview' | 'tools' | 'profile' | 'settings';

const CATEGORY_COLORS = [
  '#0F172A',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
];

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function DashboardPage({ onOpenSubmitModal }: DashboardPageProps) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const { profile, settings, updateSettings, setProfileModalOpen } =
    useWorkspace();

  const [section, setSection] = useState<DashboardSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [tools, setTools] = useState<Tool[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [subscriberCount, setSubscriberCount] = useState(0);
  const [activeDonutIdx, setActiveDonutIdx] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      fetchTools({ limit: 200, sort: 'popular', signal: controller.signal }),
      fetchSubscriberCount(controller.signal),
    ])
      .then(([res, subs]) => {
        setTools(res.tools);
        setCategoryCounts(res.categoryCounts);
        setSubscriberCount(subs.total);
      })
      .catch(() => {
        // Keep empty fallback if request fails
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tools;
    return tools.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q),
    );
  }, [tools, searchQuery]);

  const totalUpvotes = useMemo(
    () => tools.reduce((sum, t) => sum + t.upvotes_count, 0),
    [tools],
  );
  const freeOrOpenCount = useMemo(
    () =>
      tools.filter(
        (t) => t.pricing_model === 'Free' || t.pricing_model === 'Open Source',
      ).length,
    [tools],
  );
  const featuredCount = useMemo(
    () => tools.filter((t) => t.is_featured).length,
    [tools],
  );

  const donutData = useMemo(
    () =>
      TOOL_CATEGORIES.map((cat, idx) => ({
        name: cat,
        value: categoryCounts[cat] ?? 0,
        fill:
          resolvedTheme === 'dark' && idx === 0
            ? '#E2E8F0'
            : CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      })),
    [categoryCounts, resolvedTheme],
  );

  const categoryTrendData = useMemo(
    () =>
      TOOL_CATEGORIES.map((cat) => {
        const catTools = tools.filter((t) => t.category === cat);
        const upvotes = catTools.reduce((s, t) => s + t.upvotes_count, 0);
        return {
          name: cat.split(' ')[0],
          tools: catTools.length,
          upvotes,
        };
      }),
    [tools],
  );

  const navItems: Array<{
    id: DashboardSection;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'tools', label: 'Tools & Visit', icon: Globe },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const activeDonutItem =
    activeDonutIdx !== null ? donutData[activeDonutIdx] : null;

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[var(--surface-card)]">
      <div>
        {/* Brand Header */}
        <div
          className={cn(
            'flex h-16 items-center border-b border-[var(--border-subtle)] px-4',
            sidebarCollapsed ? 'justify-center' : 'justify-between',
          )}
        >
          {!sidebarCollapsed && (
            <Link
              to="/"
              className="flex items-center gap-2.5 text-[var(--ink-primary)]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-mono-code text-xs font-bold tracking-widest uppercase">
                  KoshAI
                </span>
                <span className="block text-[10px] text-[var(--ink-muted)]">
                  Library Dashboard
                </span>
              </div>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={
              sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
            }
            className="hidden cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] md:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Dashboard sections" className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileDrawerOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                title={sidebarCollapsed ? item.label : undefined}
                aria-label={item.label}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  sidebarCollapsed && 'justify-center px-0',
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer: Theme, Profile, Visit Website */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] p-3">
        <button
          type="button"
          onClick={toggleTheme}
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          className={cn(
            'flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]',
            sidebarCollapsed && 'justify-center px-0',
          )}
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4 w-4 shrink-0" />
          ) : (
            <Moon className="h-4 w-4 shrink-0" />
          )}
          {!sidebarCollapsed && (
            <span>
              Theme: {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setProfileModalOpen(true)}
          title={
            profile.fullName
              ? `Edit profile (${profile.fullName})`
              : 'Set up your profile'
          }
          aria-label={
            profile.fullName
              ? `Edit profile (${profile.fullName})`
              : 'Set up your profile'
          }
          className={cn(
            'flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] p-2 text-left transition-colors hover:border-[var(--border-strong)]',
            sidebarCollapsed && 'justify-center',
          )}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-primary)] text-xs font-semibold text-[var(--accent-contrast)]">
            {sanitizeHttpUrl(profile.avatarUrl) ? (
              <img
                src={sanitizeHttpUrl(profile.avatarUrl) ?? undefined}
                alt={`${profile.fullName || 'User'} profile avatar`}
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(profile.fullName)
            )}
          </span>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                {profile.fullName || 'Guest User'}
              </p>
              <p className="truncate text-[11px] text-[var(--ink-muted)]">
                {profile.fullName ? 'Edit profile' : 'Set up profile'}
              </p>
            </div>
          )}
        </button>

        <Link
          to="/"
          title="Back to Website"
          aria-label="Back to Website"
          className={cn(
            'flex w-full items-center gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:opacity-85',
            sidebarCollapsed && 'justify-center px-0',
          )}
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          {!sidebarCollapsed && <span>Back to Website</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--surface-page)] text-[var(--ink-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-[var(--border-subtle)] transition-[width] duration-200 md:block',
          sidebarCollapsed ? 'w-18' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />
          <div className="relative z-10 h-full w-64 border-r border-[var(--border-subtle)] bg-[var(--surface-card)]">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-3 rounded-lg p-1 text-[var(--ink-muted)]"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarBody}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-page)]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open dashboard sidebar"
              className="rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--ink-primary)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-mono-code text-xs font-semibold tracking-widest text-[var(--ink-primary)] uppercase">
              {'//'} {navItems.find((i) => i.id === section)?.label}
            </span>
          </div>

          <div className="relative hidden max-w-xs flex-1 sm:block">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (section === 'profile' || section === 'settings') {
                  setSection('tools');
                }
              }}
              placeholder="Filter library tools..."
              aria-label="Filter library tools"
              className="h-9 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] pl-9 pr-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle website theme"
              className="tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
              <span className="hidden lg:inline">
                {resolvedTheme === 'dark' ? 'Light' : 'Dark'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <User className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
              <span className="hidden md:inline">Profile</span>
            </button>

            <Link
              to="/"
              className="tactile-press inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Visit Website</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-8">
          {/* Greeting Bar */}
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono-code text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                {profile.fullName
                  ? `Welcome back, ${profile.fullName}`
                  : 'Welcome to KoshAI'}
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
                {section === 'overview' && 'AI Library Workspace'}
                {section === 'tools' && 'Directory & Website Visit Launcher'}
                {section === 'profile' && 'Profile & Identity Settings'}
                {section === 'settings' && 'Theme & Website Settings'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenSubmitModal}
                className="tactile-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Submit Tool</span>
              </button>
            </div>
          </div>

          {section === 'overview' && (
            <>
              {/* Top Metrics */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: 'Total Indexed Tools',
                    value: tools.length,
                    note: 'Across 7 AI tracks',
                  },
                  {
                    label: 'Community Upvotes',
                    value: totalUpvotes,
                    note: 'Recorded from user votes',
                  },
                  {
                    label: 'Digest Subscribers',
                    value: subscriberCount,
                    note: 'Recorded from real signups',
                  },
                  {
                    label: 'Featured Playbooks',
                    value: featuredCount,
                    note: `${freeOrOpenCount} free / open source`,
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
                  >
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">
                      {metric.label}
                    </p>
                    <p className="mt-2 font-mono-code text-3xl font-bold text-[var(--ink-primary)] tabular-nums">
                      {loading ? '—' : metric.value.toLocaleString('en-US')}
                    </p>
                    <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                      {metric.note}
                    </p>
                  </div>
                ))}
              </section>

              {/* Quick Actions */}
              <section>
                <h2 className="mb-3 font-mono-code text-xs font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
                  {'//'} Quick Actions
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => setSection('tools')}
                    className="group flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 text-left transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-elevated)] text-[var(--ink-primary)]">
                        <Globe className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-medium">Visit Tool Sites</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(true)}
                    className="group flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 text-left transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-elevated)] text-[var(--ink-primary)]">
                        <User className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-medium">Edit Profile</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('settings')}
                    className="group flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 text-left transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-elevated)] text-[var(--ink-primary)]">
                        <Settings className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-medium">Theme &amp; Settings</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5" />
                  </button>

                  <Link
                    to="/"
                    className="group flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 text-left transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-elevated)] text-[var(--ink-primary)]">
                        <BookOpen className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-medium">Public Directory</span>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)]" />
                  </Link>
                </div>
              </section>

              {/* Charts Row (Recharts from library-dashboard) */}
              <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                        Category Adoption &amp; Upvotes
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Cumulative upvotes per AI tool category
                      </p>
                    </div>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={categoryTrendData}
                        margin={{ top: 8, right: 12, left: 12, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient
                            id="upvoteFill"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor={
                                resolvedTheme === 'dark' ? '#FAFAFA' : '#0F172A'
                              }
                              stopOpacity={0.22}
                            />
                            <stop
                              offset="100%"
                              stopColor={
                                resolvedTheme === 'dark' ? '#FAFAFA' : '#0F172A'
                              }
                              stopOpacity={0.01}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke={
                            resolvedTheme === 'dark'
                              ? 'rgba(255,255,255,0.08)'
                              : '#E4E4E7'
                          }
                        />
                        <XAxis
                          dataKey="name"
                          interval={0}
                          padding={{ left: 20, right: 20 }}
                          tickLine={false}
                          axisLine={false}
                          tick={{
                            fontSize: 11,
                            fill:
                              resolvedTheme === 'dark' ? '#A1A1AA' : '#64748B',
                          }}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid var(--border-subtle)',
                            backgroundColor: 'var(--surface-card)',
                            color: 'var(--ink-primary)',
                            fontSize: 12,
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="upvotes"
                          stroke={
                            resolvedTheme === 'dark' ? '#FAFAFA' : '#0F172A'
                          }
                          strokeWidth={2}
                          fill="url(#upvoteFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                      Collection Overview
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Hover segments to inspect category counts
                    </p>
                  </div>

                  <div className="relative mx-auto my-4 h-44 w-44">
                    <PieChart width={176} height={176}>
                      <Pie
                        data={donutData}
                        cx={88}
                        cy={88}
                        innerRadius={56}
                        outerRadius={80}
                        paddingAngle={2.5}
                        dataKey="value"
                        stroke="none"
                        onMouseEnter={(_, idx) => setActiveDonutIdx(idx)}
                        onMouseLeave={() => setActiveDonutIdx(null)}
                      >
                        {donutData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={entry.fill}
                            opacity={
                              activeDonutIdx === null || activeDonutIdx === idx
                                ? 1
                                : 0.35
                            }
                          />
                        ))}
                      </Pie>
                    </PieChart>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="font-mono-code text-2xl font-bold text-[var(--ink-primary)]">
                        {activeDonutItem ? activeDonutItem.value : tools.length}
                      </span>
                      <span className="max-w-[90px] truncate text-[10px] font-medium text-[var(--ink-muted)]">
                        {activeDonutItem ? activeDonutItem.name : 'Total Tools'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {donutData.slice(0, 4).map((seg) => (
                      <div
                        key={seg.name}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="flex items-center gap-2 text-[var(--ink-secondary)]">
                          <span
                            className="h-2.5 w-2.5 rounded-xs"
                            style={{ backgroundColor: seg.fill }}
                          />
                          {seg.name}
                        </span>
                        <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
                          {seg.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}

          {(section === 'overview' || section === 'tools') && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-4">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                    Website Visit Launcher &amp; Indexed Tools
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Launch official platforms directly or open their workflow playbook
                  </p>
                </div>
                {section === 'overview' && (
                  <button
                    type="button"
                    onClick={() => setSection('tools')}
                    className="cursor-pointer text-xs font-medium text-[var(--ink-primary)] hover:underline"
                  >
                    View all ({tools.length}) →
                  </button>
                )}
              </div>

              <div className="divide-y divide-[var(--border-subtle)]">
                {(section === 'overview'
                  ? filteredTools.slice(0, 6)
                  : filteredTools
                ).map((tool) => (
                  <div
                    key={tool.id}
                    className="flex flex-col justify-between gap-4 px-6 py-4 transition-colors hover:bg-[var(--surface-subtle)]/60 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <ToolMonogram
                        name={tool.name}
                        slug={tool.slug}
                        logoUrl={tool.logo_url}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                            {tool.name}
                          </span>
                          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-page)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                            {tool.category}
                          </span>
                          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-muted)]">
                            {tool.pricing_model}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">
                          {tool.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <a
                        href={sanitizeHttpUrl(tool.official_url) ?? '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tactile-press inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                      >
                        <Globe className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                        <span>Visit Website</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                      </a>
                      <Link
                        to={`/guide/${tool.slug}`}
                        className="tactile-press inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
                      >
                        <span>Guide</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {section === 'profile' && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-8">
              <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
                <div className="flex items-center gap-5">
                  {sanitizeHttpUrl(profile.avatarUrl) ? (
                    <img
                      src={sanitizeHttpUrl(profile.avatarUrl) ?? undefined}
                      alt={`${profile.fullName} profile avatar`}
                      width={80}
                      height={80}
                      loading="lazy"
                      decoding="async"
                      className="h-20 w-20 rounded-full object-cover ring-2 ring-[var(--border-subtle)]"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--accent-primary)] text-2xl font-semibold text-[var(--accent-contrast)]">
                      {getInitials(profile.fullName)}
                    </div>
                  )}
                  <div>
                    <h2 className="text-xl font-semibold text-[var(--ink-primary)]">
                      {profile.fullName || 'Guest Profile'}
                    </h2>
                    <p className="text-sm text-[var(--ink-secondary)]">
                      {profile.title || 'No role added yet'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      {profile.email
                        ? `${profile.email} • ${profile.workingHours ? `${profile.workingHours} (${profile.timezone})` : profile.timezone}`
                        : 'Click Edit Profile to enter your details.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="tactile-press inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Profile</span>
                </button>
              </div>
            </section>
          )}

          {section === 'settings' && (
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Theme Settings Card */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                  Website Theme
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Choose the appearance applied across the entire KoshAI site and dashboard.
                </p>

                <div className="mt-5 grid grid-cols-3 gap-3">
                  {(
                    [
                      { id: 'light', label: 'Light', icon: Sun },
                      { id: 'dark', label: 'Dark', icon: Moon },
                      { id: 'system', label: 'System', icon: Monitor },
                    ] as Array<{
                      id: ThemeMode;
                      label: string;
                      icon: typeof Sun;
                    }>
                  ).map((option) => {
                    const Icon = option.icon;
                    const active = theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setTheme(option.id)}
                        aria-pressed={active}
                        className={cn(
                          'flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-4 text-xs font-semibold transition-colors',
                          active
                            ? 'border-[var(--ink-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Website Preferences Card */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 space-y-5">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                    Directory &amp; Display Settings
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Saved locally in your browser for future visits.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                  <div>
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      Show Featured Spotlight
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Display interactive spotlight cards above the directory
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showSpotlight}
                    onClick={() =>
                      updateSettings({ showSpotlight: !settings.showSpotlight })
                    }
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors',
                      settings.showSpotlight
                        ? 'bg-[var(--accent-primary)]'
                        : 'bg-[var(--border-strong)]',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-block h-4 w-4 transform rounded-full bg-[var(--accent-contrast)] transition-transform',
                        settings.showSpotlight
                          ? 'translate-x-6'
                          : 'translate-x-1',
                      )}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                  <div>
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      Compact Tool Cards
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Tighter vertical padding in the 3-column directory grid
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.compactCards}
                    onClick={() =>
                      updateSettings({ compactCards: !settings.compactCards })
                    }
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors',
                      settings.compactCards
                        ? 'bg-[var(--accent-primary)]'
                        : 'bg-[var(--border-strong)]',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-block h-4 w-4 transform rounded-full bg-[var(--accent-contrast)] transition-transform',
                        settings.compactCards
                          ? 'translate-x-6'
                          : 'translate-x-1',
                      )}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                  <div>
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      Default Sort Order
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Initial ordering on the home directory
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-1">
                    {(['popular', 'newest'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateSettings({ defaultSort: opt })}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-medium capitalize',
                          settings.defaultSort === opt
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                            : 'text-[var(--ink-secondary)]',
                        )}
                      >
                        {settings.defaultSort === opt && (
                          <Check className="h-3 w-3" />
                        )}
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
