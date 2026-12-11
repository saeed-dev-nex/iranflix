import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { NextAuthProvider } from '@/components/providers/NextAuthProvider';
import './globals.css';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';
import 'swiper/css/effect-fade';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'IRFLIX | محلی برای سرگرمی و فراقت',
  description: 'IRFLIX | محلی برای سرگرمی و فراقت',
};

import GlobalProvider from '@/components/ui/GlobalProvider';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='fa' dir='rtl' suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <NextAuthProvider>
          <GlobalProvider>{children}</GlobalProvider>
        </NextAuthProvider>
      </body>
    </html>
  );
}
