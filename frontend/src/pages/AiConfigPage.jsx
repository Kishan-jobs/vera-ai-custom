import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, KeyRound, Play, Plus, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '../components/ui/badge.jsx';
import { Button } from '../components/ui/button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card.jsx';
import { Input, Select, Textarea } from '../components/ui/input.jsx';
import { Switch } from '../components/ui/switch.jsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest } from '../lib/api.js';

export function AiConfigPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: cfgData } = useQuery({
    queryKey: ['ai-config'],
    queryFn: () => apiRequest('/api/v1/ai-monitoring/config'),
  });

  const { data: promptsData } = useQuery({
    queryKey: ['prompts'],
    queryFn: () => apiRequest('/api/v1/prompts'),
  });

  const { data: merchData } = useQuery({
    queryKey: ['merchants-preview'],
    queryFn: () => apiRequest('/api/v1/merchants'),
  });

  const { data: trigData } = useQuery({
    queryKey: ['triggers-preview'],
    queryFn: () => apiRequest('/api/v1/triggers'),
  });

  const { data: custData } = useQuery({
    queryKey: ['customers-preview'],
    queryFn: () => apiRequest('/api/v1/merchants/customers'),
  });

  const [cfgForm, setCfgForm] = useState({
    provider: 'gemini',
    model: 'gemini-2.0-flash',
    temperature: 0,
    timeoutMs: 20000,
    fallbackEnabled: true,
    enableLlmIntentFallback: false,
    apiKeyOverride: '',
  });

  useEffect(() => {
    if (cfgData?.config) {
      setCfgForm((prev) => ({
        ...prev,
        provider: cfgData.config.provider,
        model: cfgData.config.model,
        temperature: cfgData.config.temperature,
        timeoutMs: cfgData.config.timeoutMs,
        fallbackEnabled: cfgData.config.fallbackEnabled,
        enableLlmIntentFallback: cfgData.config.enableLlmIntentFallback,
      }));
    }
  }, [cfgData]);

  const [selectedPromptKey, setSelectedPromptKey] = useState('compose_message');
  const [promptDraft, setPromptDraft] = useState({
    name: '',
    systemPrompt: '',
    userTemplate: '',
  });

  const prompts = promptsData?.items || [];
  const activeForKey =
    prompts.find((p) => p.key === selectedPromptKey && p.isActive) ||
    prompts.find((p) => p.key === selectedPromptKey);

  useEffect(() => {
    if (activeForKey) {
      setPromptDraft({
        name: activeForKey.name,
        systemPrompt: activeForKey.systemPrompt,
        userTemplate: activeForKey.userTemplate,
      });
    }
  }, [activeForKey]);

  const [previewReq, setPreviewReq] = useState({ merchantId: '', triggerId: '', customerId: '' });
  const [previewRes, setPreviewRes] = useState(null);

  const saveConfigMutation = useMutation({
    mutationFn: (payload) => apiRequest('/api/v1/ai-monitoring/config', { method: 'PUT', body: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-config'] });
      setCfgForm((p) => ({ ...p, apiKeyOverride: '' }));
      toast({ title: 'AI Configuration Saved' });
    },
    onError: (err) => toast({ title: 'Save failed', description: err.message, variant: 'destructive' }),
  });

  const savePromptMutation = useMutation({
    mutationFn: (payload) => apiRequest('/api/v1/prompts', { method: 'POST', body: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prompts'] });
      toast({ title: 'New Prompt Version Created & Activated' });
    },
    onError: (err) => toast({ title: 'Prompt error', description: err.message, variant: 'destructive' }),
  });

  const activatePromptMutation = useMutation({
    mutationFn: (id) => apiRequest(`/api/v1/prompts/${id}/activate`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prompts'] });
      toast({ title: 'Prompt Version Activated' });
    },
  });

  const previewMutation = useMutation({
    mutationFn: (payload) => apiRequest('/api/v1/prompts/preview', { method: 'POST', body: payload }),
    onSuccess: (res) => {
      setPreviewRes(res.preview);
      queryClient.invalidateQueries({ queryKey: ['ai-logs'] });
    },
    onError: (err) => toast({ title: 'Preview failed', description: err.message, variant: 'destructive' }),
  });

  const supported = cfgData?.supportedProviders || {};
  const providerModels = supported[cfgForm.provider]?.models || [cfgForm.model];
  const merchants = merchData?.items || [];
  const triggers = trigData?.items || [];
  const customers = custData?.items || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold tracking-tight">AI Models & Prompt Studio</h2>
        <p className="text-xs text-muted-foreground">
          Configure provider-independent LLM adapters, versioned prompts, and live 4-context composition previews
        </p>
      </div>

      <Tabs defaultValue="provider">
        <TabsList>
          <TabsTrigger value="provider">Model & Provider</TabsTrigger>
          <TabsTrigger value="prompts">Prompt Templates</TabsTrigger>
          <TabsTrigger value="playground">Live Compose Playground</TabsTrigger>
        </TabsList>

        <TabsContent value="provider">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Active LLM Provider Configuration</CardTitle>
                  <CardDescription>
                    API keys remain strictly server-side in backend .env or AES-256-GCM encrypted storage
                  </CardDescription>
                </div>
                {cfgData?.config?.hasApiKey ? (
                  <Badge variant="default">
                    <KeyRound className="h-3 w-3" /> Key Configured ({cfgData.config.maskedApiKey})
                  </Badge>
                ) : (
                  <Badge variant="warning">No API Key — Deterministic Fallback Mode</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium">LLM Provider</label>
                  <Select
                    value={cfgForm.provider}
                    onChange={(e) => {
                      const nextProv = e.target.value;
                      setCfgForm({
                        ...cfgForm,
                        provider: nextProv,
                        model: supported[nextProv]?.defaultModel || '',
                      });
                    }}
                  >
                    {Object.entries(supported).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label} ({k})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block font-medium">Model</label>
                  <Select value={cfgForm.model} onChange={(e) => setCfgForm({ ...cfgForm, model: e.target.value })}>
                    {providerModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block font-medium">Temperature (0 = deterministic)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min={0}
                    max={2}
                    value={cfgForm.temperature}
                    onChange={(e) => setCfgForm({ ...cfgForm, temperature: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Timeout (ms)</label>
                  <Input
                    type="number"
                    min={1000}
                    max={60000}
                    value={cfgForm.timeoutMs}
                    onChange={(e) => setCfgForm({ ...cfgForm, timeoutMs: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border p-3.5">
                <div>
                  <p className="font-semibold">Deterministic Template Fallback</p>
                  <p className="text-[11px] text-muted-foreground">
                    Automatically fall back to grounded templates if LLM times out or fails Zod/taboo checks
                  </p>
                </div>
                <Switch
                  checked={cfgForm.fallbackEnabled}
                  onCheckedChange={(v) => setCfgForm({ ...cfgForm, fallbackEnabled: v })}
                />
              </div>

              {hasRole('ADMIN', 'MANAGER') && (
                <div>
                  <label className="mb-1 block font-medium">
                    Optional Encrypted API Key Override (leave blank to use backend .env)
                  </label>
                  <Input
                    type="password"
                    value={cfgForm.apiKeyOverride}
                    onChange={(e) => setCfgForm({ ...cfgForm, apiKeyOverride: e.target.value })}
                    placeholder="Paste new provider key only if overriding server .env"
                  />
                </div>
              )}

              {hasRole('ADMIN', 'MANAGER') && (
                <div className="flex justify-end">
                  <Button onClick={() => saveConfigMutation.mutate(cfgForm)} disabled={saveConfigMutation.isPending}>
                    Save AI Configuration
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="prompts">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Prompt Keys & Versions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <Select value={selectedPromptKey} onChange={(e) => setSelectedPromptKey(e.target.value)}>
                  <option value="compose_message">compose_message</option>
                  <option value="action_reply">action_reply</option>
                  <option value="conversation_reply">conversation_reply</option>
                </Select>

                <div className="space-y-2">
                  {prompts
                    .filter((p) => p.key === selectedPromptKey)
                    .map((p) => (
                      <div key={p.id} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                        <div>
                          <p className="font-semibold">v{p.version} · {p.name}</p>
                          <p className="text-[10px] text-muted-foreground">{p.createdBy || 'system seed'}</p>
                        </div>
                        {p.isActive ? (
                          <Badge variant="default">
                            <CheckCircle2 className="h-3 w-3" /> Active
                          </Badge>
                        ) : (
                          hasRole('ADMIN', 'MANAGER') && (
                            <Button size="sm" variant="outline" onClick={() => activatePromptMutation.mutate(p.id)}>
                              Activate
                            </Button>
                          )
                        )}
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-sm">Edit & Publish New Version ({selectedPromptKey})</CardTitle>
                <CardDescription>
                  Supports {'{{merchant_name}}'}, {'{{category_slug}}'}, {'{{trigger_kind}}'}, {'{{suppression_key}}'} placeholders
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium">Template Name</label>
                  <Input
                    value={promptDraft.name}
                    onChange={(e) => setPromptDraft({ ...promptDraft, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">System Prompt</label>
                  <Textarea
                    className="min-h-[150px] font-mono text-[11px]"
                    value={promptDraft.systemPrompt}
                    onChange={(e) => setPromptDraft({ ...promptDraft, systemPrompt: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">User Template</label>
                  <Textarea
                    className="min-h-[150px] font-mono text-[11px]"
                    value={promptDraft.userTemplate}
                    onChange={(e) => setPromptDraft({ ...promptDraft, userTemplate: e.target.value })}
                  />
                </div>
                {hasRole('ADMIN', 'MANAGER') && (
                  <div className="flex justify-end">
                    <Button
                      onClick={() =>
                        savePromptMutation.mutate({
                          key: selectedPromptKey,
                          name: promptDraft.name || selectedPromptKey,
                          systemPrompt: promptDraft.systemPrompt,
                          userTemplate: promptDraft.userTemplate,
                          activate: true,
                        })
                      }
                      disabled={savePromptMutation.isPending}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Publish & Activate New Version
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="playground">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Sparkles className="h-4 w-4 text-primary" />
                4-Context Composition Preview
              </CardTitle>
              <CardDescription>
                Combines Category + Merchant + Trigger + optional Customer through the active LLM or deterministic fallback
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium">Merchant Context</label>
                  <Select
                    value={previewReq.merchantId || merchants[0]?.externalId || ''}
                    onChange={(e) => setPreviewReq({ ...previewReq, merchantId: e.target.value })}
                  >
                    {merchants.map((m) => (
                      <option key={m.externalId} value={m.externalId}>
                        {m.name} ({m.categorySlug})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block font-medium">Trigger Context</label>
                  <Select
                    value={previewReq.triggerId || triggers[0]?.externalId || ''}
                    onChange={(e) => setPreviewReq({ ...previewReq, triggerId: e.target.value })}
                  >
                    {triggers.map((t) => (
                      <option key={t.externalId} value={t.externalId}>
                        {t.kind} ({t.externalId})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block font-medium">Customer Context (Optional)</label>
                  <Select
                    value={previewReq.customerId}
                    onChange={(e) => setPreviewReq({ ...previewReq, customerId: e.target.value })}
                  >
                    <option value="">None (Merchant-facing)</option>
                    {customers.map((c) => (
                      <option key={c.externalId} value={c.externalId}>
                        {c.name} ({c.externalId})
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <Button
                onClick={() =>
                  previewMutation.mutate({
                    merchantId: previewReq.merchantId || merchants[0]?.externalId,
                    triggerId: previewReq.triggerId || triggers[0]?.externalId,
                    customerId: previewReq.customerId || null,
                  })
                }
                disabled={previewMutation.isPending || merchants.length === 0 || triggers.length === 0}
              >
                <Play className="h-3.5 w-3.5" />
                {previewMutation.isPending ? 'Composing...' : 'Run 4-Context Preview'}
              </Button>

              {previewRes && (
                <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={previewRes.usedFallback ? 'warning' : 'default'}>
                      {previewRes.usedFallback ? 'Deterministic Fallback' : 'LLM Output'}
                    </Badge>
                    <Badge variant="outline">send_as: {previewRes.send_as}</Badge>
                    <Badge variant="info">cta: {previewRes.cta}</Badge>
                  </div>
                  <p className="text-sm font-medium leading-relaxed">{previewRes.body}</p>
                  <p className="text-[11px] text-muted-foreground">
                    <strong>Rationale:</strong> {previewRes.rationale}
                  </p>
                  <pre className="overflow-auto rounded-lg border border-border bg-card p-3 font-mono text-[11px]">
                    {JSON.stringify(previewRes, null, 2)}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
