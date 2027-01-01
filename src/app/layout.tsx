import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { TouchHandler } from '@/components/providers/touch-handler';
import Navbar from '@/components/shared/navbar';
import { ClientLayout } from '@/components/providers/client-layout';
import { getCurrentSession } from '@/lib/auth/session';
import type { AuthUser } from '@/hooks/use-auth';
import type { Locale } from '@/i18n/types';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://tumioparbe.com';

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: 'Tumio Parbe — Kids & Teens Performing Arts',
    template: '%s | Tumio Parbe',
  },
  description:
    'Live Google Meet classrooms, interactive recitation studio, and easy bKash enrollment for kids & teens.',
  applicationName: 'Tumio Parbe',
  icons: {
    icon: [{ url: '/logo.png', type: 'image/png' }],
    shortcut: '/logo.png',
    apple: [{ url: '/apple-icon.png', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'Tumio Parbe',
    statusBarStyle: 'default',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    alternateLocale: ['bn_BD'],
    url: APP_URL,
    siteName: 'Tumio Parbe',
    title: 'Tumio Parbe',
    description:
      'Live Google Meet classrooms, interactive recitation studio, and easy bKash enrollment for kids & teens.',
    images: [
      {
        url: '/logo.png',
        width: 512,
        height: 512,
        alt: 'Tumio Parbe',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'Tumio Parbe',
    description:
      'Live Google Meet classrooms, interactive recitation studio, and easy bKash enrollment for kids & teens.',
    images: ['/logo.png'],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const rawLocale = cookieStore.get('tp_locale')?.value;
  const initialLocale: Locale = rawLocale === 'bn' ? 'bn' : 'en';

  let initialUser: AuthUser | null = null;
  try {
    const session = await getCurrentSession();
    if (session?.user) {
      const u = session.user;
      initialUser = {
        id: u.id,
        name: u.name,
        phone: u.phone,
        phoneVerified: u.phoneVerified,
        contactEmail: u.contactEmail,
        district: u.district,
        facebookProfile: u.facebookProfile,
        role: u.role,
        accountType: u.accountType,
        maxDevices: u.maxDevices,
        preferredLang: u.preferredLang,
      };
    }
  } catch {
    initialUser = null;
  }

  return (
    <html lang={initialLocale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Anek+Bangla:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body
        className="min-h-screen bg-[var(--tp-canvas)] text-[var(--tp-ink)] font-sans antialiased selection:bg-[#E6327C]/20 selection:text-[#E6327C]"
        style={
          {
            '--font-sans': '"Anek Bangla", "Plus Jakarta Sans", system-ui, sans-serif',
            '--font-bengali': '"Anek Bangla", system-ui, sans-serif',
          } as React.CSSProperties
        }
      >
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <TouchHandler>
            <ClientLayout initialLocale={initialLocale} initialUser={initialUser}>
              <div className="relative flex min-h-screen flex-col">
                <Navbar />
                <main className="flex-1">{children}</main>
              </div>
            </ClientLayout>
          </TouchHandler>
        </ThemeProvider>
      </body>
    </html>
  );
}
