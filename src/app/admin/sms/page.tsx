'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface SmsTemplate {
  id: string;
  key: string;
  name: string;
  body: string;
  isActive: boolean;
}

interface SmsLog {
  id: string;
  phoneNumber: string;
  message: string;
  status: string;
  totalCost: string;
  createdAt: string;
}

export default function AdminSmsPage() {
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [logs, setLogs] = useState<SmsLog[]>([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [phones, setPhones] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/sms');
    if (res.ok) {
      const d = await res.json();
      setTemplates(d.templates ?? []);
      setLogs(d.logs ?? []);
      setTotalSpent(d.totalSpent ?? 0);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = phones
      .split(/[,\n\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch('/api/admin/sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phones: list, message }),
    });
    const d = await res.json();
    if (d.success) {
      toast.success('SMS sent!');
      setPhones('');
      setMessage('');
      void load();
    } else {
      toast.error(d.error || 'Could not send SMS.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">SMS Center (Greenweb BD)</h1>
        <Badge variant="course">Logged Spend: ৳{totalSpent.toFixed(2)}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Send Custom / Bulk SMS</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSend} className="space-y-3">
            <Input
              value={phones}
              onChange={(e) => setPhones(e.target.value)}
              placeholder="Phone numbers (comma-separated, e.g. 017..., 018...)"
              required
            />
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Message text..."
              required
            />
            <Button type="submit">
              <Send className="mr-1.5 h-4 w-4" /> Send SMS
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">SMS Templates ({templates.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {templates.map((tpl) => (
            <div key={tpl.id} className="rounded-xl border border-border p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold">{tpl.name}</span>
                <span className="font-mono text-muted-foreground">{tpl.key}</span>
              </div>
              <p className="text-muted-foreground">{tpl.body}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent SMS Logs (Passwords Masked as ********)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {logs.slice(0, 20).map((l) => (
            <div key={l.id} className="flex items-start justify-between gap-3 border-b border-border/60 pb-2 text-xs last:border-0">
              <div>
                <p className="font-mono font-semibold">{l.phoneNumber}</p>
                <p className="text-muted-foreground">{l.message}</p>
              </div>
              <Badge variant={l.status === 'sent' ? 'live' : 'secondary'}>{l.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
