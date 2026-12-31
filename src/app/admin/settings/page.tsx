'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Unplug,
  Video,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { InlineFeedback, type FeedbackState } from '@/components/ui/inline-feedback';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';

interface MeetStatus {
  oauthAppConfigured: boolean;
  connected: boolean;
  source: 'database' | 'env' | 'none';
  status: 'connected' | 'expired' | 'disconnected';
  connectedEmail: string | null;
  lastError: string | null;
  updatedAt: string | null;
  redirectUri: string;
}

function AdminSettingsInner() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [orgName, setOrgName] = useState('Tumio Parbe');
  const [supportWhatsapp, setSupportWhatsapp] = useState('+880 1841-257770');
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [smsRateBdt, setSmsRateBdt] = useState('0.36');
  const [defaultMaxDevices, setDefaultMaxDevices] = useState('2');
  const [maxResourceUploadSizeMb, setMaxResourceUploadSizeMb] = useState('5');
  const [metaPixelId, setMetaPixelId] = useState('');
  const [gaId, setGaId] = useState('');

  const [meetStatus, setMeetStatus] = useState<MeetStatus | null>(null);
  const [loadingMeet, setLoadingMeet] = useState(true);
  const [disconnecting, setDisconnecting] = useState(false);
  const [smsBalance, setSmsBalance] = useState<string | null>(null);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<FeedbackState | null>(null);

  const checkSmsBalance = async () => {
    setLoadingBalance(true);
    try {
      const res = await fetch('/api/admin/sms/balance');
      const d = await res.json();
      setSmsBalance(d.configured ? (d.balance || 'Unavailable') : 'Not configured');
    } finally {
      setLoadingBalance(false);
    }
  };

  const loadMeetStatus = useCallback(async () => {
    setLoadingMeet(true);
    try {
      const res = await fetch('/api/admin/meet/status');
      if (res.ok) {
        const data = await res.json();
        setMeetStatus(data);
      }
    } finally {
      setLoadingMeet(false);
    }
  }, []);

  useEffect(() => {
    const meetParam = searchParams.get('meet');
    const reason = searchParams.get('reason');
    if (meetParam === 'connected') {
      toast.success('Google Meet connected and refresh token saved to Neon PostgreSQL!');
      router.replace('/admin/settings');
    } else if (meetParam === 'error') {
      toast.error(reason || 'Could not connect Google Meet.');
      router.replace('/admin/settings');
    }
  }, [searchParams, router]);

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
          setMaxResourceUploadSizeMb(String(d.settings.maxResourceUploadSizeMb ?? 5));
          setMetaPixelId(d.settings.metaPixelId || '');
          setGaId(d.settings.googleAnalyticsId || '');
        }
      });
    loadMeetStatus();
  }, [loadMeetStatus]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsFeedback(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationName: orgName,
        supportWhatsapp,
        smsEnabled,
        smsRateBdt: Number(smsRateBdt),
        defaultMaxDevices: Number(defaultMaxDevices),
        maxResourceUploadSizeMb: Number(maxResourceUploadSizeMb),
        metaPixelId: metaPixelId || null,
        googleAnalyticsId: gaId || null,
      }),
    });
    if (res.ok) {
      setSettingsFeedback({ type: 'success', message: 'System settings saved.' });
    } else {
      setSettingsFeedback({ type: 'error', message: 'Could not save settings.' });
    }
  };

  const handleDisconnectMeet = async () => {
    setDisconnecting(true);
    try {
      const res = await fetch('/api/admin/meet/disconnect', { method: 'POST' });
      if (res.ok) {
        toast.success('Google Meet disconnected.');
        await loadMeetStatus();
      } else {
        toast.error('Could not disconnect Google Meet.');
      }
    } finally {
      setDisconnecting(false);
    }
  };

  const copyRedirectUri = () => {
    if (!meetStatus?.redirectUri) return;
    navigator.clipboard.writeText(meetStatus.redirectUri);
    toast.success('Redirect URI copied! Add it to Google Cloud Console → Authorized redirect URIs.');
  };

  return (
    <div className="space-y-6">
      {/* GreenWeb SMS Balance Card (restored from old Settings page) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base">GreenWeb SMS Balance</CardTitle>
              <CardDescription>Check live credit balance for your SMS gateway</CardDescription>
            </div>
          </div>
          <Button variant="outline" size="sm" className="rounded-full" onClick={checkSmsBalance} disabled={loadingBalance}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loadingBalance ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-extrabold tabular-nums text-[var(--tp-ink)]">
            {smsBalance ?? 'Click refresh to load'}
          </p>
        </CardContent>
      </Card>

      {/* One-Click Google Meet OAuth Integration Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Video className="h-4 w-4" />
              </div>
              <CardTitle className="text-base">Google Meet Automatic Classrooms</CardTitle>
            </div>
            <CardDescription>
              Connect your host Google account once to store the OAuth refresh token directly in
              PostgreSQL—no OAuth Playground or manual Vercel env updates needed.
            </CardDescription>
          </div>

          {!loadingMeet && meetStatus && (
            <div className="shrink-0">
              {meetStatus.connected ? (
                <Badge className="rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                  {meetStatus.source === 'database'
                    ? 'Connected (Database)'
                    : 'Connected (Env Var)'}
                </Badge>
              ) : meetStatus.status === 'expired' ? (
                <Badge className="rounded-full bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/70 dark:text-amber-300">
                  <AlertTriangle className="mr-1.5 h-3.5 w-3.5" />
                  Token Expired — Reconnect
                </Badge>
              ) : (
                <Badge variant="secondary" className="rounded-full">
                  Not Connected
                </Badge>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {loadingMeet ? (
            <div className="flex items-center gap-2 text-sm text-[var(--tp-ink-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking Google Meet connection...
            </div>
          ) : meetStatus ? (
            <>
              {!meetStatus.oauthAppConfigured && (
                <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  Set <code className="font-mono font-semibold">GOOGLE_CLIENT_ID</code> and{' '}
                  <code className="font-mono font-semibold">GOOGLE_CLIENT_SECRET</code> in your{' '}
                  <code className="font-mono">.env.local</code> / Vercel environment variables first.
                </div>
              )}

              {meetStatus.lastError && (
                <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
                  <strong>Last token error:</strong> {meetStatus.lastError}
                </div>
              )}

              {meetStatus.connectedEmail && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-[var(--tp-surface-subtle)] px-4 py-3 text-sm">
                  <span className="text-[var(--tp-ink-muted)]">Host Account:</span>
                  <span className="font-semibold text-[var(--tp-ink)]">
                    {meetStatus.connectedEmail}
                  </span>
                  {meetStatus.updatedAt && (
                    <span className="text-xs text-[var(--tp-ink-muted)]">
                      (Updated {new Date(meetStatus.updatedAt).toLocaleString()})
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-[var(--tp-ink-muted)]">
                  Authorized Redirect URI (Add in Google Cloud Console)
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={meetStatus.redirectUri}
                    className="font-mono text-xs bg-[var(--tp-surface-subtle)]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={copyRedirectUri}
                    className="shrink-0 rounded-full"
                  >
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    Copy
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a href="/api/admin/meet/connect">
                  <Button
                    type="button"
                    disabled={!meetStatus.oauthAppConfigured}
                    className="rounded-full font-bold"
                  >
                    {meetStatus.connected ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Reconnect Google Meet
                      </>
                    ) : (
                      <>
                        <Link2 className="mr-2 h-4 w-4" />
                        Connect Google Meet
                      </>
                    )}
                  </Button>
                </a>

                {meetStatus.source === 'database' && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDisconnectMeet}
                    disabled={disconnecting}
                    className="rounded-full"
                  >
                    {disconnecting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Unplug className="mr-2 h-4 w-4" />
                    )}
                    Disconnect
                  </Button>
                )}
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      {/* General Settings Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">General, SMS, Device Limit &amp; Ad Tracking</CardTitle>
        </CardHeader>
        <CardContent>
          <form noValidate onSubmit={handleSave} className="space-y-4 max-w-xl">
            <InlineFeedback status={settingsFeedback} />
            <div className="space-y-1">
              <Label>Organization Name</Label>
              <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Support WhatsApp Display</Label>
              <Input value={supportWhatsapp} onChange={(e) => setSupportWhatsapp(e.target.value)} />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[var(--tp-surface-subtle)] p-3.5">
              <span className="text-sm font-medium">Enable Greenweb SMS Gateway</span>
              <Switch checked={smsEnabled} onCheckedChange={setSmsEnabled} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>SMS Rate (BDT / unit)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={smsRateBdt}
                  onChange={(e) => setSmsRateBdt(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Default Max Devices (Parents)</Label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={defaultMaxDevices}
                  onChange={(e) => setDefaultMaxDevices(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Max Resource File Size (MB)</Label>
              <Input
                type="number"
                min={1}
                max={200}
                value={maxResourceUploadSizeMb}
                onChange={(e) => setMaxResourceUploadSizeMb(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Default upload size limit per file for teacher/admin resources.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Meta Pixel ID (Optional)</Label>
                <Input
                  value={metaPixelId}
                  onChange={(e) => setMetaPixelId(e.target.value)}
                  placeholder="1234567890"
                />
              </div>
              <div className="space-y-1">
                <Label>Google Analytics 4 ID (Optional)</Label>
                <Input
                  value={gaId}
                  onChange={(e) => setGaId(e.target.value)}
                  placeholder="G-XXXXXXXXXX"
                />
              </div>
            </div>
            <Button type="submit" className="rounded-full font-bold">
              <Save className="mr-1.5 h-4 w-4" /> Save Settings
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[var(--tp-ink-muted)]">Loading...</div>}>
      <AdminSettingsInner />
    </Suspense>
  );
}
