import type { Metadata } from 'next';
import '@fontsource-variable/vazirmatn';
import { NextAuthProvider } from '@/components/providers/NextAuthProvider';
import './globals.css';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';
import 'swiper/css/effect-fade';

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
        className='antialiased'
      >
        <NextAuthProvider>
          <GlobalProvider>{children}</GlobalProvider>
        </NextAuthProvider>
      </body>
    </html>
  );
}
