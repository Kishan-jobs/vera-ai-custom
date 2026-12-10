import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, MessageSquare, Search, Send, User } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge } from '../components/ui/badge.jsx';
import { Button } from '../components/ui/button.jsx';
import { Card } from '../components/ui/card.jsx';
import { Input, Select } from '../components/ui/input.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest } from '../lib/api.js';
import { cn, formatRelativeTime } from '../lib/utils.js';

const QUICK_TEST_REPLIES = [
  { label: 'Commit ("ok let\'s do it")', text: "ok let's do it" },
  { label: 'Question ("how much?")', text: 'what is the pricing?' },
  { label: 'Auto-Reply', text: 'Thank you for contacting us. Our team will respond shortly.' },
  { label: 'Wait ("later")', text: 'give me some time, will reply later' },
  { label: 'Hostile', text: 'stop bothering me' },
];

export function ConversationsPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedConvId, setSelectedConvId] = useState('');
  const [replyText, setReplyText] = useState('');
  const [fromRole, setFromRole] = useState('merchant');

  const { data: listData, isLoading } = useQuery({
    queryKey: ['conversations', statusFilter, search],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search) qs.set('search', search);
      return apiRequest(`/api/v1/conversations?${qs.toString()}`);
    },
  });

  const conversations = useMemo(() => listData?.items || [], [listData]);

  useEffect(() => {
    if (!selectedConvId && conversations.length > 0) {
      setSelectedConvId(conversations[0].conversationId);
    }
  }, [conversations, selectedConvId]);

  const { data: detailData } = useQuery({
    queryKey: ['conversation-detail', selectedConvId],
    enabled: Boolean(selectedConvId),
    queryFn: () => apiRequest(`/api/v1/conversations/${selectedConvId}`),
  });

  const replyMutation = useMutation({
    mutationFn: ({ convId, message, role }) =>
      apiRequest(`/api/v1/conversations/${convId}/reply`, {
        method: 'POST',
        body: { message, fromRole: role },
      }),
    onSuccess: (res) => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['conversation-detail', selectedConvId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
      toast({
        title: `Reply Processed -> ${res.replyResult?.action?.toUpperCase()}`,
        description: res.replyResult?.rationale || '',
      });
    },
    onError: (err) => toast({ title: 'Reply failed', description: err.message, variant: 'destructive' }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ convId, status }) =>
      apiRequest(`/api/v1/conversations/${convId}/status`, {
        method: 'PATCH',
        body: { status },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversation-detail', selectedConvId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      toast({ title: 'Conversation Status Updated' });
    },
  });

  const activeConv = detailData?.item;
  const messages = activeConv?.messages || [];

  const handleSend = (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedConvId) return;
    replyMutation.mutate({ convId: selectedConvId, message: replyText.trim(), role: fromRole });
  };

  return (
    <div className="grid h-[calc(100vh-8.5rem)] grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left Thread List */}
      <Card className="flex flex-col overflow-hidden lg:col-span-4">
        <div className="space-y-2.5 border-b border-border p-3.5">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              className="h-8 pl-8 text-xs"
              placeholder="Search conversation or merchant..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-1.5">
            {['', 'ACTIVE', 'WAITING', 'ENDED'].map((st) => (
              <button
                key={st || 'ALL'}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-medium transition',
                  statusFilter === st
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-muted-foreground hover:text-foreground',
                )}
              >
                {st || 'All'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 divide-y divide-border overflow-y-auto">
          {isLoading ? (
            <p className="p-6 text-center text-xs text-muted-foreground">Loading threads...</p>
          ) : conversations.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              No conversations yet. Run the Tick Engine to initiate one.
            </p>
          ) : (
            conversations.map((c) => {
              const lastMsg = c.messages?.[0];
              const isSelected = c.conversationId === selectedConvId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedConvId(c.conversationId)}
                  className={cn(
                    'w-full p-3.5 text-left transition hover:bg-accent/50',
                    isSelected && 'bg-primary/10',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-xs font-semibold">{c.merchantExternalId || c.conversationId}</span>
                    <Badge
                      variant={
                        c.status === 'ACTIVE' ? 'default' : c.status === 'WAITING' ? 'warning' : 'secondary'
                      }
                    >
                      {c.status}
                    </Badge>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    {c.triggerKind && <Badge variant="outline">{c.triggerKind}</Badge>}
                    {c.lastIntent && <Badge variant="info">intent: {c.lastIntent}</Badge>}
                    {c.isDemo && <Badge variant="warning">Demo</Badge>}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[11px] text-muted-foreground">
                    {lastMsg?.body || 'No messages yet'}
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {c._count?.messages ?? 0} messages · {formatRelativeTime(c.updatedAt)}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </Card>

      {/* Right Thread Timeline + Simulator */}
      <Card className="flex flex-col overflow-hidden lg:col-span-8">
        {!activeConv ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-muted-foreground">
            <MessageSquare className="mb-3 h-8 w-8 opacity-40" />
            <p className="text-sm font-medium">Select a conversation to inspect or simulate replies</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">
                    {detailData?.merchant?.name || activeConv.merchantExternalId}
                  </p>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {activeConv.conversationId}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Turn {activeConv.turnNumber} · Auto-reply streak: {activeConv.autoReplyCount} · Category:{' '}
                  {activeConv.categorySlug || '—'}
                </p>
              </div>
              {hasRole('ADMIN', 'MANAGER', 'OPERATOR') && (
                <Select
                  className="h-8 w-32 text-xs"
                  value={activeConv.status}
                  onChange={(e) =>
                    statusMutation.mutate({ convId: activeConv.conversationId, status: e.target.value })
                  }
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="WAITING">WAITING</option>
                  <option value="ENDED">ENDED</option>
                </Select>
              )}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((m) => {
                const isBot = m.senderRole === 'assistant';
                const isSystem = m.senderRole === 'system';

                if (isSystem) {
                  return (
                    <div key={m.id} className="flex justify-center">
                      <div className="rounded-full border border-border bg-muted/60 px-3 py-1 text-[11px] text-muted-foreground">
                        [{m.action?.toUpperCase()}] {m.body}
                        {m.waitSeconds ? ` (${m.waitSeconds}s)` : ''}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={m.id}
                    className={cn('flex gap-2.5', isBot ? 'justify-start' : 'justify-end')}
                  >
                    {isBot && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}
                    <div
                      className={cn(
                        'max-w-[78%] rounded-2xl border px-3.5 py-2.5 text-xs shadow-sm',
                        isBot
                          ? 'border-border bg-card'
                          : 'border-primary/30 bg-primary/15 text-foreground',
                      )}
                    >
                      <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span className="font-semibold uppercase">{m.senderRole}</span>
                        {m.sendAs && <Badge variant="outline">{m.sendAs}</Badge>}
                        {m.cta && <Badge variant="secondary">cta: {m.cta}</Badge>}
                        {m.detectedIntent && <Badge variant="info">intent: {m.detectedIntent}</Badge>}
                        {isBot && (
                          <Badge variant={m.usedFallback ? 'warning' : 'default'}>
                            {m.usedFallback ? 'Fallback' : 'LLM'}
                          </Badge>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                      {m.rationale && (
                        <p className="mt-1.5 border-t border-border/60 pt-1 text-[10px] italic text-muted-foreground">
                          Rationale: {m.rationale}
                        </p>
                      )}
                    </div>
                    {!isBot && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                        <User className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {hasRole('ADMIN', 'MANAGER', 'OPERATOR') && (
              <div className="border-t border-border bg-muted/25 p-3">
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-medium text-muted-foreground">Simulate reply:</span>
                  {QUICK_TEST_REPLIES.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => setReplyText(q.text)}
                      className="rounded-md border border-border bg-card px-2 py-0.5 text-[10px] hover:bg-accent"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleSend} className="flex gap-2">
                  <Select
                    className="w-28 text-xs"
                    value={fromRole}
                    onChange={(e) => setFromRole(e.target.value)}
                  >
                    <option value="merchant">Merchant</option>
                    <option value="customer">Customer</option>
                  </Select>
                  <Input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type a simulated merchant or customer reply..."
                  />
                  <Button type="submit" disabled={replyMutation.isPending || !replyText.trim()}>
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </Button>
                </form>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
