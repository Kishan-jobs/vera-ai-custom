import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AiConfigPage } from './pages/AiConfigPage.jsx';
import { AiMonitoringPage } from './pages/AiMonitoringPage.jsx';
import { ConversationsPage } from './pages/ConversationsPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MerchantsPage } from './pages/MerchantsPage.jsx';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { TriggersPage } from './pages/TriggersPage.jsx';
import { UsersPage } from './pages/UsersPage.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10000,
    },
  },
});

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
