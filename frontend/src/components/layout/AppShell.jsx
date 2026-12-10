import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Activity,
  Bot,
  Command,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Store,
  Sun,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { apiRequest } from '../../lib/api.js';
import { cn } from '../../lib/utils.js';
import { GITHUB_REPO_URL, GitHubIcon } from '../common/GitHubIcon.jsx';
import { Badge } from '../ui/badge.jsx';
import { Button } from '../ui/button.jsx';
import { Dialog, DialogContent } from '../ui/dialog.jsx';
import { Input } from '../ui/input.jsx';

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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  const { data: healthData } = useQuery({
    queryKey: ['system-healthz'],
    queryFn: () => apiRequest('/v1/healthz'),
    refetchInterval: 30000,
  });

  const { data: aiCfgData } = useQuery({
    queryKey: ['ai-config'],
    queryFn: () => apiRequest('/api/v1/ai-monitoring/config'),
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleNav = NAV_ITEMS.filter((item) => hasRole(...item.roles));
  const activeNav = visibleNav.find((i) => i.to === location.pathname) || visibleNav[0];

  const commandActions = [
    ...visibleNav.map((item) => ({
      id: `nav-${item.to}`,
      label: `Go to ${item.label}`,
      hint: item.to,
      icon: item.icon,
      run: () => navigate(item.to),
    })),
    {
      id: 'toggle-theme',
      label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
      hint: 'Appearance',
      icon: theme === 'dark' ? Sun : Moon,
      run: () => toggleTheme(),
    },
    {
      id: 'open-docs',
      label: 'Open Swagger OpenAPI Docs',
      hint: '/api/docs',
      icon: Sliders,
      run: () => window.open('/api/docs', '_blank', 'noopener,noreferrer'),
    },
    {
      id: 'open-github',
      label: 'Open GitHub Repository',
      hint: 'GitHub',
      icon: GitHubIcon,
      run: () => window.open(GITHUB_REPO_URL, '_blank', 'noopener,noreferrer'),
    },
  ].filter((a) => a.label.toLowerCase().includes(cmdQuery.toLowerCase()));

  const aiCfg = aiCfgData?.config;
  const dbOk = healthData?.status === 'ok';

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

      <div className="space-y-2 border-t border-border pt-4">
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-xl border border-border/80 bg-background/60 px-3 py-2 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
        >
          <span className="flex items-center gap-2">
            <GitHubIcon className="h-3.5 w-3.5" />
            GitHub Source
          </span>
          <span className="font-mono text-[10px]">Repo ↗</span>
        </a>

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
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card/70 backdrop-blur-md lg:block">
        <SidebarContent />
      </aside>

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

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-card/75 px-4 backdrop-blur-md lg:px-6">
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPaletteOpen(true)}
              className="hidden h-8 gap-2 text-xs text-muted-foreground md:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick jump</span>
              <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                <Command className="inline h-2.5 w-2.5" />K
              </kbd>
            </Button>

            <button
              type="button"
              onClick={() => navigate('/ai-config')}
              className="hidden items-center gap-1.5 rounded-full border border-border bg-background/70 px-2.5 py-1 text-[11px] hover:border-primary/40 sm:inline-flex"
              title="View AI & Database status"
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  dbOk ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500',
                )}
              />
              <span className="font-medium">{dbOk ? 'Neon DB' : 'Connecting'}</span>
              {aiCfg && (
                <span className="font-mono text-[10px] text-muted-foreground">
                  · {aiCfg.hasApiKey ? `${aiCfg.provider}/${aiCfg.model}` : 'Fallback'}
                </span>
              )}
            </button>

            <Button variant="outline" size="icon" asChild>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View source on GitHub"
                title="View source on GitHub"
              >
                <GitHubIcon className="h-4 w-4" />
              </a>
            </Button>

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

      {/* Quick Command Palette */}
      <Dialog open={paletteOpen} onOpenChange={setPaletteOpen}>
        <DialogContent title="Command Palette" description="Jump to any module or trigger a workspace action.">
          <div className="space-y-3">
            <Input
              autoFocus
              placeholder="Type a command or page name..."
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
            />
            <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
              {commandActions.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">No matching commands.</p>
              ) : (
                commandActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        act.run();
                        setPaletteOpen(false);
                        setCmdQuery('');
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs hover:bg-accent"
                    >
                      <span className="flex items-center gap-2.5 font-medium">
                        <Icon className="h-3.5 w-3.5 text-primary" />
                        {act.label}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">{act.hint}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
