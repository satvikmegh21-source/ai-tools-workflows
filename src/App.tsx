import { lazy, Suspense, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Analytics } from '@vercel/analytics/react';
import type { InitialRouteData } from '@shared/seo';
import type { AdminAuthState, ToolWithGuide } from '@shared/types';
import { fetchAdminSession, logoutAdmin } from '@/api/client';
import { ThemeProvider } from '@/context/ThemeProvider';
import { CompareProvider } from '@/context/CompareContext';
import { WorkspaceProvider, useWorkspace } from '@/context/WorkspaceContext';
import { ComparisonTray } from '@/components/ComparisonTray';
import type { AddNewEntityKind } from '@/components/watermelon/create-new-disclosure';
import { AboutPage } from '@/pages/AboutPage';
import { AlternativesPage } from '@/pages/AlternativesPage';
import { BestCollectionPage } from '@/pages/BestCollectionPage';
import { CategoryPage } from '@/pages/CategoryPage';
import { ComparePage } from '@/pages/ComparePage';
import { DirectoryPage } from '@/pages/DirectoryPage';
import { GuideDetailPage } from '@/pages/GuideDetailPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

// Lazy-load heavy workspace/admin routes and interactive modals so initial LCP bundle stays lean.
const LazyDashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const LazyAdminPage = lazy(() =>
  import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const LazySubmitToolModal = lazy(() =>
  import('@/components/SubmitToolModal').then((m) => ({
    default: m.SubmitToolModal,
  })),
);
const LazyEditProfileModal = lazy(() =>
  import('@/components/watermelon/EditProfileModal').then((m) => ({
    default: m.EditProfileModal,
  })),
);

const UPVOTE_STORAGE_KEY = 'koshai_upvoted_slugs';

export function AppShell({ initialData }: { initialData?: InitialRouteData }) {
  const navigate = useNavigate();
  const { profile, updateProfile, profileModalOpen, setProfileModalOpen } =
    useWorkspace();
  const [auth, setAuth] = useState<AdminAuthState>({
    isAdmin: false,
    email: null,
    username: null,
  });
  const [authLoaded, setAuthLoaded] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitPreset, setSubmitPreset] = useState<AddNewEntityKind | null>(null);
  const [submissionNotice, setSubmissionNotice] = useState<string | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  // Deterministic initial Set for SSR/client hydration parity; synced from localStorage on mount.
  const [upvotedSlugs, setUpvotedSlugs] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(UPVOTE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setUpvotedSlugs(new Set<string>(parsed));
        }
      }
    } catch {
      // Ignore storage errors
    }

    fetchAdminSession()
      .then((session) => setAuth(session))
      .catch(() => setAuth({ isAdmin: false, email: null, username: null }))
      .finally(() => setAuthLoaded(true));
  }, []);

  const handleRecordUpvote = (slug: string) => {
    setUpvotedSlugs((prev) => {
      const next = new Set(prev);
      next.add(slug);
      try {
        localStorage.setItem(UPVOTE_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleOpenSubmitModal = (preset?: AddNewEntityKind) => {
    setSubmitPreset(preset ?? null);
    setSubmitModalOpen(true);
  };

  const handleLogout = async () => {
    const next = await logoutAdmin();
    setAuth(next);
    setSubmitModalOpen(false);
  };

  const handleToolCreated = (created: ToolWithGuide) => {
    setSubmitModalOpen(false);
    setRefreshSignal((n) => n + 1);
    if (created.status === 'pending') {
      setSubmissionNotice(
        `"${created.name}" submitted for editorial review. It will appear once approved.`,
      );
      window.setTimeout(() => setSubmissionNotice(null), 6000);
      return;
    }
    if (auth.isAdmin) {
      return;
    }
    navigate(`/guide/${created.slug}`);
  };

  return (
    <CompareProvider>
      {submissionNotice && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 max-w-sm rounded-xl border border-emerald-500/30 bg-[var(--surface-card)] px-4 py-3 text-xs font-medium text-[var(--ink-primary)] shadow-lg"
        >
          {submissionNotice}
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            <DirectoryPage
              onOpenSubmitModal={handleOpenSubmitModal}
              upvotedSlugs={upvotedSlugs}
              onRecordUpvote={handleRecordUpvote}
              refreshSignal={refreshSignal}
              initialData={initialData}
            />
          }
        />
        <Route
          path="/category/:slug"
          element={
            <CategoryPage
              onOpenSubmitModal={handleOpenSubmitModal}
              upvotedSlugs={upvotedSlugs}
              onRecordUpvote={handleRecordUpvote}
              initialData={initialData}
            />
          }
        />
        <Route
          path="/guide/:slug"
          element={
            <GuideDetailPage
              onOpenSubmitModal={handleOpenSubmitModal}
              upvotedSlugs={upvotedSlugs}
              onRecordUpvote={handleRecordUpvote}
              initialData={initialData}
            />
          }
        />
        <Route
          path="/tool/:slug"
          element={
            <GuideDetailPage
              onOpenSubmitModal={handleOpenSubmitModal}
              upvotedSlugs={upvotedSlugs}
              onRecordUpvote={handleRecordUpvote}
              initialData={initialData}
            />
          }
        />
        <Route
          path="/alternatives/:slug"
          element={
            <AlternativesPage
              onOpenSubmitModal={handleOpenSubmitModal}
              upvotedSlugs={upvotedSlugs}
              onRecordUpvote={handleRecordUpvote}
              initialData={initialData}
            />
          }
        />
        <Route
          path="/best/:collectionSlug"
          element={
            <BestCollectionPage
              onOpenSubmitModal={handleOpenSubmitModal}
              upvotedSlugs={upvotedSlugs}
              onRecordUpvote={handleRecordUpvote}
              initialData={initialData}
            />
          }
        />
        <Route
          path="/compare"
          element={
            <ComparePage
              onOpenSubmitModal={handleOpenSubmitModal}
              initialData={initialData}
            />
          }
        />
        <Route
          path="/about"
          element={
            <AboutPage
              onOpenSubmitModal={handleOpenSubmitModal}
              initialData={initialData}
            />
          }
        />
        <Route
          path="/dashboard"
          element={
            <Suspense
              fallback={
                <div className="min-h-screen bg-[var(--surface-page)] p-8 text-sm text-[var(--ink-muted)]">
                  Loading workspace...
                </div>
              }
            >
              <LazyDashboardPage onOpenSubmitModal={handleOpenSubmitModal} />
            </Suspense>
          }
        />
        <Route
          path="/admin"
          element={
            <Suspense
              fallback={
                <div className="min-h-screen bg-[var(--surface-page)] p-8 text-sm text-[var(--ink-muted)]">
                  Loading admin console...
                </div>
              }
            >
              <LazyAdminPage
                auth={auth}
                authLoaded={authLoaded}
                onAuthChange={setAuth}
                onLogout={handleLogout}
                onOpenSubmitModal={handleOpenSubmitModal}
                refreshSignal={refreshSignal}
              />
            </Suspense>
          }
        />
        <Route
          path="/admin/login"
          element={
            <Suspense
              fallback={
                <div className="min-h-screen bg-[var(--surface-page)] p-8 text-sm text-[var(--ink-muted)]">
                  Loading admin login...
                </div>
              }
            >
              <LazyAdminPage
                auth={auth}
                authLoaded={authLoaded}
                onAuthChange={setAuth}
                onLogout={handleLogout}
                onOpenSubmitModal={handleOpenSubmitModal}
                refreshSignal={refreshSignal}
              />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <NotFoundPage
              onOpenSubmitModal={handleOpenSubmitModal}
              initialData={initialData}
            />
          }
        />
      </Routes>

      {submitModalOpen && (
        <Suspense fallback={null}>
          <LazySubmitToolModal
            isOpen={submitModalOpen}
            isAdmin={auth.isAdmin}
            initialPreset={submitPreset}
            onClose={() => {
              setSubmitModalOpen(false);
              setSubmitPreset(null);
            }}
            onSuccess={handleToolCreated}
          />
        </Suspense>
      )}

      {profileModalOpen && (
        <Suspense fallback={null}>
          <LazyEditProfileModal
            isOpen={profileModalOpen}
            onClose={() => setProfileModalOpen(false)}
            initialData={profile}
            onSave={updateProfile}
          />
        </Suspense>
      )}

      <ComparisonTray />
    </CompareProvider>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <WorkspaceProvider>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </WorkspaceProvider>
    </ThemeProvider>
  );
}

export default function App({ initialData }: { initialData?: InitialRouteData }) {
  return (
    <AppProviders>
      <BrowserRouter>
        <AppShell initialData={initialData} />
      </BrowserRouter>
      <Analytics />
    </AppProviders>
  );
}
