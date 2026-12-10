import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { LoginPage } from './pages/LoginPage.jsx';

const OverviewPage = lazy(() => import('./pages/OverviewPage.jsx').then((m) => ({ default: m.OverviewPage })));
const MerchantsPage = lazy(() => import('./pages/MerchantsPage.jsx').then((m) => ({ default: m.MerchantsPage })));
const ConversationsPage = lazy(() => import('./pages/ConversationsPage.jsx').then((m) => ({ default: m.ConversationsPage })));
const TriggersPage = lazy(() => import('./pages/TriggersPage.jsx').then((m) => ({ default: m.TriggersPage })));
const AiMonitoringPage = lazy(() => import('./pages/AiMonitoringPage.jsx').then((m) => ({ default: m.AiMonitoringPage })));
const AiConfigPage = lazy(() => import('./pages/AiConfigPage.jsx').then((m) => ({ default: m.AiConfigPage })));
const UsersPage = lazy(() => import('./pages/UsersPage.jsx').then((m) => ({ default: m.UsersPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx').then((m) => ({ default: m.SettingsPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10000,
    },
  },
});

function PageLoader() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center text-xs text-muted-foreground">
      Loading view...
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-xs text-muted-foreground">
        Loading VeraAI workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function AppRoutes() {
  const { user } = useAuth();
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<OverviewPage />} />
          <Route path="merchants" element={<MerchantsPage />} />
          <Route path="conversations" element={<ConversationsPage />} />
          <Route path="triggers" element={<TriggersPage />} />
          <Route path="ai-monitoring" element={<AiMonitoringPage />} />
          <Route path="ai-config" element={<AiConfigPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
