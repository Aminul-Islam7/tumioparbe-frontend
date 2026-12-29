'use client';

import React, { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

function CallbackInner() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const qs = searchParams.toString();
    window.location.replace(`/api/payments/bkash/callback${qs ? `?${qs}` : ''}`);
  }, [searchParams]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <p>Verifying your bKash payment...</p>
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-muted-foreground">...</div>}>
      <CallbackInner />
    </Suspense>
  );
}
