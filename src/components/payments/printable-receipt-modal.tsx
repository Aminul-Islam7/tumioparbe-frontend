'use client';

import React, { useRef, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  Loader2,
  Printer,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/provider';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface ReceiptPayment {
  id: string;
  receiptNumber: string;
  payerName: string;
  payerPhone: string;
  payerEmail?: string | null;
  studentName?: string | null;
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

/**
 * Strip modern CSS color functions (oklch, lab, color-mix) in the cloned document
 * so html2canvas v1.4 can rasterize Tailwind v4 pages without throwing parse errors.
 */
function sanitizeClonedStyles(clonedDoc: Document) {
  const unsupportedFn = /\b(?:oklch|oklab|lab|lch|color-mix|color)\([^)]*\)/gi;
  clonedDoc.querySelectorAll('style').forEach((styleEl) => {
    if (styleEl.textContent && unsupportedFn.test(styleEl.textContent)) {
      styleEl.textContent = styleEl.textContent.replace(unsupportedFn, '#e2e8f0');
    }
  });
  // Only remove app/Tailwind stylesheets (keep Google Fonts so text kerning stays crisp)
  clonedDoc.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (!href.includes('fonts.googleapis.com')) {
      link.remove();
    }
  });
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
      allowTaint: false,
      logging: false,
      onclone: (clonedDoc) => {
        sanitizeClonedStyles(clonedDoc);
      },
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
        try {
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
        } catch {
          // Fall back to text share if image generation fails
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

  const rows =
    payment.items && payment.items.length > 0
      ? payment.items
      : [
          {
            id: 'total',
            itemType: 'tuition_allowance',
            label: payment.purpose.replace('_', ' '),
            labelBn: payment.purpose.replace('_', ' '),
            amount: payment.totalAmount,
          },
        ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {locale === 'bn' ? 'রিসিট' : 'Receipt'} — #{payment.receiptNumber}
          </DialogTitle>
        </DialogHeader>

        {/* Printable Formal Receipt Canvas (pure inline hex colors so html2canvas never fails) */}
        <div
          ref={receiptRef}
          style={{
            backgroundColor: '#ffffff',
            color: '#0f172a',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            padding: '24px',
            fontFamily: '"Anek Bangla", "Plus Jakarta Sans", system-ui, sans-serif',
          }}
        >
          {/* Brand Header (table layout for pixel-perfect html2canvas vertical alignment) */}
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              borderBottom: '1px solid #e2e8f0',
              marginBottom: '16px',
            }}
          >
            <tbody>
              <tr>
                <td style={{ verticalAlign: 'top', paddingBottom: '16px' }}>
                  <table style={{ borderCollapse: 'collapse' }}>
                    <tbody>
                      <tr>
                        <td style={{ verticalAlign: 'middle', paddingRight: '10px' }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="/logo.png"
                            alt="Tumio Parbe"
                            width={38}
                            height={38}
                            crossOrigin="anonymous"
                            style={{ display: 'block', width: '38px', height: '38px', objectFit: 'contain' }}
                          />
                        </td>
                        <td style={{ verticalAlign: 'middle' }}>
                          <span
                            style={{
                              fontSize: '19px',
                              fontWeight: 800,
                              lineHeight: '1.2',
                              letterSpacing: '-0.02em',
                              color: '#0f172a',
                            }}
                          >
                            Tumio Parbe
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p style={{ margin: '6px 0 0 0', fontSize: '12px', lineHeight: '1.4', color: '#64748b' }}>
                    Official Payment Receipt • WhatsApp: +880 1841-257770
                  </p>
                </td>
                <td style={{ verticalAlign: 'top', textAlign: 'right', paddingBottom: '16px' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      borderRadius: '9999px',
                      backgroundColor: '#d1fae5',
                      color: '#065f46',
                      padding: '5px 12px',
                      fontSize: '11px',
                      fontWeight: 700,
                      lineHeight: '1.1',
                      verticalAlign: 'middle',
                    }}
                  >
                    {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                  </span>
                  <p
                    style={{
                      margin: '6px 0 2px 0',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: '12px',
                      fontWeight: 700,
                      lineHeight: '1.3',
                      color: '#334155',
                    }}
                  >
                    {payment.receiptNumber}
                  </p>
                  <p style={{ margin: 0, fontSize: '11px', lineHeight: '1.3', color: '#64748b' }}>
                    {new Date(payment.createdAt).toLocaleString()}
                  </p>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Info Grid */}
          <div
            style={{
              marginTop: '16px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '12px',
              fontSize: '12px',
            }}
          >
            <div
              style={{
                borderRadius: '12px',
                backgroundColor: '#f8fafc',
                padding: '12px',
              }}
            >
              <p
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  color: '#94a3b8',
                }}
              >
                Billed To
              </p>
              <p style={{ marginTop: '4px', fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                {payment.payerName}
              </p>
              <p style={{ color: '#475569' }}>{payment.payerPhone}</p>
              {payment.payerEmail && <p style={{ color: '#475569' }}>{payment.payerEmail}</p>}
              {payment.studentName && (
                <p style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px solid #e2e8f0', color: '#334155' }}>
                  Student: <strong style={{ color: '#0f172a' }}>{payment.studentName}</strong>
                </p>
              )}
            </div>
            <div
              style={{
                borderRadius: '12px',
                backgroundColor: '#f8fafc',
                padding: '12px',
              }}
            >
              <p
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  color: '#94a3b8',
                }}
              >
                Payment Info
              </p>
              <p style={{ marginTop: '4px', color: '#334155' }}>
                Method:{' '}
                <strong style={{ textTransform: 'uppercase' }}>
                  {payment.method.replace('_', ' ')}
                </strong>
              </p>
              {payment.bkashTrxId && (
                <p style={{ color: '#334155' }}>
                  bKash TrxID: <strong style={{ fontFamily: 'monospace' }}>{payment.bkashTrxId}</strong>
                </p>
              )}
              <p style={{ color: '#334155' }}>
                Purpose:{' '}
                <strong style={{ textTransform: 'capitalize' }}>
                  {payment.purpose.replace('_', ' ')}
                </strong>
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div
            style={{
              marginTop: '20px',
              overflow: 'hidden',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px', lineHeight: '1.4' }}>
              <thead style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
                <tr>
                  <th style={{ padding: '10px 14px', fontWeight: 700, verticalAlign: 'middle' }}>Description</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, verticalAlign: 'middle' }}>
                    Amount (BDT)
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '11px 14px', color: '#1e293b', verticalAlign: 'middle' }}>
                      {locale === 'bn' && item.labelBn ? item.labelBn : item.label}
                    </td>
                    <td
                      style={{
                        padding: '11px 14px',
                        textAlign: 'right',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        fontWeight: 600,
                        verticalAlign: 'middle',
                        color: Number(item.amount) < 0 ? '#059669' : '#0f172a',
                      }}
                    >
                      {Number(item.amount) < 0
                        ? `-৳${Math.abs(Number(item.amount)).toFixed(2)}`
                        : `৳${Number(item.amount).toFixed(2)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot style={{ backgroundColor: '#f8fafc', fontWeight: 700, color: '#0f172a' }}>
                <tr style={{ borderTop: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '12px 14px', fontSize: '14px', verticalAlign: 'middle' }}>Total Paid</td>
                  <td
                    style={{
                      padding: '12px 14px',
                      textAlign: 'right',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: '14px',
                      verticalAlign: 'middle',
                    }}
                  >
                    ৳{Number(payment.totalAmount).toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p
            style={{
              marginTop: '16px',
              textAlign: 'center',
              fontSize: '11px',
              color: '#94a3b8',
            }}
          >
            This is a computer-generated receipt from Tumio Parbe and requires no physical signature.
          </p>
        </div>

        <DialogFooter className="flex-row flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="mr-1.5 h-4 w-4" />
            {t.common.print}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void handleShare()} disabled={busy !== null}>
            {busy === 'share' ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Share2 className="mr-1.5 h-4 w-4" />
            )}
            {t.dashboard.shareReceipt}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleDownloadImage()}
            disabled={busy !== null}
          >
            {busy === 'img' ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <ImageIcon className="mr-1.5 h-4 w-4" />
            )}
            {t.dashboard.downloadImage}
          </Button>
          <Button size="sm" onClick={() => void handleDownloadPdf()} disabled={busy !== null}>
            {busy === 'pdf' ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-1.5 h-4 w-4" />
            )}
            {t.dashboard.downloadPdf}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
