import { motion } from 'framer-motion';
import {
  Activity,
  Bot,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  Sliders,
  Sparkles,
  Store,
  Sun,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { cn } from '../../lib/utils.js';
import { Badge } from '../ui/badge.jsx';
import { Button } from '../ui/button.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] },
  { to: '/merchants', label: 'Merchants', icon: Store, roles: ['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] },
  { to: '/conversations', label: 'Conversations', icon: MessageSquare, roles: ['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] },
  { to: '/triggers', label: 'Triggers & Tick', icon: Zap, roles: ['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] },
  { to: '/ai-monitoring', label: 'AI Monitoring', icon: Activity, roles: ['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] },
  { to: '/ai-config', label: 'Models & Prompts', icon: Sparkles, roles: ['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] },
  { to: '/users', label: 'Users & RBAC', icon: Users, roles: ['ADMIN', 'MANAGER'] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: ['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] },
];

export function AppShell() {
  const { user, logout, hasRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const visibleNav = NAV_ITEMS.filter((item) => hasRole(...item.roles));
  const activeNav = visibleNav.find((i) => i.to === location.pathname) || visibleNav[0];

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight">VeraAI</span>
              <Badge variant="default" className="px-1.5 py-0 text-[10px]">v2</Badge>
            </div>
            <p className="text-[11px] text-muted-foreground">Merchant Intelligence</p>
          </div>
        </div>

        <nav className="space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all',
                    isActive
                      ? 'bg-primary/15 text-primary shadow-sm'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <a
          href="/api/docs"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-xl border border-border/80 bg-background/60 px-3 py-2 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
        >
          <span className="flex items-center gap-2">
            <Sliders className="h-3.5 w-3.5" />
            OpenAPI Docs
          </span>
          <span className="font-mono text-[10px]">/api/docs</span>
        </a>

        <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">{user?.name}</p>
            <p className="truncate text-[10px] text-muted-foreground">{user?.role}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={logout} title="Sign out" className="h-7 w-7">
            <LogOut className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card/70 backdrop-blur-md lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 border-r border-border bg-card">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-muted-foreground hover:bg-accent"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/75 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-sm font-semibold tracking-tight">{activeNav?.label || 'VeraAI'}</h1>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                Provider-independent 4-context AI communication platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="outline" className="hidden font-mono text-[10px] sm:inline-flex">
              /v1/* Challenge Ready
            </Badge>
            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
