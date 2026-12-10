import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  Bot,
  Info,
  MessageSquare,
  Play,
  Sparkles,
  Store,
  Terminal,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { Dialog, DialogContent } from '../components/ui/dialog.jsx';
import { Select } from '../components/ui/input.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest } from '../lib/api.js';
import { cn, formatRelativeTime } from '../lib/utils.js';

export function OverviewPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [days, setDays] = useState(7);
  const [source, setSource] = useState('all');
  const [visibleSeries, setVisibleSeries] = useState({
    messages: true,
    llm: true,
    fallback: true,
  });
  const [probeOpen, setProbeOpen] = useState(false);
  const [probeResult, setProbeResult] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['analytics-overview', days, source],
    queryFn: () => apiRequest(`/api/v1/analytics/overview?days=${days}&source=${source}`),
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

  const runProbe = async (endpoint) => {
    try {
      const res = await apiRequest(endpoint);
      setProbeResult({ endpoint, data: res });
      setProbeOpen(true);
    } catch (err) {
      toast({ title: 'Probe failed', description: err.message, variant: 'destructive' });
    }
  };

  const toggleSeries = (key) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const kpis = data?.kpis || {};
  const daily = data?.charts?.dailyActivity || [];
  const intents = data?.charts?.intentDistribution || [];
  const triggers = data?.charts?.triggerDistribution || [];
  const recentActivity = data?.recentActivity || [];

  return (
    <div className="space-y-6">
      {data?.hasDemoData && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Info className="h-4 w-4 shrink-0 text-amber-500" />
            <span>
              <strong>Seeded Demo Data Active:</strong> Showing{' '}
              <strong>{kpis.demoMerchants ?? 0}</strong> seeded demo merchant(s) and{' '}
              <strong>{kpis.liveMerchants ?? 0}</strong> live record(s). Use the source filter or manage demo records in Settings.
            </span>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/settings">Manage Demo Data</Link>
          </Button>
        </div>
      )}

      {/* Interactive Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Platform Overview</h2>
          <p className="text-xs text-muted-foreground">
            Interactive telemetry across PostgreSQL contexts, conversations, and AI runs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition',
                  days === d ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {d}D
              </button>
            ))}
          </div>

          <Select
            className="h-8 w-36 text-xs"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            aria-label="Filter data source"
          >
            <option value="all">All Sources</option>
            <option value="live">Live Only</option>
            <option value="demo">Seeded Demo</option>
          </Select>

          <Button variant="outline" size="sm" onClick={() => runProbe('/v1/healthz')}>
            <Terminal className="h-3.5 w-3.5" />
            Probe /v1/healthz
          </Button>

          <Button asChild variant="outline" size="sm">
            <Link to="/ai-config">
              <Sparkles className="h-3.5 w-3.5" />
              Playground
            </Link>
          </Button>

          {hasRole('ADMIN', 'MANAGER', 'OPERATOR') && (
            <Button size="sm" onClick={() => tickMutation.mutate()} disabled={tickMutation.isPending}>
              <Play className="h-3.5 w-3.5" />
              {tickMutation.isPending ? 'Running...' : `Run Tick (${kpis.pendingTriggers ?? 0})`}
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
          subtitle={`${kpis.pendingTriggers ?? 0} pending / ${kpis.triggers ?? 0} triggers`}
          icon={Activity}
          badge={<Badge variant="secondary">Temp 0</Badge>}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{days}-Day AI & Messaging Activity</CardTitle>
              <CardDescription>Toggle series below to isolate messages, LLM calls, or fallbacks</CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'messages', label: 'Messages', color: 'bg-emerald-500' },
                { key: 'llm', label: 'LLM Runs', color: 'bg-sky-400' },
                { key: 'fallback', label: 'Fallbacks', color: 'bg-amber-500' },
              ].map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleSeries(s.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                    visibleSeries[s.key]
                      ? 'border-border bg-secondary text-foreground'
                      : 'border-border/40 bg-transparent text-muted-foreground opacity-50',
                  )}
                >
                  <span className={cn('h-2 w-2 rounded-full', s.color)} />
                  {s.label}
                </button>
              ))}
            </div>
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
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                {visibleSeries.messages && (
                  <Area type="monotone" dataKey="messages" name="Messages" stroke="#10b981" fill="url(#gradMsg)" />
                )}
                {visibleSeries.llm && (
                  <Area type="monotone" dataKey="llm" name="LLM Runs" stroke="#38bdf8" fill="url(#gradLlm)" />
                )}
                {visibleSeries.fallback && (
                  <Area type="monotone" dataKey="fallback" name="Fallback Runs" stroke="#f59e0b" fillOpacity={0.12} fill="#f59e0b" />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Detected Intents</CardTitle>
              <CardDescription>Click Conversations to simulate replies</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/conversations')}>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="h-72">
            {intents.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No incoming replies classified in this range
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
                  <Bar
                    dataKey="count"
                    fill="#10b981"
                    radius={[0, 6, 6, 0]}
                    className="cursor-pointer"
                    onClick={() => navigate('/conversations')}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Trigger Queue + Live Activity Stream */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Trigger Kinds in Queue</CardTitle>
              <CardDescription>Click any bar to inspect the trigger queue</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/triggers">
                <Zap className="h-3.5 w-3.5" />
                Queue
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="h-56">
            {triggers.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No triggers match the selected source
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={triggers}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="kind" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="count"
                    fill="#6366f1"
                    radius={[6, 6, 0, 0]}
                    className="cursor-pointer"
                    onClick={() => navigate('/triggers')}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent AI Execution Feed</CardTitle>
              <CardDescription>Latest composition & reply runs logged in PostgreSQL</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/ai-monitoring">View All</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentActivity.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">No AI activity yet.</p>
            ) : (
              recentActivity.map((item) => (
                <div
                  key={item.id}
                  onClick={() => navigate('/ai-monitoring')}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-border/70 px-3 py-2 text-xs transition hover:bg-accent/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{item.operation}</span>
                      {item.triggerKind && <Badge variant="outline">{item.triggerKind}</Badge>}
                      {item.isDemo && <Badge variant="warning">Demo</Badge>}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                      {item.provider}/{item.model} · {item.merchantExternalId || '—'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge
                      variant={
                        item.status === 'SUCCESS'
                          ? 'default'
                          : item.status === 'REPAIRED'
                            ? 'info'
                            : item.status === 'FALLBACK'
                              ? 'warning'
                              : 'destructive'
                      }
                    >
                      {item.status}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Challenge Probe Dialog */}
      <Dialog open={probeOpen} onOpenChange={setProbeOpen}>
        <DialogContent
          title={`Live Probe · ${probeResult?.endpoint || ''}`}
          description="Direct JSON response from your Express + Neon backend."
        >
          <pre className="max-h-72 overflow-auto rounded-xl border border-border bg-muted p-4 font-mono text-xs">
            {JSON.stringify(probeResult?.data, null, 2)}
          </pre>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => runProbe('/v1/metadata')}>
              Probe /v1/metadata
            </Button>
            <Button size="sm" onClick={() => runProbe('/v1/healthz')}>
              Refresh /v1/healthz
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
