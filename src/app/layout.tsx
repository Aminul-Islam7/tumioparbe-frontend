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

export const metadata: Metadata = {
  title: 'তুমিও পারবে | শিশু-কিশোর পারফর্মিং প্ল্যাটফর্ম',
  description:
    'লাইভ Google Meet ক্লাসরুম, ইন্টারঅ্যাক্টিভ আবৃত্তি অডিও স্টুডিও এবং সহজ bKash সাবস্ক্রিপশন—শিশু-কিশোরদের সৃজনশীল বিকাশের আধুনিক অনলাইন প্ল্যাটফর্ম।',
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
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
