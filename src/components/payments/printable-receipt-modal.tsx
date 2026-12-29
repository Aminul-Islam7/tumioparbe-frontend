'use client';

import React, { useRef, useState } from 'react';
import { Download, Image as ImageIcon, Loader2, Printer, Share2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface ReceiptPayment {
  id: string;
  receiptNumber: string;
  payerName: string;
  payerPhone: string;
  payerEmail?: string | null;
  purpose: string;
  method: string;
  status: string;
  subtotalAmount: string;
  discountAmount: string;
  totalAmount: string;
  bkashTrxId?: string | null;
  createdAt: string;
  items?: Array<{
    id: string;
    itemType: string;
    label: string;
    labelBn: string;
    amount: string;
  }>;
}

export function PrintableReceiptModal({
  payment,
  open,
  onOpenChange,
}: {
  payment: ReceiptPayment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const receiptRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<'pdf' | 'img' | 'share' | null>(null);

  if (!payment) return null;

  const renderCanvas = async () => {
    const html2canvas = (await import('html2canvas')).default;
    if (!receiptRef.current) throw new Error('Receipt not mounted');
    return html2canvas(receiptRef.current, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
    });
  };

  const handleDownloadPdf = async () => {
    setBusy('pdf');
    try {
      const canvas = await renderCanvas();
      const { jsPDF } = await import('jspdf');
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const margin = 14;
      const usableW = pdfWidth - margin * 2;
      const usableH = (canvas.height * usableW) / canvas.width;
      pdf.addImage(imgData, 'PNG', margin, 14, usableW, usableH);
      pdf.save(`TumioParbe-Receipt-${payment.receiptNumber}.pdf`);
    } catch {
      toast.error(t.common.errorGeneric);
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadImage = async () => {
    setBusy('img');
    try {
      const canvas = await renderCanvas();
      const link = document.createElement('a');
      link.download = `TumioParbe-Receipt-${payment.receiptNumber}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      toast.error(t.common.errorGeneric);
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    setBusy('share');
    try {
      const summary = `Tumio Parbe Payment Receipt #${payment.receiptNumber} — ৳${payment.totalAmount} (${payment.status.toUpperCase()})`;
      if (navigator.share) {
        const canvas = await renderCanvas();
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const file = new File([blob], `Receipt-${payment.receiptNumber}.png`, {
            type: 'image/png',
          });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `Receipt ${payment.receiptNumber}`,
              text: summary,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({ title: `Receipt ${payment.receiptNumber}`, text: summary });
      } else {
        await navigator.clipboard.writeText(summary);
        toast.success('Receipt details copied to clipboard.');
      }
    } catch {
      // User cancelled share sheet
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t.dashboard.viewReceipt} — #{payment.receiptNumber}
          </DialogTitle>
        </DialogHeader>

        {/* Printable Formal Receipt Canvas */}
        <div
          ref={receiptRef}
          className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-pink-500 text-xs font-extrabold text-white">
                  TP
                </span>
                <span className="text-lg font-extrabold tracking-tight text-slate-900">
                  Tumio Parbe
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Official Payment Receipt • WhatsApp: +880 1841-257770
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {payment.status.toUpperCase()}
              </span>
              <p className="mt-1 font-mono text-xs font-semibold text-slate-700">
                {payment.receiptNumber}
              </p>
              <p className="text-[11px] text-slate-500">
                {new Date(payment.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="font-semibold uppercase tracking-wide text-slate-400">Billed To</p>
              <p className="mt-1 text-sm font-bold text-slate-900">{payment.payerName}</p>
              <p className="text-slate-600">{payment.payerPhone}</p>
              {payment.payerEmail && <p className="text-slate-600">{payment.payerEmail}</p>}
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="font-semibold uppercase tracking-wide text-slate-400">Payment Info</p>
              <p className="mt-1 text-slate-700">
                Method: <strong className="uppercase">{payment.method.replace('_', ' ')}</strong>
              </p>
              {payment.bkashTrxId && (
                <p className="text-slate-700">
                  bKash TrxID: <strong className="font-mono">{payment.bkashTrxId}</strong>
                </p>
              )}
              <p className="text-slate-700">
                Purpose: <strong className="capitalize">{payment.purpose.replace('_', ' ')}</strong>
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Description</th>
                  <th className="px-3 py-2 text-right font-semibold">Amount (BDT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(payment.items && payment.items.length > 0
                  ? payment.items
                  : [
                      {
                        id: 'total',
                        itemType: 'tuition_allowance',
                        label: payment.purpose.replace('_', ' '),
                        labelBn: payment.purpose.replace('_', ' '),
                        amount: payment.totalAmount,
                      },
                    ]
                ).map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5 text-slate-800">
                      {locale === 'bn' && item.labelBn ? item.labelBn : item.label}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-medium text-slate-900">
                      ৳{Number(item.amount).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold text-slate-900">
                <tr>
                  <td className="px-3 py-2.5 text-sm">Total Paid</td>
                  <td className="px-3 py-2.5 text-right font-mono text-sm">
                    ৳{Number(payment.totalAmount).toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="mt-4 text-center text-[11px] text-slate-400">
            This is a computer-generated receipt from Tumio Parbe and requires no physical signature.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="mr-1.5 h-4 w-4" />
            {t.common.print}
          </Button>
          <Button variant="outline" size="sm" onClick={handleShare} disabled={busy !== null}>
            {busy === 'share' ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Share2 className="mr-1.5 h-4 w-4" />
            )}
            {t.dashboard.shareReceipt}
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownloadImage} disabled={busy !== null}>
            {busy === 'img' ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <ImageIcon className="mr-1.5 h-4 w-4" />
            )}
            {t.dashboard.downloadImage}
          </Button>
          <Button size="sm" onClick={handleDownloadPdf} disabled={busy !== null}>
            {busy === 'pdf' ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-1.5 h-4 w-4" />
            )}
            {t.dashboard.downloadPdf}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
