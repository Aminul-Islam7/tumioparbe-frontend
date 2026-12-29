'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { XCircle, RotateCcw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

function PaymentFailureInner() {
  const searchParams = useSearchParams();
  const receipt = searchParams.get('receipt');

  return (
    <div className="container mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-12">
      <Card className="w-full text-center shadow-lg">
        <CardHeader className="items-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/15 text-destructive">
            <XCircle className="h-8 w-8" />
          </div>
          <CardTitle className="text-2xl font-extrabold">Payment Failed</CardTitle>
          <CardDescription>
            Your payment could not be completed. If money was deducted from bKash, you can verify it
            from your Payments page or contact WhatsApp support (+880 1841-257770).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {receipt && (
            <div className="rounded-xl bg-muted px-4 py-3 text-sm">
              <span className="text-muted-foreground">Reference: </span>
              <span className="font-mono font-bold">{receipt}</span>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/dashboard/payments" className="flex-1">
              <Button className="w-full">
                <RotateCcw className="mr-2 h-4 w-4" /> Check Payments
              </Button>
            </Link>
            <Link href="/dashboard" className="flex-1">
              <Button variant="outline" className="w-full">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PaymentFailurePage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-muted-foreground">...</div>}>
      <PaymentFailureInner />
    </Suspense>
  );
}
