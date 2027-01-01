'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';

interface TeacherBatch {
  id: string;
  courseId: string;
  name: string;
  courseName: string;
}

export default function TeacherAnnouncementsPage() {
  const [batches, setBatches] = useState<TeacherBatch[]>([]);
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/teacher/batches');
    if (res.ok) {
      const d = await res.json();
      const list: TeacherBatch[] = d.batches ?? [];
      setBatches(list);
      if (list[0]) setBatchId(list[0].id);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const target = batches.find((b) => b.id === batchId);
    if (!target) {
      setFeedback({ type: 'error', message: 'Please select a batch.' });
      return;
    }
    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Title is required.' });
      return;
    }
    setPosting(true);
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: target.courseId,
          batchId: target.id,
          title: title.trim(),
          body: body.trim(),
        }),
      });
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Announcement posted to batch.' });
        setTitle('');
        setBody('');
      } else {
        const d = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: d.error || 'Could not post announcement.' });
      }
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="tp-surface-card rounded-3xl p-6 max-w-2xl space-y-4">
      <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--tp-ink)]">
        <Bell className="h-5 w-5 text-emerald-600" /> Post Batch Announcement
      </h2>
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <Label>Batch *</Label>
          <CustomSelect
            value={batchId}
            onChange={setBatchId}
            placeholder="Select batch..."
            options={batches.map((b) => ({
              value: b.id,
              label: `${b.courseName} — ${b.name}`,
            }))}
          />
        </div>
        <div className="space-y-1">
          <Label>Title *</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Tomorrow's Class Practice Note" required />
        </div>
        <div className="space-y-1">
          <Label>Message (Optional)</Label>
          <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write notice for this batch..." />
        </div>
        <InlineFeedback status={feedback} />
        <Button type="submit" disabled={posting || !batchId || !title.trim()} className="rounded-full bg-emerald-600 text-white shadow-md shadow-emerald-500/25 hover:bg-emerald-700 font-bold px-7">
          {posting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
          Publish Notice
        </Button>
      </form>
    </div>
  );
}
