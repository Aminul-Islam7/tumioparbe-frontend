'use client';

import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';

export default function AdminSettingsPage() {
  const [orgName, setOrgName] = useState('Tumio Parbe');
  const [supportWhatsapp, setSupportWhatsapp] = useState('+880 1841-257770');
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [smsRateBdt, setSmsRateBdt] = useState('0.36');
  const [defaultMaxDevices, setDefaultMaxDevices] = useState('2');
  const [metaPixelId, setMetaPixelId] = useState('');
  const [gaId, setGaId] = useState('');

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setOrgName(d.settings.organizationName || 'Tumio Parbe');
          setSupportWhatsapp(d.settings.supportWhatsapp || '+880 1841-257770');
          setSmsEnabled(Boolean(d.settings.smsEnabled));
          setSmsRateBdt(String(d.settings.smsRateBdt || '0.36'));
          setDefaultMaxDevices(String(d.settings.defaultMaxDevices || 2));
          setMetaPixelId(d.settings.metaPixelId || '');
          setGaId(d.settings.googleAnalyticsId || '');
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationName: orgName,
        supportWhatsapp,
        smsEnabled,
        smsRateBdt: Number(smsRateBdt),
        defaultMaxDevices: Number(defaultMaxDevices),
        metaPixelId: metaPixelId || null,
        googleAnalyticsId: gaId || null,
      }),
    });
    if (res.ok) {
      toast.success('System settings saved.');
    } else {
      toast.error('Could not save settings.');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">System Settings & Analytics</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">General, SMS, Device Limit & Ad Tracking</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4 max-w-xl">
            <div className="space-y-1">
              <Label>Organization Name</Label>
              <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Support WhatsApp Display</Label>
              <Input value={supportWhatsapp} onChange={(e) => setSupportWhatsapp(e.target.value)} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border p-3">
              <span className="text-sm font-medium">Enable Greenweb SMS Gateway</span>
              <Switch checked={smsEnabled} onCheckedChange={setSmsEnabled} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>SMS Rate (BDT / unit)</Label>
                <Input type="number" step="0.01" value={smsRateBdt} onChange={(e) => setSmsRateBdt(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Default Max Devices (Parents)</Label>
                <Input type="number" min={1} max={20} value={defaultMaxDevices} onChange={(e) => setDefaultMaxDevices(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Meta Pixel ID (Optional)</Label>
                <Input value={metaPixelId} onChange={(e) => setMetaPixelId(e.target.value)} placeholder="1234567890" />
              </div>
              <div className="space-y-1">
                <Label>Google Analytics 4 ID (Optional)</Label>
                <Input value={gaId} onChange={(e) => setGaId(e.target.value)} placeholder="G-XXXXXXXXXX" />
              </div>
            </div>
            <Button type="submit">
              <Save className="mr-1.5 h-4 w-4" /> Save Settings
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
