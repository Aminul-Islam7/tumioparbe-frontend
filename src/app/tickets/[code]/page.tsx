'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Calendar, CheckCircle2, MapPin, Printer } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardSkeleton } from '@/components/ui/skeleton';

interface TicketData {
  ticketCode: string;
  respondentName: string;
  respondentPhone: string;
  status: string;
  checkedInAt: string | null;
  eventTitle: string;
  eventDateTime: string | null;
  eventLocationOrLink: string | null;
}

export default function TicketPage() {
  const { code } = useParams<{ code: string }>();
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/tickets/${code}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(async (d) => {
        if (d?.ticket) {
          setTicket(d.ticket);
          const QRCode = (await import('qrcode')).default;
          const url = await QRCode.toDataURL(
            `${window.location.origin}/tickets/${d.ticket.ticketCode}`,
            { width: 220, margin: 1 }
          );
          setQrDataUrl(url);
        }
      })
      .finally(() => setLoading(false));
  }, [code]);

  if (loading) {
    return (
      <div className="container mx-auto max-w-md px-4 py-12">
        <CardSkeleton />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="container mx-auto max-w-md px-4 py-12 text-center text-muted-foreground">
        Ticket not found.
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-md px-4 py-10">
      <Card className="overflow-hidden shadow-xl">
        <div className="bg-primary px-6 py-4 text-primary-foreground">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-90">
            Tumio Parbe • Official Event Pass
          </p>
          <h1 className="mt-1 text-xl font-extrabold">{ticket.eventTitle}</h1>
        </div>
        <CardHeader className="items-center text-center">
          <Badge className="capitalize" variant={ticket.status === 'confirmed' ? 'success' : 'warning'}>
            <CheckCircle2 className="h-3 w-3" /> {ticket.status}
          </Badge>
          {qrDataUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={qrDataUrl}
              alt={`QR Code for ${ticket.ticketCode}`}
              className="my-3 h-48 w-48 rounded-2xl border border-border p-2 bg-white"
            />
          )}
          <CardTitle className="font-mono text-lg">{ticket.ticketCode}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="rounded-xl bg-muted/50 p-3 space-y-1">
            <p className="font-bold">{ticket.respondentName}</p>
            <p className="text-xs text-muted-foreground">{ticket.respondentPhone}</p>
          </div>
          {ticket.eventDateTime && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Calendar className="h-4 w-4" />
              {new Date(ticket.eventDateTime).toLocaleString()}
            </p>
          )}
          {ticket.eventLocationOrLink && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <MapPin className="h-4 w-4" /> {ticket.eventLocationOrLink}
            </p>
          )}
          <Button variant="outline" className="w-full" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" /> Print / Save Ticket
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
