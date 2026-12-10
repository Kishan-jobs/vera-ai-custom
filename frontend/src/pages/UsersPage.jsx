import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Shield, Trash2 } from 'lucide-react';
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
import { formatRelativeTime } from '../lib/utils.js';

export function UsersPage() {
  const { user: currentUser, hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'OPERATOR' });

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => apiRequest('/api/v1/users'),
    enabled: hasRole('ADMIN', 'MANAGER'),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => apiRequest('/api/v1/users', { method: 'POST', body: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setModalOpen(false);
      setForm({ name: '', email: '', password: '', role: 'OPERATOR' });
      toast({ title: 'User Created' });
    },
    onError: (err) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }) => apiRequest(`/api/v1/users/${id}`, { method: 'PATCH', body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({ title: 'User Updated' });
    },
    onError: (err) => toast({ title: 'Update failed', description: err.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => apiRequest(`/api/v1/users/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({ title: 'User Deleted' });
    },
    onError: (err) => toast({ title: 'Delete failed', description: err.message, variant: 'destructive' }),
  });

  if (!hasRole('ADMIN', 'MANAGER')) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-xs text-muted-foreground">
          You need ADMIN or MANAGER role permissions to view user accounts.
        </CardContent>
      </Card>
    );
  }

  const users = data?.items || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Users & Role-Based Access</h2>
          <p className="text-xs text-muted-foreground">
            Manage platform accounts and RBAC permissions (ADMIN, MANAGER, OPERATOR, VIEWER)
          </p>
        </div>
        {hasRole('ADMIN') && (
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Invite User
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3">Last Login</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    Loading users...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-accent/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{u.name}</p>
                      <p className="text-[11px] text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {hasRole('ADMIN') && u.id !== currentUser?.id ? (
                        <Select
                          className="h-7 w-32 text-xs"
                          value={u.role}
                          onChange={(e) =>
                            updateMutation.mutate({ id: u.id, body: { role: e.target.value } })
                          }
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="MANAGER">MANAGER</option>
                          <option value="OPERATOR">OPERATOR</option>
                          <option value="VIEWER">VIEWER</option>
                        </Select>
                      ) : (
                        <Badge variant="default">
                          <Shield className="h-3 w-3" /> {u.role}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Switch
                        disabled={!hasRole('ADMIN') || u.id === currentUser?.id}
                        checked={u.isActive}
                        onCheckedChange={(checked) =>
                          updateMutation.mutate({ id: u.id, body: { isActive: checked } })
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {u.lastLoginAt ? formatRelativeTime(u.lastLoginAt) : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {hasRole('ADMIN') && u.id !== currentUser?.id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => deleteMutation.mutate(u.id)}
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

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent title="Create Platform User" description="Passwords are hashed with bcryptjs.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(form);
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="mb-1 block font-medium">Full Name</label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Email</label>
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Temporary Password (min 8 chars)</label>
              <Input
                type="password"
                minLength={8}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Role</label>
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="ADMIN">ADMIN</option>
                <option value="MANAGER">MANAGER</option>
                <option value="OPERATOR">OPERATOR</option>
                <option value="VIEWER">VIEWER</option>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                Create User
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
