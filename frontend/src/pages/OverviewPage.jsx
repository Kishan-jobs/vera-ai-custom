import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bot,
  Info,
  MessageSquare,
  Play,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatCard } from '../components/common/StatCard.jsx';
import { Badge } from '../components/ui/badge.jsx';
import { Button } from '../components/ui/button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest } from '../lib/api.js';

export function OverviewPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => apiRequest('/api/v1/analytics/overview'),
  });

  const tickMutation = useMutation({
    mutationFn: () => apiRequest('/api/v1/triggers/tick', { method: 'POST', body: {} }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
      queryClient.invalidateQueries({ queryKey: ['triggers'] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      toast({
        title: 'Tick Engine Executed',
        description: `Dispatched ${res.actions?.length || 0} proactive action(s).`,
      });
    },
    onError: (err) => {
      toast({ title: 'Tick failed', description: err.message, variant: 'destructive' });
    },
  });

  const kpis = data?.kpis || {};
  const daily = data?.charts?.dailyActivity || [];
  const intents = data?.charts?.intentDistribution || [];
  const triggers = data?.charts?.triggerDistribution || [];

  return (
    <div className="space-y-6">
      {/* Demo Data Transparency Banner */}
      {data?.hasDemoData && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Info className="h-4 w-4 shrink-0 text-amber-500" />
            <span>
              <strong>Seeded Demo Data Active:</strong> You are viewing{' '}
              <strong>{kpis.demoMerchants}</strong> seeded demo merchant(s) alongside{' '}
              <strong>{kpis.liveMerchants}</strong> live record(s). Manage or clear demo records anytime.
            </span>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/settings">Manage Demo Data</Link>
          </Button>
        </div>
      )}

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Platform Overview</h2>
          <p className="text-xs text-muted-foreground">
            Real-time metrics across PostgreSQL contexts, conversations, and AI composition runs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/ai-config">
              <Sparkles className="h-3.5 w-3.5" />
              Compose Playground
            </Link>
          </Button>
          {hasRole('ADMIN', 'MANAGER', 'OPERATOR') && (
            <Button
              size="sm"
              onClick={() => tickMutation.mutate()}
              disabled={tickMutation.isPending}
            >
              <Play className="h-3.5 w-3.5" />
              {tickMutation.isPending ? 'Running Tick...' : `Run Tick (${kpis.pendingTriggers ?? 0} pending)`}
            </Button>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Merchants Loaded"
          value={isLoading ? '—' : kpis.merchants ?? 0}
          subtitle={`${kpis.liveMerchants ?? 0} live · ${kpis.demoMerchants ?? 0} demo`}
          icon={Store}
          badge={<Badge variant="outline">{kpis.categories ?? 0} categories</Badge>}
        />
        <StatCard
          title="Conversations"
          value={isLoading ? '—' : kpis.conversations ?? 0}
          subtitle={`${kpis.activeConversations ?? 0} active · ${kpis.messages ?? 0} messages`}
          icon={MessageSquare}
          badge={<Badge variant="default">Multi-turn</Badge>}
        />
        <StatCard
          title="AI Composition Mode"
          value={isLoading ? '—' : `${kpis.llmSuccessRate ?? 0}% LLM`}
          subtitle={`${kpis.fallbackRate ?? 0}% deterministic fallback`}
          icon={Bot}
          badge={<Badge variant="info">{kpis.aiExecutions ?? 0} runs</Badge>}
        />
        <StatCard
          title="Avg AI Latency"
          value={isLoading ? '—' : `${kpis.avgLatencyMs ?? 0} ms`}
          subtitle={`${kpis.pendingTriggers ?? 0} pending / ${kpis.triggers ?? 0} total triggers`}
          icon={Activity}
          badge={<Badge variant="secondary">Temp 0</Badge>}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>7-Day AI & Messaging Activity</CardTitle>
            <CardDescription>
              Daily message volume alongside LLM vs deterministic fallback executions
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily}>
                <defs>
                  <linearGradient id="gradMsg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradLlm" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="messages" name="Messages" stroke="#10b981" fill="url(#gradMsg)" />
                <Area type="monotone" dataKey="llm" name="LLM Runs" stroke="#38bdf8" fill="url(#gradLlm)" />
                <Area type="monotone" dataKey="fallback" name="Fallback Runs" stroke="#f59e0b" fillOpacity={0.1} fill="#f59e0b" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Detected Intents</CardTitle>
            <CardDescription>Classification across incoming replies</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {intents.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No incoming replies classified yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={intents} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="intent" type="category" width={85} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#10b981" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Trigger Kind Distribution */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Trigger Kinds in Queue</CardTitle>
            <CardDescription>Distribution across ingested and demo triggers</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/triggers">
              <Zap className="h-3.5 w-3.5" />
              Open Trigger Queue
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="h-56">
          {triggers.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No triggers in database
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={triggers}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="kind" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
