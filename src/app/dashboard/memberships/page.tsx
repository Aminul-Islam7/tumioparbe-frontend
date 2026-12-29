'use client';

import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, CreditCard, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';

interface Plan {
  id: string;
  slug: string;
  name: string;
  nameBn: string | null;
  description: string | null;
  descriptionBn: string | null;
  fee: string;
  allowanceDays: number;
  benefits: string[];
}

interface Sub {
  id: string;
  planId: string;
  accessEndsAt: string;
  isActive: boolean;
}

export default function MembershipsPage() {
  const { t, locale } = useI18n();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingPlanId, setPayingPlanId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/memberships')
      .then((r) => r.json())
      .then((d) => {
        setPlans(d.plans ?? []);
        setSubs(d.subscriptions ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubscribe = async (planId: string) => {
    setPayingPlanId(planId);
    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose: 'membership', planId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t.common.errorGeneric);
        return;
      }
      if (data.freeCheckout && data.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else if (data.bkashURL) {
        window.location.href = data.bkashURL;
      }
    } finally {
      setPayingPlanId(null);
    }
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div>
        <Badge variant="membership" className="mb-2">
          <Award className="mr-1 h-3 w-3" /> {t.nav.memberships}
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight">
          {locale === 'bn' ? 'ক্লাব ও মেম্বারশিপ' : 'Clubs & Memberships'}
        </h1>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : plans.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          No membership plans available yet.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const activeSub = subs.find(
              (s) => s.planId === plan.id && new Date(s.accessEndsAt).getTime() > Date.now()
            );
            const title = locale === 'bn' && plan.nameBn ? plan.nameBn : plan.name;
            const desc =
              locale === 'bn' && plan.descriptionBn ? plan.descriptionBn : plan.description;

            return (
              <Card
                key={plan.id}
                className="flex flex-col border-[color:var(--domain-membership-border)]"
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-xl">{title}</CardTitle>
                    {activeSub ? (
                      <Badge variant="live">Active</Badge>
                    ) : (
                      <Badge variant="membership">{plan.allowanceDays}d</Badge>
                    )}
                  </div>
                  {desc && <CardDescription>{desc}</CardDescription>}
                </CardHeader>
                <CardContent className="flex-1 space-y-4">
                  <p className="text-2xl font-extrabold">
                    ৳{Number(plan.fee).toLocaleString()}
                    <span className="text-xs font-normal text-muted-foreground">
                      {' '}
                      / {plan.allowanceDays} {t.common.days}
                    </span>
                  </p>
                  {plan.benefits.length > 0 && (
                    <ul className="space-y-1.5 text-sm">
                      {plan.benefits.map((b, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
                <CardFooter>
                  <Button
                    className="w-full"
                    onClick={() => handleSubscribe(plan.id)}
                    disabled={payingPlanId === plan.id}
                  >
                    {payingPlanId === plan.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <CreditCard className="mr-2 h-4 w-4" />
                    )}
                    {activeSub ? t.dashboard.renewNow : t.dashboard.payWithBkash}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
