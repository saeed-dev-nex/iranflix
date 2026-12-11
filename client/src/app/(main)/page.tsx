import type { Metadata } from 'next';
import { getWidgets } from '@/lib/api';
import OnboardingCheck from '@/components/onboarding/OnboardingCheck';
import HomePageClient from '@/components/HomePageClient';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import type { Widget } from '@/types';

export const metadata: Metadata = {
  title: 'تماشای آنلاین فیلم و سریال',
  description:
    'IRFLIX؛ تماشای آنلاین فیلم و سریال با زیرنویس و دوبله فارسی، کالکشن‌های منتخب و پیشنهادهای شخصی‌سازی‌شده.',
  openGraph: {
    title: 'IRFLIX | تماشای آنلاین فیلم و سریال',
    description:
      'تماشای آنلاین فیلم و سریال با زیرنویس و دوبله فارسی در IRFLIX.',
    type: 'website',
    locale: 'fa_IR',
    url: '/',
  },
};

// Personalized widgets (session token) — never ISR-cache this page.
export const dynamic = 'force-dynamic';

export default async function Home() {
  let widgets: Widget[] = [];
  let loadFailed = false;
  try {
    const session = await getServerSession(authOptions);
    // Pass the access token if available, so value-added widgets (Smart Widget) can work
    const res = await getWidgets(session?.user?.accessToken);
    widgets = res?.data || [];
  } catch {
    loadFailed = true;
  }

  return (
    <div className='bg-[#141414] min-h-screen pb-20'>
      <OnboardingCheck />
      {loadFailed && (
        <div className='mx-4 md:mx-16 mt-24 mb-4 rounded-lg border border-yellow-600/50 bg-yellow-900/30 px-4 py-3 text-center text-yellow-200'>
          در حال حاضر ارتباط با سرور برقرار نیست؛ لطفاً کمی بعد دوباره تلاش کنید.
        </div>
      )}
      <HomePageClient initialWidgets={widgets} />
    </div>
  );
}
