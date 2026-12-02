import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Instrument_Serif, Noto_Sans_Devanagari } from 'next/font/google';
import { ThemeProvider } from 'next-themes';

import './globals.css';

import { Toaster } from 'sonner';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const hindi = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hindi',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    template: `%s | ${
      process.env.NEXT_PUBLIC_SITE_NAME || 'Talaro'
    }`,
    default: process.env.NEXT_PUBLIC_SITE_NAME || 'Talaro'
  },
  description:
    process.env.NEXT_PUBLIC_SITE_DESCRIPTION || 'Discover verified local shops and real stock near you',
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000')
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const htmlLang = 'en';

  return (
    <html
      lang={htmlLang}
      className={`${plusJakarta.variable} ${instrumentSerif.variable} ${hindi.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <link
          rel="preconnect"
          href="https://i.imgur.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://i.imgur.com"
        />
        <link
          rel="preconnect"
          href="https://medusa-public-images.s3.eu-west-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://medusa-public-images.s3.eu-west-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://s3.eu-central-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://s3.eu-central-1.amazonaws.com"
        />
      </head>
      <body className="relative min-h-dvh bg-canvas text-ink antialiased selection:bg-[#ea580c]/20 selection:text-ink">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <Toaster position="top-right" toastOptions={{ style: { background: "var(--surface)", color: "var(--ink)", borderColor: "var(--border)" } }} />
        </ThemeProvider>
      </body>
    </html>
  );
}
