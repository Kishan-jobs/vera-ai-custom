import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Eye, FolderPlus, Pencil, Plus, Search, Store, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../components/ui/badge.jsx';
import { Button } from '../components/ui/button.jsx';
import { Card, CardContent } from '../components/ui/card.jsx';
import { Dialog, DialogContent } from '../components/ui/dialog.jsx';
import { Input, Select } from '../components/ui/input.jsx';
import { Switch } from '../components/ui/switch.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest } from '../lib/api.js';

const EMPTY_MERCHANT_FORM = {
  externalId: '',
  name: '',
  ownerFirstName: '',
  categorySlug: 'dentists',
  locality: '',
  city: '',
  verified: true,
  languages: 'en, hi',
  offerTitle: '',
};

export function MerchantsPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const [form, setForm] = useState(EMPTY_MERCHANT_FORM);
  const [catForm, setCatForm] = useState({
    slug: '',
    name: '',
    voiceTone: 'peer_clinical',
    vocabTaboo: 'cheap, free, guaranteed',
  });

  const { data: catData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest('/api/v1/merchants/categories'),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['merchants', search, categoryFilter, sourceFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (categoryFilter) qs.set('category', categoryFilter);
      if (sourceFilter) qs.set('source', sourceFilter);
      return apiRequest(`/api/v1/merchants?${qs.toString()}`);
    },
  });

  const { data: detailData } = useQuery({
    queryKey: ['merchant-detail', selectedId],
    enabled: Boolean(selectedId),
    queryFn: () => apiRequest(`/api/v1/merchants/${selectedId}`),
  });

  const saveMerchantMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? apiRequest(`/api/v1/merchants/${id}`, { method: 'PATCH', body: payload })
        : apiRequest('/api/v1/merchants', { method: 'POST', body: payload }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['merchants'] });
      queryClient.invalidateQueries({ queryKey: ['merchant-detail', vars.id] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
      setModalOpen(false);
      setEditingId(null);
      setForm(EMPTY_MERCHANT_FORM);
      toast({
        title: vars.id ? 'Merchant Updated' : 'Merchant Created',
        description: 'Persisted to Neon PostgreSQL.',
      });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const createCategoryMutation = useMutation({
    mutationFn: (payload) => apiRequest('/api/v1/merchants/categories', { method: 'POST', body: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
      setCategoryModalOpen(false);
      setCatForm({ slug: '', name: '', voiceTone: 'peer_clinical', vocabTaboo: 'cheap, free, guaranteed' });
      toast({ title: 'Category Saved', description: 'Voice tone and taboo words updated.' });
    },
    onError: (err) => toast({ title: 'Category error', description: err.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (externalId) => apiRequest(`/api/v1/merchants/${externalId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['merchants'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
      setSelectedId(null);
      toast({ title: 'Merchant Deleted' });
    },
    onError: (err) => toast({ title: 'Delete failed', description: err.message, variant: 'destructive' }),
  });

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_MERCHANT_FORM);
    setModalOpen(true);
  };

  const openEditModal = (m) => {
    setEditingId(m.externalId);
    setForm({
      externalId: m.externalId,
      name: m.name || '',
      ownerFirstName: m.ownerFirstName || '',
      categorySlug: m.categorySlug || 'dentists',
      locality: m.locality || '',
      city: m.city || '',
      verified: Boolean(m.verified),
      languages: Array.isArray(m.languages) ? m.languages.join(', ') : 'en',
      offerTitle: m.offers?.[0]?.title || '',
    });
    setModalOpen(true);
  };

  const handleSaveMerchant = (e) => {
    e.preventDefault();
    saveMerchantMutation.mutate({
      id: editingId,
      payload: {
        name: form.name,
        ownerFirstName: form.ownerFirstName,
        categorySlug: form.categorySlug,
        locality: form.locality,
        city: form.city,
        verified: form.verified,
        languages: form.languages.split(',').map((s) => s.trim()).filter(Boolean),
        offers: form.offerTitle ? [{ title: form.offerTitle, status: 'active' }] : [],
      },
    });
  };

  const handleCreateCategory = (e) => {
    e.preventDefault();
    createCategoryMutation.mutate({
      slug: catForm.slug.toLowerCase().trim(),
      name: catForm.name.trim(),
      voiceTone: catForm.voiceTone.trim(),
      vocabTaboo: catForm.vocabTaboo.split(',').map((s) => s.trim()).filter(Boolean),
    });
  };

  const categories = catData?.items || [];
  const merchants = data?.items || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Merchant Directory</h2>
          <p className="text-xs text-muted-foreground">
            Manage 4-context merchant profiles, category voices/taboo words, and offers
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasRole('ADMIN', 'MANAGER') && (
            <Button variant="outline" size="sm" onClick={() => setCategoryModalOpen(true)}>
              <FolderPlus className="h-4 w-4" />
              Add Category
            </Button>
          )}
          {hasRole('ADMIN', 'MANAGER', 'OPERATOR') && (
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Add Merchant
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search name, owner, city, or external ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select className="w-44" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name} ({c.slug})
              </option>
            ))}
          </Select>
          <Select className="w-40" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="">All Sources</option>
            <option value="live">Live Only</option>
            <option value="demo">Seeded Demo</option>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Merchant</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    Loading merchants...
                  </td>
                </tr>
              ) : merchants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No merchants match your filters.
                  </td>
                </tr>
              ) : (
                merchants.map((m) => (
                  <tr key={m.id} className="hover:bg-accent/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Store className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold">{m.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {m.ownerFirstName || 'Owner'} · <span className="font-mono">{m.externalId}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary">{m.categorySlug}</Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {[m.locality, m.city].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {m.verified ? (
                        <Badge variant="default">
                          <CheckCircle2 className="h-3 w-3" /> Verified
                        </Badge>
                      ) : (
                        <Badge variant="warning">Unverified</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {m.isDemo ? <Badge variant="warning">Seeded Demo</Badge> : <Badge variant="info">Live</Badge>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedId(m.externalId)}>
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </Button>
                        {hasRole('ADMIN', 'MANAGER', 'OPERATOR') && (
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditModal(m)} title="Edit merchant">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {hasRole('ADMIN', 'MANAGER') && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => deleteMutation.mutate(m.externalId)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Create / Edit Merchant Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          title={editingId ? `Edit Merchant (${editingId})` : 'Add Live Merchant'}
          description="Saves a versioned merchant context directly to PostgreSQL."
        >
          <form onSubmit={handleSaveMerchant} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Business Name *</label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="BrightSmile Dental"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Owner First Name</label>
                <Input
                  value={form.ownerFirstName}
                  onChange={(e) => setForm({ ...form, ownerFirstName: e.target.value })}
                  placeholder="Dr. Priya"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Category *</label>
                <Select
                  value={form.categorySlug}
                  onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                  {categories.length === 0 && <option value="dentists">dentists</option>}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Locality</label>
                <Input
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  placeholder="Koramangala"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">City</label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Bengaluru"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Languages (comma-separated)</label>
                <Input
                  value={form.languages}
                  onChange={(e) => setForm({ ...form, languages: e.target.value })}
                  placeholder="en, hi"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Active Offer</label>
                <Input
                  value={form.offerTitle}
                  onChange={(e) => setForm({ ...form, offerTitle: e.target.value })}
                  placeholder="Flat 20% Off Scaling"
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <span className="text-xs font-medium">Google Business Profile Verified</span>
              <Switch
                checked={form.verified}
                onCheckedChange={(checked) => setForm({ ...form, verified: checked })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMerchantMutation.isPending}>
                {saveMerchantMutation.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Create Merchant'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Category Modal */}
      <Dialog open={categoryModalOpen} onOpenChange={setCategoryModalOpen}>
        <DialogContent
          title="Add or Update Category"
          description="Defines category voice tone and vocab_taboo guardrails enforced on AI output."
        >
          <form onSubmit={handleCreateCategory} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium">Category Slug *</label>
                <Input
                  required
                  value={catForm.slug}
                  onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                  placeholder="gyms"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">Display Name *</label>
                <Input
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  placeholder="Fitness & Gyms"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-medium">Voice Tone</label>
              <Input
                value={catForm.voiceTone}
                onChange={(e) => setCatForm({ ...catForm, voiceTone: e.target.value })}
                placeholder="coach_motivating"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Taboo Words (comma-separated, blocked by validator)</label>
              <Input
                value={catForm.vocabTaboo}
                onChange={(e) => setCatForm({ ...catForm, vocabTaboo: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCategoryModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createCategoryMutation.isPending}>
                Save Category
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Merchant Detail Modal */}
      <Dialog open={Boolean(selectedId)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent
          className="max-w-2xl"
          title={detailData?.item?.name || 'Merchant Details'}
          description={`External ID: ${selectedId || ''} · Version v${detailData?.item?.version || 1}`}
        >
          {detailData?.item ? (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">30d Views</p>
                  <p className="mt-1 text-base font-bold">{detailData.item.performance?.views ?? 0}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">30d Calls</p>
                  <p className="mt-1 text-base font-bold">{detailData.item.performance?.calls ?? 0}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">Auto-Reply Streak</p>
                  <p className="mt-1 text-base font-bold">{detailData.item.autoReplyCount}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">Triggers</p>
                  <p className="mt-1 text-base font-bold">{detailData.triggers?.length ?? 0}</p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-semibold">Active Offers</p>
                <div className="flex flex-wrap gap-1.5">
                  {(detailData.item.offers || []).length === 0 ? (
                    <span className="text-muted-foreground">None configured</span>
                  ) : (
                    detailData.item.offers.map((o, i) => (
                      <Badge key={i} variant="default">
                        {o.title}
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-semibold">Recent Conversations ({detailData.conversations?.length || 0})</p>
                <div className="space-y-1.5">
                  {(detailData.conversations || []).map((c) => (
                    <div key={c.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                      <span className="font-mono">{c.conversationId}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{c.triggerKind || 'general'}</Badge>
                        <Badge variant={c.status === 'ACTIVE' ? 'default' : 'secondary'}>{c.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Loading...</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
