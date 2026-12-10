import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Plus, ShieldOff, Trash2, Zap } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../components/ui/badge.jsx';
import { Button } from '../components/ui/button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card.jsx';
import { Dialog, DialogContent } from '../components/ui/dialog.jsx';
import { Input, Select, Textarea } from '../components/ui/input.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest } from '../lib/api.js';

export function TriggersPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [lastTickActions, setLastTickActions] = useState([]);
  const [form, setForm] = useState({
    kind: 'perf_dip',
    merchantExternalId: '',
    urgency: 4,
    suppressionKey: '',
    payloadJson: '{\n  "metric": "calls",\n  "delta_pct": -0.2,\n  "window": "7d"\n}',
  });

  const { data: trigData, isLoading } = useQuery({
    queryKey: ['triggers', statusFilter],
    queryFn: () => {
      const qs = statusFilter ? `?status=${statusFilter}` : '';
      return apiRequest(`/api/v1/triggers${qs}`);
    },
  });

  const { data: kindsData } = useQuery({
    queryKey: ['trigger-kinds'],
    queryFn: () => apiRequest('/api/v1/triggers/kinds'),
  });

  const { data: merchData } = useQuery({
    queryKey: ['merchants-select'],
    queryFn: () => apiRequest('/api/v1/merchants'),
  });

  const tickMutation = useMutation({
    mutationFn: () => apiRequest('/api/v1/triggers/tick', { method: 'POST', body: {} }),
    onSuccess: (res) => {
      setLastTickActions(res.actions || []);
      queryClient.invalidateQueries({ queryKey: ['triggers'] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
      toast({
        title: 'Tick Completed',
        description: `${res.actions?.length || 0} proactive message(s) composed & queued.`,
      });
    },
    onError: (err) => toast({ title: 'Tick Error', description: err.message, variant: 'destructive' }),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => apiRequest('/api/v1/triggers', { method: 'POST', body: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triggers'] });
      setModalOpen(false);
      toast({ title: 'Trigger Queued' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const removeSuppression = useMutation({
    mutationFn: (key) =>
      apiRequest(`/api/v1/triggers/suppressions/${encodeURIComponent(key)}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triggers'] });
      toast({ title: 'Suppression Cleared' });
    },
  });

  const deleteTrigger = useMutation({
    mutationFn: (id) => apiRequest(`/api/v1/triggers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triggers'] });
      toast({ title: 'Trigger Deleted' });
    },
  });

  const handleCreate = (e) => {
    e.preventDefault();
    let parsedPayload = {};
    try {
      parsedPayload = JSON.parse(form.payloadJson || '{}');
    } catch {
      toast({ title: 'Invalid JSON payload', variant: 'destructive' });
      return;
    }
    createMutation.mutate({
      kind: form.kind,
      merchantExternalId: form.merchantExternalId || merchData?.items?.[0]?.externalId || '',
      urgency: Number(form.urgency),
      suppressionKey: form.suppressionKey,
      payload: parsedPayload,
    });
  };

  const triggers = trigData?.items || [];
  const suppressions = trigData?.suppressions || [];
  const kinds = kindsData?.kinds || [];
  const merchants = merchData?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Triggers & Tick Orchestrator</h2>
          <p className="text-xs text-muted-foreground">
            Priority-scored event queue with per-merchant throttling and suppression deduplication
          </p>
        </div>
        {hasRole('ADMIN', 'MANAGER', 'OPERATOR') && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Trigger
            </Button>
            <Button size="sm" onClick={() => tickMutation.mutate()} disabled={tickMutation.isPending}>
              <Play className="h-3.5 w-3.5" />
              {tickMutation.isPending ? 'Running Tick...' : 'Run Tick Engine'}
            </Button>
          </div>
        )}
      </div>

      {lastTickActions.length > 0 && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-sm">Latest Tick Dispatch ({lastTickActions.length} action)</CardTitle>
            <CardDescription>Composed via LLM/Fallback and persisted to Conversations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {lastTickActions.map((a) => (
              <div key={a.conversation_id} className="rounded-xl border border-border bg-card p-3 text-xs">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge>{a.merchant_id}</Badge>
                  <Badge variant="outline">{a.trigger_id}</Badge>
                  <Badge variant="secondary">{a.send_as}</Badge>
                  <Badge variant="info">{a.cta}</Badge>
                </div>
                <p className="mt-1.5 leading-relaxed">{a.body}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-2">
        {['', 'PENDING', 'DISPATCHED'].map((st) => (
          <Button
            key={st || 'ALL'}
            size="sm"
            variant={statusFilter === st ? 'default' : 'outline'}
            onClick={() => setStatusFilter(st)}
          >
            {st || 'All Triggers'}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Trigger</th>
                <th className="px-4 py-3">Merchant</th>
                <th className="px-4 py-3">Urgency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Suppression Key</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    Loading triggers...
                  </td>
                </tr>
              ) : triggers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No triggers found.
                  </td>
                </tr>
              ) : (
                triggers.map((t) => (
                  <tr key={t.id} className="hover:bg-accent/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Zap className="h-3.5 w-3.5 text-primary" />
                        <div>
                          <p className="font-semibold">{t.kind}</p>
                          <p className="font-mono text-[10px] text-muted-foreground">{t.externalId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">{t.merchantExternalId}</td>
                    <td className="px-4 py-3">
                      <Badge variant={t.urgency >= 4 ? 'destructive' : 'secondary'}>P{t.urgency}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={t.status === 'PENDING' ? 'warning' : 'default'}>{t.status}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                      {t.suppressionKey || '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {hasRole('ADMIN', 'MANAGER') && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => deleteTrigger.mutate(t.externalId)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Suppression Keys */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Active Suppression Keys ({suppressions.length})</CardTitle>
          <CardDescription>
            Prevents duplicate proactive messages for the same event across ticks
          </CardDescription>
        </CardHeader>
        <CardContent>
          {suppressions.length === 0 ? (
            <p className="text-xs text-muted-foreground">No active suppression keys recorded.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {suppressions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
                >
                  <span className="font-mono text-[11px]">{s.suppressionKey}</span>
                  {hasRole('ADMIN', 'MANAGER') && (
                    <button
                      type="button"
                      title="Clear suppression key"
                      onClick={() => removeSuppression.mutate(s.suppressionKey)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <ShieldOff className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent title="Create Trigger" description="Queue a new event trigger for the next tick.">
          <form onSubmit={handleCreate} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-medium">Trigger Kind (26 supported)</label>
              <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium">Merchant</label>
                <Select
                  value={form.merchantExternalId || merchants[0]?.externalId || ''}
                  onChange={(e) => setForm({ ...form, merchantExternalId: e.target.value })}
                >
                  {merchants.map((m) => (
                    <option key={m.externalId} value={m.externalId}>
                      {m.name} ({m.externalId})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Urgency (1-5)</label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={form.urgency}
                  onChange={(e) => setForm({ ...form, urgency: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-medium">Suppression Key (optional)</label>
              <Input
                value={form.suppressionKey}
                onChange={(e) => setForm({ ...form, suppressionKey: e.target.value })}
                placeholder="auto-generated if left blank"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Payload JSON</label>
              <Textarea
                className="font-mono text-xs"
                value={form.payloadJson}
                onChange={(e) => setForm({ ...form, payloadJson: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Queue Trigger
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
