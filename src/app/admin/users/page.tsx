'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface UserRow {
  id: string;
  name: string;
  phone: string;
  contactEmail: string | null;
  role: 'user' | 'teacher' | 'admin';
  accountType: string;
  maxDevices: number | null;
  isActive: boolean;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/users');
    if (res.ok) {
      const d = await res.json();
      setUsers(d.users ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateRole = async (userId: string, role: 'user' | 'teacher' | 'admin') => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_user', userId, role }),
    });
    if (res.ok) {
      toast.success('Role updated.');
      void load();
    }
  };

  const generateResetLink = async (userId: string) => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'generate_reset_link', userId }),
    });
    const data = await res.json();
    if (res.ok && data.resetUrl) {
      await navigator.clipboard.writeText(data.resetUrl).catch(() => {});
      toast.success('One-time reset link copied to clipboard!');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Users & Roles</h1>

      <div className="space-y-2.5">
        {users.map((u) => (
          <Card key={u.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold">{u.name}</p>
                  <Badge variant={u.role === 'admin' ? 'destructive' : u.role === 'teacher' ? 'course' : 'secondary'}>
                    {u.role}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {u.phone} {u.contactEmail ? `• ${u.contactEmail}` : ''} •{' '}
                  {u.role === 'user' ? `Max devices: ${u.maxDevices ?? 2}` : 'Unlimited devices'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={u.role}
                  onChange={(e) => updateRole(u.id, e.target.value as 'user' | 'teacher' | 'admin')}
                  className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs"
                >
                  <option value="user">User</option>
                  <option value="teacher">Teacher</option>
                  <option value="admin">Admin</option>
                </select>
                <Button size="sm" variant="outline" onClick={() => generateResetLink(u.id)}>
                  <KeyRound className="mr-1 h-3.5 w-3.5" />
                  <Copy className="mr-1 h-3 w-3" /> Reset Link
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
