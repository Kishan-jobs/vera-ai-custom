import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Database, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '../components/ui/badge.jsx';
import { Button } from '../components/ui/button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card.jsx';
import { Input } from '../components/ui/input.jsx';
import { Switch } from '../components/ui/switch.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest } from '../lib/api.js';
import { formatRelativeTime } from '../lib/utils.js';

export function SettingsPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: settingsData } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiRequest('/api/v1/settings'),
  });

  const { data: auditData } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => apiRequest('/api/v1/settings/audit-logs'),
    enabled: hasRole('ADMIN', 'MANAGER'),
  });

  const [tickForm, setTickForm] = useState({
    maxActionsPerTick: 20,
    oneActionPerMerchant: true,
    skipExpiredTriggers: false,
  });

  const [autoReplyForm, setAutoReplyForm] = useState({
    bridgeOnCount: 1,
    waitOnCount: 2,
    waitSeconds: 86400,
    endOnCount: 3,
    defaultWaitIntentSeconds: 3600,
  });

  useEffect(() => {
    const items = settingsData?.items || [];
    const tick = items.find((i) => i.key === 'tick_config')?.value;
    const ar = items.find((i) => i.key === 'auto_reply_config')?.value;
    if (tick) setTickForm((prev) => ({ ...prev, ...tick }));
    if (ar) setAutoReplyForm((prev) => ({ ...prev, ...ar }));
  }, [settingsData]);

  const updateSettingMutation = useMutation({
    mutationFn: ({ key, value }) =>
      apiRequest(`/api/v1/settings/${key}`, { method: 'PUT', body: { value } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast({ title: 'Settings Saved' });
    },
    onError: (err) => toast({ title: 'Save failed', description: err.message, variant: 'destructive' }),
  });

  const demoMutation = useMutation({
    mutationFn: (action) =>
      apiRequest(`/api/v1/settings/demo-data/${action}`, { method: 'POST' }),
    onSuccess: (res) => {
      queryClient.invalidateQueries();
      toast({ title: 'Demo Data Updated', description: res.message });
    },
    onError: (err) => toast({ title: 'Action failed', description: err.message, variant: 'destructive' }),
  });

  const auditLogs = auditData?.items || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold tracking-tight">Platform Settings & Governance</h2>
        <p className="text-xs text-muted-foreground">
          Tick engine limits, auto-reply backoff thresholds, demo data controls, and audit trail
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Tick Engine Rules</CardTitle>
            <CardDescription>Controls proactive message dispatch limits per /tick call</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-medium">Max Actions Per Tick</label>
              <Input
                type="number"
                value={tickForm.maxActionsPerTick}
                onChange={(e) => setTickForm({ ...tickForm, maxActionsPerTick: Number(e.target.value) })}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <span>Limit to 1 action per merchant per tick</span>
              <Switch
                checked={tickForm.oneActionPerMerchant}
                onCheckedChange={(v) => setTickForm({ ...tickForm, oneActionPerMerchant: v })}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <span>Skip expired triggers automatically</span>
              <Switch
                checked={tickForm.skipExpiredTriggers}
                onCheckedChange={(v) => setTickForm({ ...tickForm, skipExpiredTriggers: v })}
              />
            </div>
            {hasRole('ADMIN', 'MANAGER') && (
              <Button
                size="sm"
                onClick={() => updateSettingMutation.mutate({ key: 'tick_config', value: tickForm })}
              >
                <Save className="h-3.5 w-3.5" />
                Save Tick Rules
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Auto-Reply Escalation Thresholds</CardTitle>
            <CardDescription>Multi-stage handling for WhatsApp Business canned replies</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium">Bridge Msg Count</label>
                <Input
                  type="number"
                  value={autoReplyForm.bridgeOnCount}
                  onChange={(e) => setAutoReplyForm({ ...autoReplyForm, bridgeOnCount: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">Wait Escalation Count</label>
                <Input
                  type="number"
                  value={autoReplyForm.waitOnCount}
                  onChange={(e) => setAutoReplyForm({ ...autoReplyForm, waitOnCount: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">Auto-Reply Wait (sec)</label>
                <Input
                  type="number"
                  value={autoReplyForm.waitSeconds}
                  onChange={(e) => setAutoReplyForm({ ...autoReplyForm, waitSeconds: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">Default Wait Intent (sec)</label>
                <Input
                  type="number"
                  value={autoReplyForm.defaultWaitIntentSeconds}
                  onChange={(e) =>
                    setAutoReplyForm({ ...autoReplyForm, defaultWaitIntentSeconds: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            {hasRole('ADMIN', 'MANAGER') && (
              <Button
                size="sm"
                onClick={() =>
                  updateSettingMutation.mutate({ key: 'auto_reply_config', value: autoReplyForm })
                }
              >
                <Save className="h-3.5 w-3.5" />
                Save Auto-Reply Rules
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Demo Data Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Database className="h-4 w-4 text-primary" />
            Demo Data Management
          </CardTitle>
          <CardDescription>
            Seeded demo records are flagged with isDemo=true so you can clear them cleanly without touching live data
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {hasRole('ADMIN') ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => demoMutation.mutate('seed')}
                disabled={demoMutation.isPending}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Restore / Seed Demo Data
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => demoMutation.mutate('clear')}
                disabled={demoMutation.isPending}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All Demo Records
              </Button>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Admin role required to seed or clear demo data.</p>
          )}
        </CardContent>
      </Card>

      {/* Audit Log */}
      {hasRole('ADMIN', 'MANAGER') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Recent Audit Trail</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Resource</th>
                  <th className="px-4 py-2.5">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {auditLogs.slice(0, 15).map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline">{log.action}</Badge>
                    </td>
                    <td className="px-4 py-2.5">{log.userEmail || 'system'}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">
                      {log.resource} {log.resourceId ? `(${log.resourceId})` : ''}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{formatRelativeTime(log.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
