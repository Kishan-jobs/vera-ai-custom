import { useQuery } from '@tanstack/react-query';
import { Activity, Eye } from 'lucide-react';
import { useState } from 'react';
import { StatCard } from '../components/common/StatCard.jsx';
import { Badge } from '../components/ui/badge.jsx';
import { Button } from '../components/ui/button.jsx';
import { Card, CardContent } from '../components/ui/card.jsx';
import { Dialog, DialogContent } from '../components/ui/dialog.jsx';
import { Select } from '../components/ui/input.jsx';
import { apiRequest } from '../lib/api.js';
import { formatRelativeTime } from '../lib/utils.js';

export function AiMonitoringPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');
  const [inspectedLog, setInspectedLog] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['ai-logs', statusFilter, providerFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (providerFilter) qs.set('provider', providerFilter);
      return apiRequest(`/api/v1/ai-monitoring/logs?${qs.toString()}`);
    },
    refetchInterval: 15000,
  });

  const items = data?.items || [];
  const summary = data?.summary || { total: 0, byStatus: {}, avgLatencyMs: 0, totalTokens: 0 };

  const statusBadge = (status) => {
    if (status === 'SUCCESS') return <Badge variant="default">SUCCESS</Badge>;
    if (status === 'REPAIRED') return <Badge variant="info">REPAIRED</Badge>;
    if (status === 'FALLBACK') return <Badge variant="warning">FALLBACK</Badge>;
    return <Badge variant="destructive">FAILED</Badge>;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold tracking-tight">AI Response Monitoring</h2>
        <p className="text-xs text-muted-foreground">
          Execution telemetry, Zod validation repairs, fallback triggers, and token latency
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Logged Executions"
          value={summary.total}
          subtitle={`${summary.byStatus?.SUCCESS || 0} clean · ${summary.byStatus?.REPAIRED || 0} repaired`}
          icon={Activity}
        />
        <StatCard
          title="Deterministic Fallbacks"
          value={summary.byStatus?.FALLBACK || 0}
          subtitle="Zero-hallucination safety net"
          badge={<Badge variant="warning">Auto-guarded</Badge>}
        />
        <StatCard
          title="Average Latency"
          value={`${summary.avgLatencyMs} ms`}
          subtitle="Across LLM & fallback calls"
        />
        <StatCard
          title="Total Tokens Used"
          value={summary.totalTokens.toLocaleString()}
          subtitle="Input + output tokens"
        />
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <Select className="w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="REPAIRED">REPAIRED</option>
            <option value="FALLBACK">FALLBACK</option>
            <option value="FAILED">FAILED</option>
          </Select>
          <Select className="w-44" value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)}>
            <option value="">All Providers</option>
            <option value="gemini">Gemini</option>
            <option value="openai">OpenAI</option>
            <option value="anthropic">Anthropic</option>
            <option value="deepseek">DeepSeek</option>
            <option value="groq">Groq</option>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Operation</th>
                <th className="px-4 py-3">Provider / Model</th>
                <th className="px-4 py-3">Trigger Kind</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Latency</th>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Loading AI logs...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No execution logs recorded yet.
                  </td>
                </tr>
              ) : (
                items.map((log) => (
                  <tr key={log.id} className="hover:bg-accent/40">
                    <td className="px-4 py-3 font-medium">
                      {log.operation}
                      {log.isDemo && <Badge variant="warning" className="ml-2">Demo</Badge>}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {log.provider}/{log.model}
                    </td>
                    <td className="px-4 py-3">{log.triggerKind || '—'}</td>
                    <td className="px-4 py-3">{statusBadge(log.status)}</td>
                    <td className="px-4 py-3 tabular-nums">{log.latencyMs} ms</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatRelativeTime(log.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setInspectedLog(log)}>
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={Boolean(inspectedLog)} onOpenChange={(open) => !open && setInspectedLog(null)}>
        <DialogContent
          className="max-w-2xl"
          title={`Execution Log · ${inspectedLog?.operation || ''}`}
          description={`${inspectedLog?.provider || ''}/${inspectedLog?.model || ''} · ${inspectedLog?.status || ''}`}
        >
          {inspectedLog && (
            <div className="space-y-3 text-xs">
              {inspectedLog.fallbackReason && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-500">
                  <strong>Fallback Reason:</strong> {inspectedLog.fallbackReason}
                </div>
              )}
              {Array.isArray(inspectedLog.validationErrors) && inspectedLog.validationErrors.length > 0 && (
                <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
                  <strong>Validation Notes:</strong> {inspectedLog.validationErrors.join(', ')}
                </div>
              )}
              {inspectedLog.promptPreview && (
                <div>
                  <p className="mb-1 font-semibold">Prompt Preview</p>
                  <pre className="max-h-40 overflow-auto rounded-lg border border-border bg-muted p-3 font-mono text-[11px]">
                    {inspectedLog.promptPreview}
                  </pre>
                </div>
              )}
              {inspectedLog.finalOutput && (
                <div>
                  <p className="mb-1 font-semibold">Final Structured Output</p>
                  <pre className="max-h-48 overflow-auto rounded-lg border border-border bg-muted p-3 font-mono text-[11px]">
                    {JSON.stringify(inspectedLog.finalOutput, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
