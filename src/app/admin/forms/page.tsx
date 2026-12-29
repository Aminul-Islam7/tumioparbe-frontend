'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';

interface FormRow {
  id: string;
  slug: string;
  title: string;
  formType: string;
  isPaid: boolean;
  feeAmount: string;
  ticketingEnabled: boolean;
}

export default function AdminFormsPage() {
  const [forms, setForms] = useState<FormRow[]>([]);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [isPaid, setIsPaid] = useState(false);
  const [feeAmount, setFeeAmount] = useState('0');
  const [ticketingEnabled, setTicketingEnabled] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch('/api/forms');
    const data = await res.json();
    setForms(data.forms ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/forms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: slug.trim().toLowerCase(),
        title: title.trim(),
        formType: 'event',
        authMode: 'public',
        isPaid,
        feeAmount: Number(feeAmount),
        ticketingEnabled,
        fields: [
          { fieldKey: 'age', label: 'Participant Age', fieldType: 'number', isRequired: true },
          { fieldKey: 'note', label: 'Additional Notes', fieldType: 'long_text', isRequired: false },
        ],
      }),
    });
    if (res.ok) {
      toast.success('Form created!');
      setSlug('');
      setTitle('');
      void load();
    } else {
      toast.error('Could not create form.');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Forms, Events & Workshops</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Create Event / Form</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Slug</Label>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="poetry-fest-2027" required />
            </div>
            <div className="space-y-1">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Winter Poetry Festival" required />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={isPaid} onCheckedChange={setIsPaid} />
              <span className="text-xs font-medium">Paid Event</span>
              {isPaid && (
                <Input
                  type="number"
                  value={feeAmount}
                  onChange={(e) => setFeeAmount(e.target.value)}
                  className="w-28 h-8"
                  placeholder="Fee ৳"
                />
              )}
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={ticketingEnabled} onCheckedChange={setTicketingEnabled} />
              <span className="text-xs font-medium">Generate QR Tickets</span>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit">
                <Plus className="mr-1.5 h-4 w-4" /> Create Form
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2.5">
        {forms.map((f) => (
          <Card key={f.id}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold">{f.title}</p>
                  {f.isPaid && <Badge variant="warning">৳{f.feeAmount}</Badge>}
                  {f.ticketingEnabled && <Badge variant="live">QR Tickets</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">/forms/{f.slug}</p>
              </div>
              <Link href={`/forms/${f.slug}`} target="_blank">
                <Button size="sm" variant="outline">
                  <ExternalLink className="mr-1 h-3.5 w-3.5" /> Open
                </Button>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
