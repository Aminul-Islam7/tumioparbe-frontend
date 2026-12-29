'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface CouponRow {
  id: string;
  code: string;
  scopeType: string;
  admissionFeeDiscount: string;
  tuitionFeeDiscount: string;
  firstCycleDiscount: string;
  annualFeeDiscount: string;
  isPublic: boolean;
  isActive: boolean;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [code, setCode] = useState('');
  const [admDisc, setAdmDisc] = useState('0');
  const [tuiDisc, setTuiDisc] = useState('0');
  const [annualDisc, setAnnualDisc] = useState('0');
  const [offerMessage, setOfferMessage] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/coupons');
    if (res.ok) {
      const d = await res.json();
      setCoupons(d.coupons ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        offerMessage,
        scopeType: 'all',
        isPublic: true,
        admissionFeeDiscount: Number(admDisc),
        tuitionFeeDiscount: Number(tuiDisc),
        firstCycleDiscount: 0,
        annualFeeDiscount: Number(annualDisc),
        isActive: true,
      }),
    });
    if (res.ok) {
      toast.success('Coupon created.');
      setCode('');
      setOfferMessage('');
      void load();
    } else {
      toast.error('Failed to create coupon.');
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/coupons?id=${id}`, { method: 'DELETE' });
    void load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Coupons & Discounts</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Coupon (supports Annual Platform & Session Fee discount)</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <div className="space-y-1">
              <Label>Code</Label>
              <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SAVE200" required />
            </div>
            <div className="space-y-1">
              <Label>Admission Off (৳)</Label>
              <Input type="number" value={admDisc} onChange={(e) => setAdmDisc(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Tuition Off (৳)</Label>
              <Input type="number" value={tuiDisc} onChange={(e) => setTuiDisc(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Annual Fee Off (৳)</Label>
              <Input type="number" value={annualDisc} onChange={(e) => setAnnualDisc(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full">
                <Plus className="mr-1.5 h-4 w-4" /> Create
              </Button>
            </div>
            <div className="sm:col-span-5">
              <Input value={offerMessage} onChange={(e) => setOfferMessage(e.target.value)} placeholder="Public offer banner text (optional)" />
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2.5">
        {coupons.map((c) => (
          <Card key={c.id}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">{c.code}</span>
                  <Badge variant="course">{c.scopeType}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Admission -৳{c.admissionFeeDiscount} • Tuition -৳{c.tuitionFeeDiscount} • Annual Fee -৳{c.annualFeeDiscount}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => handleDelete(c.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
