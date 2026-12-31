'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';

interface ActivityRow {
  id: string;
  actionType: string;
  severity: 'critical' | 'standard';
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
  actorName: string | null;
  actorPhone: string | null;
}

export default function AdminActivityPage() {
  const [logs, setLogs] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [severity, setSeverity] = useState('all');
  const [pruneOpen, setPruneOpen] = useState(false);
  const [pruning, setPruning] = useState(false);
  const [pruneError, setPruneError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (severity !== 'all') sp.set('severity', severity);
      const res = await fetch(`/api/admin/activity?${sp.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setLogs(d.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, severity]);

  useEffect(() => {
    const id = setTimeout(() => void load(), 200);
    return () => clearTimeout(id);
  }, [load]);

  const confirmPrune = async () => {
    setPruning(true);
    setPruneError(null);
    try {
      const res = await fetch('/api/admin/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ olderThanDays: 90 }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(`Pruned ${d.prunedCount} old standard log(s).`);
        setPruneOpen(false);
        void load();
      } else {
        setPruneError(d.error || 'Could not prune logs.');
      }
    } finally {
      setPruning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="tp-surface-card rounded-3xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search action, actor, entity..."
            className="h-10 rounded-full border-transparent bg-[var(--tp-surface-subtle)] pl-10"
          />
        </div>
        <CustomSelect
          size="sm"
          className="w-40"
          triggerClassName="h-10 rounded-full"
          value={severity}
          onChange={setSeverity}
          options={[
            { value: 'all', label: 'All Severities' },
            { value: 'critical', label: 'Critical' },
            { value: 'standard', label: 'Standard' },
          ]}
        />
        <Button
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={() => {
            setPruneError(null);
            setPruneOpen(true);
          }}
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Prune &gt;90d Standard
        </Button>
      </div>

      <div className="tp-surface-card overflow-hidden rounded-3xl">
        {loading ? (
          <div className="p-5"><TableSkeleton rows={6} /></div>
        ) : logs.length === 0 ? (
          <p className="p-10 text-center text-sm text-[var(--tp-ink-muted)]">No activity logs found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[var(--tp-surface-subtle)] text-left text-[11px] font-bold uppercase tracking-wider text-[var(--tp-ink-muted)]">
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/60">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-[var(--tp-surface-subtle)]/50">
                    <td className="px-4 py-3 whitespace-nowrap text-[var(--tp-ink-muted)]">
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Activity className="h-3.5 w-3.5 text-[var(--tp-cta)]" />
                        <span className="font-mono font-semibold text-[var(--tp-ink)]">{l.actionType}</span>
                        <Badge variant={l.severity === 'critical' ? 'warning' : 'secondary'} className="text-[10px]">
                          {l.severity}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--tp-ink)]">{l.actorName || 'System'}</p>
                      {l.actorPhone && <p className="text-[var(--tp-ink-muted)]">{l.actorPhone}</p>}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--tp-ink-muted)] max-w-xs truncate">
                      {JSON.stringify(l.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pruneOpen}
        onOpenChange={(open) => {
          if (!open) {
            setPruneOpen(false);
            setPruneError(null);
          }
        }}
        title="Prune Old Activity Logs"
        description="Permanently delete standard (non-critical) activity logs older than 90 days? Critical security logs will be preserved."
        confirmLabel="Prune Logs"
        variant="warning"
        loading={pruning}
        error={pruneError}
        onConfirm={confirmPrune}
      />
    </div>
  );
}
