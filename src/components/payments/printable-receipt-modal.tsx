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

const EXPORT_WIDTH = 620;

function formatMethod(method: string): string {
  const m = method.toLowerCase();
  if (m === 'bkash') return 'bKash';
  if (m === 'manual_bkash') return 'Manual bKash';
  if (m === 'manual_cash') return 'Cash';
  if (m === 'manual_bank') return 'Bank Transfer';
  return method.replace(/_/g, ' ');
}

function formatPurpose(purpose: string): string {
  return purpose
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Strip modern CSS color functions (oklch, lab, color-mix) in the cloned document
 * so html2canvas v1.4 can rasterize cleanly while keeping Google Fonts intact.
 */
function sanitizeClonedStyles(clonedDoc: Document) {
  const unsupportedFn = /\b(?:oklch|oklab|lab|lch|color-mix|color)\([^)]*\)/gi;
  clonedDoc.querySelectorAll('style').forEach((styleEl) => {
    if (styleEl.textContent && unsupportedFn.test(styleEl.textContent)) {
      styleEl.textContent = styleEl.textContent.replace(unsupportedFn, '#e2e8f0');
    }
  });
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

  const isCompleted = payment.status === 'completed';
  const statusLabel =
    payment.status.charAt(0).toUpperCase() + payment.status.slice(1).toLowerCase();
  const subtotalNum = Number(payment.subtotalAmount || payment.totalAmount || 0);
  const discountNum = Number(payment.discountAmount || 0);
  const totalNum = Number(payment.totalAmount || 0);

  const rows =
    payment.items && payment.items.length > 0
      ? payment.items
      : [
          {
            id: 'total',
            itemType: 'tuition_allowance',
            label: formatPurpose(payment.purpose),
            labelBn: formatPurpose(payment.purpose),
            amount: payment.totalAmount,
          },
        ];

  const renderCanvas = async () => {
    const html2canvas = (await import('html2canvas')).default;
    if (!receiptRef.current) throw new Error('Receipt not mounted');

    return html2canvas(receiptRef.current, {
      scale: 2.5,
      width: EXPORT_WIDTH,
      windowWidth: EXPORT_WIDTH,
      backgroundColor: '#ffffff',
      useCORS: true,
      allowTaint: false,
      logging: false,
      onclone: (clonedDoc, clonedEl) => {
        sanitizeClonedStyles(clonedDoc);
        // Lock the cloned receipt into a crisp formal portrait sheet
        clonedEl.style.width = `${EXPORT_WIDTH}px`;
        clonedEl.style.maxWidth = `${EXPORT_WIDTH}px`;
        clonedEl.style.minHeight = '820px';
        clonedEl.style.margin = '0';
        clonedEl.style.borderRadius = '0';
        clonedEl.style.border = 'none';
        clonedEl.style.boxShadow = 'none';
        clonedEl.style.backgroundColor = '#ffffff';
        clonedEl.style.display = 'flex';
        clonedEl.style.flexDirection = 'column';

        // Compensate for html2canvas webfont baseline shift (keeps web view 100% unchanged)
        const badge = clonedEl.querySelector<HTMLElement>('[data-export="badge"]');
        if (badge) {
          badge.style.paddingTop = '1px';
          badge.style.paddingBottom = '9px';
        }
        const brandText = clonedEl.querySelector<HTMLElement>('[data-export="brand-text"]');
        if (brandText) {
          brandText.style.transform = 'translateY(-4px)';
        }
        const totalBar = clonedEl.querySelector<HTMLElement>('[data-export="total-bar"]');
        if (totalBar) {
          totalBar.style.paddingTop = '6px';
          totalBar.style.paddingBottom = '16px';
        }
        clonedEl.querySelectorAll<HTMLElement>('th, td').forEach((cell) => {
          cell.style.paddingTop = '8px';
          cell.style.paddingBottom = '14px';
        });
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
      const pageW = pdf.internal.pageSize.getWidth(); // 210mm
      const pageH = pdf.internal.pageSize.getHeight(); // 297mm
      const margin = 10;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;

      let renderW = maxW;
      let renderH = (canvas.height * renderW) / canvas.width;
      if (renderH > maxH) {
        renderH = maxH;
        renderW = (canvas.width * renderH) / canvas.height;
      }

      const offsetX = (pageW - renderW) / 2;
      pdf.addImage(imgData, 'PNG', offsetX, margin, renderW, renderH);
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
      const summary = `Tumio Parbe Payment Receipt #${payment.receiptNumber} — ৳${totalNum.toLocaleString()} (${statusLabel})`;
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

  const issuedDate = new Date(payment.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const issuedTime = new Date(payment.createdAt).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {locale === 'bn' ? 'রিসিট' : 'Receipt'} — #{payment.receiptNumber}
          </DialogTitle>
        </DialogHeader>

        {/* Formal Official Receipt Sheet (portrait export, pure inline safe colors) */}
        <div
          ref={receiptRef}
          style={{
            boxSizing: 'border-box',
            backgroundColor: '#ffffff',
            color: '#0f172a',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            overflow: 'hidden',
            fontFamily: '"Plus Jakarta Sans", "Anek Bangla", system-ui, -apple-system, sans-serif',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Top Formal Accent Strip */}
          <div
            style={{
              height: '6px',
              width: '100%',
              background: 'linear-gradient(90deg, #C81E2B 0%, #E6327C 55%, #0EA5E9 100%)',
            }}
          />

          <div style={{ padding: '28px 28px 24px 28px', display: 'flex', flexDirection: 'column', flex: 1 }}>
            {/* Letterhead */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '16px',
                borderBottom: '1px solid #e2e8f0',
                paddingBottom: '20px',
              }}
            >
              {/* Brand Block */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt="Tumio Parbe"
                  width={46}
                  height={46}
                  crossOrigin="anonymous"
                  style={{
                    display: 'block',
                    width: '46px',
                    height: '46px',
                    objectFit: 'contain',
                    flexShrink: 0,
                  }}
                />
                <div data-export="brand-text" style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: 800,
                      lineHeight: '1.15',
                      letterSpacing: '-0.02em',
                      color: '#0f172a',
                    }}
                  >
                    Tumio Parbe
                  </div>
                  <div
                    style={{
                      marginTop: '2px',
                      fontSize: '11px',
                      fontWeight: 500,
                      lineHeight: '1.3',
                      color: '#64748b',
                    }}
                  >
                    Kids &amp; Teens Performing Arts Platform
                  </div>
                </div>
              </div>

              {/* Official Receipt Label & Status */}
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: '#94a3b8',
                  }}
                >
                  Official Receipt
                </div>
                <div
                  style={{
                    marginTop: '3px',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#0f172a',
                  }}
                >
                  #{payment.receiptNumber}
                </div>
                <div style={{ marginTop: '6px' }}>
                  <span
                    data-export="badge"
                    style={{
                      display: 'inline-block',
                      borderRadius: '9999px',
                      backgroundColor: isCompleted ? '#dcfce7' : '#fef3c7',
                      color: isCompleted ? '#166534' : '#92400e',
                      padding: '4px 12px',
                      fontSize: '11px',
                      fontWeight: 700,
                      lineHeight: '1',
                    }}
                  >
                    {statusLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Metadata Strip: Date / Method / Purpose */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: '12px',
                borderBottom: '1px solid #f1f5f9',
                padding: '14px 0',
                fontSize: '11px',
              }}
            >
              <div>
                <div style={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '9px' }}>
                  Date Issued
                </div>
                <div style={{ marginTop: '2px', fontWeight: 600, color: '#1e293b' }}>
                  {issuedDate} • {issuedTime}
                </div>
              </div>
              <div>
                <div style={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '9px' }}>
                  Payment Method
                </div>
                <div style={{ marginTop: '2px', fontWeight: 600, color: '#1e293b' }}>
                  {formatMethod(payment.method)}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '9px' }}>
                  Purpose
                </div>
                <div style={{ marginTop: '2px', fontWeight: 600, color: '#1e293b' }}>
                  {formatPurpose(payment.purpose)}
                </div>
              </div>
            </div>

            {/* Billed To & Payment Reference Boxes */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                gap: '14px',
                marginTop: '18px',
                fontSize: '12px',
              }}
            >
              <div
                style={{
                  flex: 1,
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '14px',
                }}
              >
                <div
                  style={{
                    fontSize: '9px',
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#94a3b8',
                  }}
                >
                  Billed To
                </div>
                <div style={{ marginTop: '6px', fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                  {payment.payerName}
                </div>
                <div style={{ marginTop: '2px', color: '#475569' }}>{payment.payerPhone}</div>
                {payment.payerEmail && (
                  <div style={{ marginTop: '1px', color: '#475569', wordBreak: 'break-all' }}>
                    {payment.payerEmail}
                  </div>
                )}
              </div>

              <div
                style={{
                  flex: 1,
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '14px',
                }}
              >
                <div
                  style={{
                    fontSize: '9px',
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#94a3b8',
                  }}
                >
                  Enrollment &amp; Reference
                </div>
                {payment.studentName ? (
                  <div style={{ marginTop: '6px', color: '#334155' }}>
                    <span style={{ color: '#64748b' }}>Student: </span>
                    <strong style={{ color: '#0f172a', fontSize: '13px' }}>
                      {payment.studentName}
                    </strong>
                  </div>
                ) : (
                  <div style={{ marginTop: '6px', color: '#64748b' }}>
                    Purpose: <strong style={{ color: '#0f172a' }}>{formatPurpose(payment.purpose)}</strong>
                  </div>
                )}
                {payment.bkashTrxId && (
                  <div style={{ marginTop: '4px', color: '#334155' }}>
                    <span style={{ color: '#64748b' }}>TrxID: </span>
                    <strong style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: '#0f172a' }}>
                      {payment.bkashTrxId}
                    </strong>
                  </div>
                )}
                <div style={{ marginTop: '4px', color: '#334155' }}>
                  <span style={{ color: '#64748b' }}>Currency: </span>
                  <strong style={{ color: '#0f172a' }}>BDT (৳)</strong>
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <div
              style={{
                marginTop: '20px',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                overflow: 'hidden',
              }}
            >
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  margin: 0,
                  fontSize: '12px',
                  lineHeight: '1.45',
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #e2e8f0' }}>
                    <th
                      style={{
                        padding: '10px 14px',
                        textAlign: 'left',
                        fontSize: '10px',
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: '#475569',
                        verticalAlign: 'middle',
                      }}
                    >
                      Description
                    </th>
                    <th
                      style={{
                        padding: '10px 14px',
                        textAlign: 'right',
                        fontSize: '10px',
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: '#475569',
                        verticalAlign: 'middle',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Amount (BDT)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item, idx) => {
                    const amt = Number(item.amount);
                    const isDiscount = amt < 0;
                    return (
                      <tr
                        key={item.id}
                        style={{
                          borderTop: idx > 0 ? '1px solid #f1f5f9' : 'none',
                          backgroundColor: '#ffffff',
                        }}
                      >
                        <td
                          style={{
                            padding: '12px 14px',
                            color: isDiscount ? '#047857' : '#1e293b',
                            fontWeight: isDiscount ? 600 : 500,
                            verticalAlign: 'middle',
                          }}
                        >
                          {locale === 'bn' && item.labelBn ? item.labelBn : item.label}
                        </td>
                        <td
                          style={{
                            padding: '12px 14px',
                            textAlign: 'right',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontWeight: 600,
                            color: isDiscount ? '#047857' : '#0f172a',
                            verticalAlign: 'middle',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {isDiscount
                            ? `-৳${Math.abs(amt).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : `৳${amt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Totals Summary Box */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
              <div style={{ width: '250px', fontSize: '12px' }}>
                {discountNum > 0 && (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '4px 0',
                        color: '#64748b',
                      }}
                    >
                      <span>Subtotal</span>
                      <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontWeight: 600 }}>
                        ৳{subtotalNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '4px 0',
                        color: '#047857',
                      }}
                    >
                      <span>Discount</span>
                      <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontWeight: 600 }}>
                        -৳{discountNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </>
                )}
                <div
                  data-export="total-bar"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: '8px',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                  }}
                >
                  <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.02em' }}>
                    Total Paid
                  </span>
                  <span
                    style={{
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: '15px',
                      fontWeight: 800,
                    }}
                  >
                    ৳{totalNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            {/* Official Footer */}
            <div
              style={{
                marginTop: 'auto',
                paddingTop: '28px',
              }}
            >
              <div
                style={{
                  borderTop: '1px solid #e2e8f0',
                  paddingTop: '16px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                  Thank you for learning with Tumio Parbe!
                </div>
                <div style={{ marginTop: '4px', fontSize: '11px', color: '#64748b' }}>
                  Support WhatsApp: +880 1841-257770 • tumioparbe.com
                </div>
                <div style={{ marginTop: '8px', fontSize: '10px', color: '#94a3b8' }}>
                  This is a computer-generated official payment receipt and requires no physical signature.
                </div>
              </div>
            </div>
          </div>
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
