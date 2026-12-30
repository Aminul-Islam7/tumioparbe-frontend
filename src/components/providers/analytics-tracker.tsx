'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export function AnalyticsTracker() {
  const pathname = usePathname();
  const initializedRef = useRef(false);
  const gaIdRef = useRef<string | null>(null);
  const pixelIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    fetch('/api/admin/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const pixelId: string | null = data?.settings?.metaPixelId?.trim() || null;
        const gaId: string | null = data?.settings?.googleAnalyticsId?.trim() || null;
        pixelIdRef.current = pixelId;
        gaIdRef.current = gaId;

        if (pixelId && !document.getElementById('tp-meta-pixel')) {
          const script = document.createElement('script');
          script.id = 'tp-meta-pixel';
          script.async = true;
          script.src = 'https://connect.facebook.net/en_US/fbevents.js';

          if (!window.fbq) {
            const fbq = function (...args: unknown[]) {
              (fbq as unknown as { queue: unknown[] }).queue.push(args);
            };
            (fbq as unknown as { queue: unknown[]; loaded: boolean; version: string }).queue = [];
            (fbq as unknown as { loaded: boolean }).loaded = true;
            (fbq as unknown as { version: string }).version = '2.0';
            window.fbq = fbq;
            window._fbq = fbq;
          }
          document.head.appendChild(script);
          window.fbq('init', pixelId);
          window.fbq('track', 'PageView');
        }

        if (gaId && !document.getElementById('tp-ga4-script')) {
          const script = document.createElement('script');
          script.id = 'tp-ga4-script';
          script.async = true;
          script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
          document.head.appendChild(script);

          window.dataLayer = window.dataLayer || [];
          window.gtag = function (...args: unknown[]) {
            window.dataLayer?.push(args);
          };
          window.gtag('js', new Date());
          window.gtag('config', gaId, { page_path: window.location.pathname });
        }
      })
      .catch(() => {
        // Ignore analytics bootstrap errors
      });
  }, []);

  useEffect(() => {
    if (pixelIdRef.current && typeof window.fbq === 'function') {
      window.fbq('track', 'PageView');
    }
    if (gaIdRef.current && typeof window.gtag === 'function') {
      window.gtag('config', gaIdRef.current, { page_path: pathname });
    }
  }, [pathname]);

  return null;
}
