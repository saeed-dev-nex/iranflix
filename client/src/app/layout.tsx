import type { Metadata } from 'next';
import '@fontsource-variable/vazirmatn';
import { NextAuthProvider } from '@/components/providers/NextAuthProvider';
import './globals.css';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';
import 'swiper/css/effect-fade';

const siteUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'IRFLIX | محلی برای سرگرمی و فراغت',
    template: '%s | IRFLIX',
  },
  description:
    'IRFLIX؛ محلی برای سرگرمی و فراغت — تماشای آنلاین فیلم و سریال با زیرنویس و دوبله فارسی.',
  openGraph: {
    title: 'IRFLIX | محلی برای سرگرمی و فراغت',
    description:
      'تماشای آنلاین فیلم و سریال با زیرنویس و دوبله فارسی در IRFLIX.',
    type: 'website',
    locale: 'fa_IR',
    siteName: 'IRFLIX',
    url: '/',
  },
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
