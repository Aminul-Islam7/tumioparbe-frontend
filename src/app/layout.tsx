import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { TouchHandler } from '@/components/providers/touch-handler';
import Navbar from '@/components/shared/navbar';
import { ClientLayout } from '@/components/providers/client-layout';

export const metadata: Metadata = {
  title: 'তুমিও পারবে | Tumio Parbe — Online Classroom & Learning Platform',
  description:
    'Live Google Meet classrooms, interactive recitation practice, and allowance-based tuition for students in Bangladesh.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Maven+Pro:wght@400;500;600;700;800;900&family=Noto+Serif+Bengali:wght@400;500;600;700;800;900&display=swap"
        />
      </head>
      <body
        className="h-full bg-background font-sans antialiased"
        style={
          {
            '--font-sans': '"Maven Pro", "Noto Serif Bengali", system-ui, sans-serif',
            '--font-bengali': '"Noto Serif Bengali", "Maven Pro", serif',
          } as React.CSSProperties
        }
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <TouchHandler>
            <ClientLayout>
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
