import { type ComponentType, Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';

function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const retryKey = 'ltg_lazy_chunk_retried';
    try {
      const mod = await factory();
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(retryKey);
      }
      return mod;
    } catch (error) {
      if (typeof window !== 'undefined' && !window.sessionStorage.getItem(retryKey)) {
        window.sessionStorage.setItem(retryKey, '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      throw error;
    }
  });
}

const ExamsPage = lazyWithRetry(() =>
  import('./pages/ExamsPage').then((m) => ({ default: m.ExamsPage }))
);
const TestsPage = lazyWithRetry(() =>
  import('./pages/TestsPage').then((m) => ({ default: m.TestsPage }))
);
const MaterialsPage = lazyWithRetry(() =>
  import('./pages/MaterialsPage').then((m) => ({ default: m.MaterialsPage }))
);
const CoursesPage = lazyWithRetry(() =>
  import('./pages/CoursesPage').then((m) => ({ default: m.CoursesPage }))
);
const VideosPage = lazyWithRetry(() =>
  import('./pages/VideosPage').then((m) => ({ default: m.VideosPage }))
);
const FlashcardsPage = lazyWithRetry(() =>
  import('./pages/FlashcardsPage').then((m) => ({ default: m.FlashcardsPage }))
);
const BattlePage = lazyWithRetry(() =>
  import('./pages/BattlePage').then((m) => ({ default: m.BattlePage }))
);
const TypingPage = lazyWithRetry(() =>
  import('./pages/TypingPage').then((m) => ({ default: m.TypingPage }))
);
const AboutPage = lazyWithRetry(() =>
  import('./pages/UpdatesPages').then((m) => ({ default: m.AboutPage }))
);
const CurrentAffairsPage = lazyWithRetry(() =>
  import('./pages/UpdatesPages').then((m) => ({ default: m.CurrentAffairsPage }))
);
const JobsPage = lazyWithRetry(() =>
  import('./pages/UpdatesPages').then((m) => ({ default: m.JobsPage }))
);
const LeaderboardPage = lazyWithRetry(() =>
  import('./pages/UpdatesPages').then((m) => ({ default: m.LeaderboardPage }))
);
const PlannerPage = lazyWithRetry(() =>
  import('./pages/UpdatesPages').then((m) => ({ default: m.PlannerPage }))
);
const NotificationsPage = lazyWithRetry(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const DashboardPage = lazyWithRetry(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const SavedPage = lazyWithRetry(() =>
  import('./pages/SavedPage').then((m) => ({ default: m.SavedPage }))
);
const AccountPage = lazyWithRetry(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const AdminPage = lazyWithRetry(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto flex min-h-[45vh] max-w-[1280px] items-center justify-center px-4 py-12">
      <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-semibold text-[#102544] shadow-xs dark:border-[#24385C] dark:bg-[#122443] dark:text-[#FACC15]">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#102544]/25 border-t-[#102544] dark:border-[#FACC15]/25 dark:border-t-[#FACC15]" />
        <span>Loading page…</span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Layout>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/exams" element={<ExamsPage />} />
                <Route path="/exams/:id" element={<ExamsPage />} />
                <Route path="/tests" element={<TestsPage />} />
                <Route path="/mock-tests" element={<TestsPage />} />
                <Route path="/quizzes" element={<TestsPage />} />
                <Route path="/materials" element={<MaterialsPage />} />
                <Route path="/courses" element={<CoursesPage />} />
                <Route path="/courses/:id" element={<CoursesPage />} />
                <Route path="/videos" element={<VideosPage />} />
                <Route path="/battle" element={<BattlePage />} />
                <Route path="/battle/:roomCode" element={<BattlePage />} />
                <Route path="/flashcards" element={<FlashcardsPage />} />
                <Route path="/typing" element={<TypingPage />} />
                <Route path="/affairs" element={<CurrentAffairsPage />} />
                <Route path="/jobs" element={<JobsPage />} />
                <Route path="/leaderboard" element={<LeaderboardPage />} />
                <Route path="/planner" element={<PlannerPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/saved" element={<SavedPage />} />
                <Route path="/bookmarks" element={<Navigate to="/saved" replace />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/login" element={<AccountPage />} />
                <Route path="/register" element={<AccountPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/admin/dashboard" element={<Navigate to="/admin?section=dash" replace />} />
                <Route path="/admin/dash" element={<Navigate to="/admin?section=dash" replace />} />
                <Route path="/admin/qb" element={<Navigate to="/admin?section=qb" replace />} />
                <Route path="/admin/questions" element={<Navigate to="/admin?section=qb" replace />} />
                <Route path="/admin/tests" element={<Navigate to="/admin?section=tests" replace />} />
                <Route path="/admin/quizzes" element={<Navigate to="/admin?section=tests&type=Daily%20Quiz" replace />} />
                <Route path="/admin/mocks" element={<Navigate to="/admin?section=tests&type=Mock%20Test" replace />} />
                <Route path="/admin/mock-tests" element={<Navigate to="/admin?section=tests&type=Mock%20Test" replace />} />
                <Route path="/admin/analytics" element={<Navigate to="/admin?section=analytics" replace />} />
                <Route path="/admin/materials" element={<Navigate to="/admin?section=materials" replace />} />
                <Route path="/admin/courses" element={<Navigate to="/admin?section=courses" replace />} />
                <Route path="/admin/videos" element={<Navigate to="/admin?section=videos" replace />} />
                <Route path="/admin/flashcards" element={<Navigate to="/admin?section=flashcards" replace />} />
                <Route path="/admin/typing" element={<Navigate to="/admin?section=typing" replace />} />
                <Route path="/admin/affairs" element={<Navigate to="/admin?section=affairs" replace />} />
                <Route path="/admin/jobs" element={<Navigate to="/admin?section=jobs" replace />} />
                <Route path="/admin/banners" element={<Navigate to="/admin?section=banners" replace />} />
                <Route path="/admin/hb" element={<Navigate to="/admin?section=hb" replace />} />
                <Route path="/admin/homepage" element={<Navigate to="/admin?section=hb" replace />} />
                <Route path="/admin/notify" element={<Navigate to="/admin?section=notify" replace />} />
                <Route path="/admin/notifications" element={<Navigate to="/admin?section=notify" replace />} />
                <Route path="/admin/settings" element={<Navigate to="/admin?section=sitesettings" replace />} />
                <Route path="/admin/sitesettings" element={<Navigate to="/admin?section=sitesettings" replace />} />
                <Route path="/admin/setup" element={<Navigate to="/admin?section=setup" replace />} />
                <Route path="/admin/exams" element={<Navigate to="/admin?section=setup&tab=exams" replace />} />
                <Route path="/admin/subjects" element={<Navigate to="/admin?section=setup&tab=subjects" replace />} />
                <Route path="/admin/categories" element={<Navigate to="/admin?section=setup&tab=categories" replace />} />
                <Route path="/admin/students" element={<Navigate to="/admin?section=students" replace />} />
                <Route path="/admin/reports" element={<Navigate to="/admin?section=reports" replace />} />
                <Route path="/admin/logs" element={<Navigate to="/admin?section=logs" replace />} />
                <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
                <Route path="*" element={<HomePage />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
