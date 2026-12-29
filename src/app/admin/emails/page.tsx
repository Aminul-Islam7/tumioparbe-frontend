'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';

interface EmailSetting {
  id: string;
  emailType: string;
  name: string;
  isEnabled: boolean;
  subjectTemplate: string;
}

export default function AdminEmailsPage() {
  const [settings, setSettings] = useState<EmailSetting[]>([]);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/emails');
    if (res.ok) {
      const d = await res.json();
      setSettings(d.settings ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (s: EmailSetting, next: boolean) => {
    const res = await fetch('/api/admin/emails', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s.id, isEnabled: next }),
    });
    if (res.ok) {
      toast.success(`${s.name} ${next ? 'enabled' : 'disabled'}.`);
      void load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Email Notification Toggles (Resend)</h1>
        <p className="text-xs text-muted-foreground">
          Control which transactional emails are sent via Resend (free tier: 100/day). All emails include the unverified-email WhatsApp disclaimer footer.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Transactional Email Types</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {settings.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-4 rounded-xl border border-border px-4 py-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold">{s.name}</p>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {s.emailType}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{s.subjectTemplate}</p>
              </div>
              <Switch checked={s.isEnabled} onCheckedChange={(v) => toggle(s, v)} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
