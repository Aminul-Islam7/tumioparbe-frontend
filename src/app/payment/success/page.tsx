'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, ArrowRight, Receipt } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

function PaymentSuccessInner() {
  const searchParams = useSearchParams();
  const receipt = searchParams.get('receipt');

  return (
    <div className="container mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-12">
      <Card className="w-full text-center shadow-lg">
        <CardHeader className="items-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <CardTitle className="text-2xl font-extrabold">Payment Successful!</CardTitle>
          <CardDescription>
            Your classroom access has been updated and your receipt is ready.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {receipt && (
            <div className="rounded-xl bg-muted px-4 py-3 text-sm">
              <span className="text-muted-foreground">Receipt Number: </span>
              <span className="font-mono font-bold">{receipt}</span>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/dashboard" className="flex-1">
              <Button className="w-full">
                Go to Dashboard <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/dashboard/payments" className="flex-1">
              <Button variant="outline" className="w-full">
                <Receipt className="mr-2 h-4 w-4" /> View Receipt
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-muted-foreground">...</div>}>
      <PaymentSuccessInner />
    </Suspense>
  );
}
