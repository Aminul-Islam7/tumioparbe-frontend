'use client';

import React from 'react';
import Link from 'next/link';
import { Ban } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function PaymentCancelPage() {
  return (
    <div className="container mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-12">
      <Card className="w-full text-center shadow-lg">
        <CardHeader className="items-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <Ban className="h-8 w-8" />
          </div>
          <CardTitle className="text-2xl font-extrabold">Payment Cancelled</CardTitle>
          <CardDescription>
            No charge was made. You can try again whenever you&apos;re ready.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/dashboard">
            <Button className="w-full">Return to Dashboard</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
