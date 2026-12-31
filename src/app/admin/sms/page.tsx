'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  List,
  RefreshCw,
  Save,
  Send,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface SmsTemplate {
  id: string;
  key: string;
  name: string;
  body: string;
  availableVariables: string[];
  isActive: boolean;
}

interface SmsLog {
  id: string;
  phoneNumber: string;
  message: string;
  templateKey: string | null;
  status: string;
  recipientCount: number;
  totalCost: string;
  createdAt: string;
}

interface CourseTree {
  id: string;
  name: string;
  batches: Array<{ id: string; name: string }>;
}

interface StudentRecipient {
  id: string;
  name: string;
  parent: { name: string; phone: string };
  enrollments: Array<{ courseId: string; batchId: string; courseName: string; batchName: string }>;
}

export default function AdminSmsPage() {
  const [tab, setTab] = useState<'logs' | 'compose' | 'templates'>('logs');
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [logs, setLogs] = useState<SmsLog[]>([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [balance, setBalance] = useState<string | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);

  // Compose state
  const [courses, setCourses] = useState<CourseTree[]>([]);
  const [students, setStudents] = useState<StudentRecipient[]>([]);
  const [recipientMode, setRecipientMode] = useState<'batch' | 'individual' | 'manual'>('batch');
  const [selectedPhones, setSelectedPhones] = useState<string[]>([]);
  const [manualInput, setManualInput] = useState('');
  const [searchInd, setSearchInd] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [composeFeedback, setComposeFeedback] = useState<FeedbackState | null>(null);

  // Template editing drafts
  const [tplDrafts, setTplDrafts] = useState<Record<string, { body: string; isActive: boolean }>>({});

  const load = useCallback(async () => {
    const [smsRes, cRes, sRes] = await Promise.all([
      fetch('/api/admin/sms'),
      fetch('/api/courses?all=true'),
      fetch('/api/admin/students'),
    ]);
    if (smsRes.ok) {
      const d = await smsRes.json();
      const tpls: SmsTemplate[] = d.templates ?? [];
      setTemplates(tpls);
      const drafts: Record<string, { body: string; isActive: boolean }> = {};
      for (const t of tpls) drafts[t.id] = { body: t.body, isActive: t.isActive };
      setTplDrafts(drafts);
      setLogs(d.logs ?? []);
      setTotalSpent(d.totalSpent ?? 0);
    }
    if (cRes.ok) {
      const cd = await cRes.json();
      setCourses(cd.courses ?? []);
    }
    if (sRes.ok) {
      const sd = await sRes.json();
      setStudents(sd.students ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const checkBalance = async () => {
    setBalanceLoading(true);
    try {
      const res = await fetch('/api/admin/sms/balance');
      const d = await res.json();
      setBalance(d.configured ? (d.balance || 'Unavailable') : 'Not configured');
    } finally {
      setBalanceLoading(false);
    }
  };

  const togglePhone = (phone: string) => {
    setSelectedPhones((prev) =>
      prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone]
    );
  };

  const addBatchPhones = (batchId: string) => {
    const phones = students
      .filter((s) => s.enrollments.some((e) => e.batchId === batchId))
      .map((s) => s.parent.phone);
    setSelectedPhones((prev) => Array.from(new Set([...prev, ...phones])));
  };

  const addCoursePhones = (courseId: string) => {
    const phones = students
      .filter((s) => s.enrollments.some((e) => e.courseId === courseId))
      .map((s) => s.parent.phone);
    setSelectedPhones((prev) => Array.from(new Set([...prev, ...phones])));
  };

  const addManualPhones = () => {
    const parsed = manualInput
      .split(/[,\s\n]+/)
      .map((p) => p.replace(/\D/g, ''))
      .filter((p) => /^01[3-9]\d{8}$/.test(p));
    if (parsed.length === 0) {
      toast.error('Enter valid 11-digit BD phone number(s).');
      return;
    }
    setSelectedPhones((prev) => Array.from(new Set([...prev, ...parsed])));
    setManualInput('');
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposeFeedback(null);
    if (selectedPhones.length === 0 || !message.trim()) {
      setComposeFeedback({ type: 'error', message: 'Select recipients and enter a message.' });
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/admin/sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phones: selectedPhones, message: message.trim() }),
      });
      const d = await res.json();
      if (d.success || d.status === 'disabled') {
        setComposeFeedback({
          type: 'success',
          message: d.status === 'disabled' ? 'SMS logged (gateway disabled in dev).' : 'SMS sent successfully.',
        });
        setSelectedPhones([]);
        setMessage('');
        void load();
      } else {
        setComposeFeedback({ type: 'error', message: d.error || 'Could not send SMS.' });
      }
    } finally {
      setSending(false);
    }
  };

  const saveTemplate = async (tpl: SmsTemplate) => {
    const draft = tplDrafts[tpl.id];
    if (!draft) return;
    const res = await fetch('/api/admin/sms', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: tpl.id, body: draft.body, isActive: draft.isActive }),
    });
    if (res.ok) {
      toast.success(`Saved "${tpl.name}".`);
      void load();
    } else {
      toast.error('Could not save template.');
    }
  };

  const isUnicode = /[^\x00-\x7F]/.test(message);
  const segLimit = isUnicode ? 70 : 160;
  const estSegments = message.length === 0 ? 0 : Math.ceil(message.length / segLimit);
  const estCost = selectedPhones.length * estSegments * 0.36;

  return (
    <div className="space-y-5">
      {/* Header Tabs + Balance */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full bg-[var(--tp-surface)] p-1 shadow-sm">
          {[
            { id: 'logs' as const, label: 'SMS Logs', icon: List },
            { id: 'compose' as const, label: 'Compose', icon: Send },
            { id: 'templates' as const, label: 'Templates', icon: FileText },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors',
                  tab === item.id
                    ? 'bg-[var(--tp-cta)] text-white'
                    : 'text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]'
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="course" className="tabular-nums">Spent: ৳{totalSpent.toFixed(2)}</Badge>
          <Button variant="outline" size="sm" className="rounded-full text-xs" onClick={checkBalance} disabled={balanceLoading}>
            <Wallet className="mr-1.5 h-3.5 w-3.5" />
            {balance ? `Balance: ${balance}` : 'Check GreenWeb Balance'}
            <RefreshCw className={`ml-1.5 h-3 w-3 ${balanceLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* LOGS TAB */}
      {tab === 'logs' && (
        <div className="tp-surface-card overflow-hidden rounded-3xl">
          <div className="p-4 border-b border-slate-200/70 dark:border-slate-800/80 text-xs text-[var(--tp-ink-muted)]">
            Showing latest {logs.length} SMS logs (passwords masked as ********)
          </div>
          <div className="divide-y divide-slate-200/50 dark:divide-slate-800/60">
            {logs.length === 0 ? (
              <p className="p-10 text-center text-sm text-[var(--tp-ink-muted)]">No SMS logs yet.</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 text-xs">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[var(--tp-ink)]">{l.phoneNumber}</span>
                      {l.templateKey && <Badge variant="secondary" className="text-[10px]">{l.templateKey}</Badge>}
                      <span className="text-[var(--tp-ink-muted)]">{new Date(l.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-[var(--tp-ink-muted)]">{l.message}</p>
                  </div>
                  <Badge className="capitalize" variant={l.status === 'sent' ? 'success' : 'secondary'}>
                    {l.status}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* COMPOSE TAB (3 Modes matching old app!) */}
      {tab === 'compose' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="tp-surface-card rounded-3xl p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-[var(--tp-ink)]">Select Recipients</h3>
            <div className="grid grid-cols-3 gap-1 rounded-full bg-[var(--tp-surface-subtle)] p-1 text-xs font-bold">
              {[
                { id: 'batch' as const, label: 'Course / Batch' },
                { id: 'individual' as const, label: 'Individual' },
                { id: 'manual' as const, label: 'Manual' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setRecipientMode(m.id)}
                  className={cn(
                    'rounded-full py-1.5 transition-colors',
                    recipientMode === m.id ? 'bg-[var(--tp-cta)] text-white' : 'text-[var(--tp-ink-muted)]'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {recipientMode === 'batch' && (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {courses.map((c) => (
                  <div key={c.id} className="rounded-2xl bg-[var(--tp-surface-subtle)] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{c.name}</span>
                      <button type="button" onClick={() => addCoursePhones(c.id)} className="text-[var(--tp-cta)] hover:underline">
                        Select All in Course
                      </button>
                    </div>
                    <div className="space-y-1 pl-2">
                      {c.batches.map((b) => (
                        <div key={b.id} className="flex items-center justify-between text-xs">
                          <span className="text-[var(--tp-ink-muted)]">{b.name}</span>
                          <button type="button" onClick={() => addBatchPhones(b.id)} className="font-semibold text-[var(--tp-course-accent)] hover:underline">
                            + Add Batch
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {recipientMode === 'individual' && (
              <div className="space-y-3">
                <Input
                  value={searchInd}
                  onChange={(e) => setSearchInd(e.target.value)}
                  placeholder="Search student or parent phone..."
                />
                <div className="space-y-1.5 max-h-80 overflow-y-auto">
                  {students
                    .filter((s) =>
                      `${s.name} ${s.parent.name} ${s.parent.phone}`
                        .toLowerCase()
                        .includes(searchInd.trim().toLowerCase())
                    )
                    .map((s) => {
                      const active = selectedPhones.includes(s.parent.phone);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => togglePhone(s.parent.phone)}
                          className={cn(
                            'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors',
                            active ? 'bg-[var(--tp-cta-soft)] text-[var(--tp-cta)]' : 'bg-[var(--tp-surface-subtle)]'
                          )}
                        >
                          <span>
                            <strong>{s.name}</strong> ({s.parent.name})
                          </span>
                          <span className="font-mono">{s.parent.phone}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {recipientMode === 'manual' && (
              <div className="flex gap-2">
                <Input
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="017..., 018... (comma-separated)"
                />
                <Button type="button" onClick={addManualPhones} className="rounded-full">Add</Button>
              </div>
            )}
          </div>

          <div className="space-y-5">
            <div className="tp-surface-card rounded-3xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[var(--tp-ink)]">
                  Selected Recipients ({selectedPhones.length})
                </h3>
                {selectedPhones.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedPhones([])}
                    className="text-xs font-semibold text-red-500"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {selectedPhones.length === 0 ? (
                  <p className="text-xs text-[var(--tp-ink-muted)]">No recipients selected yet.</p>
                ) : (
                  selectedPhones.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePhone(p)}
                      className="rounded-full bg-[var(--tp-surface-subtle)] px-2.5 py-0.5 font-mono text-[11px] hover:bg-red-500/15"
                    >
                      {p} ×
                    </button>
                  ))
                )}
              </div>
            </div>

            <form noValidate onSubmit={handleSend} className="tp-surface-card rounded-3xl p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--tp-ink)]">Message Body</h3>
              <InlineFeedback status={composeFeedback} />
              <div className="rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                Keep SMS concise and include <strong>Tumio Parbe</strong>. Standard Bangla uses Unicode (70 chars/SMS); English uses GSM-7 (160 chars/SMS).
              </div>
              <Textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type your SMS message..."
                required
              />
              <div className="flex items-center justify-between text-xs text-[var(--tp-ink-muted)]">
                <span>{message.length} chars • {isUnicode ? 'Unicode' : 'GSM-7'} • {estSegments} seg/user</span>
                <span className="font-bold tabular-nums text-[var(--tp-ink)]">Est. ৳{estCost.toFixed(2)}</span>
              </div>
              <Button type="submit" disabled={sending || selectedPhones.length === 0} className="w-full rounded-full font-bold">
                <Send className="mr-2 h-4 w-4" />
                Send to {selectedPhones.length} Recipient(s)
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* EDITABLE TEMPLATES TAB */}
      {tab === 'templates' && (
        <div className="space-y-4">
          {templates.map((tpl) => {
            const draft = tplDrafts[tpl.id] || { body: tpl.body, isActive: tpl.isActive };
            return (
              <div key={tpl.id} className="tp-surface-card rounded-3xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-[var(--tp-ink)]">{tpl.name}</p>
                    <p className="font-mono text-[11px] text-[var(--tp-ink-muted)]">
                      Key: {tpl.key} • Vars: {(tpl.availableVariables || []).map((v) => `{${v}}`).join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={draft.isActive}
                      onCheckedChange={(v) =>
                        setTplDrafts((prev) => ({ ...prev, [tpl.id]: { ...draft, isActive: v } }))
                      }
                    />
                    <Button size="sm" className="rounded-full" onClick={() => saveTemplate(tpl)}>
                      <Save className="mr-1.5 h-3.5 w-3.5" /> Save
                    </Button>
                  </div>
                </div>
                <Textarea
                  rows={4}
                  value={draft.body}
                  onChange={(e) =>
                    setTplDrafts((prev) => ({ ...prev, [tpl.id]: { ...draft, body: e.target.value } }))
                  }
                  className="font-mono text-xs"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
