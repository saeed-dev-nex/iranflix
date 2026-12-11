import { getWidgets } from '@/lib/api';
import OnboardingCheck from '@/components/onboarding/OnboardingCheck';
import HomePageClient from '@/components/HomePageClient';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export const revalidate = 60; // Revalidate every 60 seconds

export default async function Home() {
  const session = await getServerSession(authOptions);
  // Pass the access token if available, so value-added widgets (Smart Widget) can work
  const widgets = await getWidgets(session?.user?.accessToken);

  return (
    <div className='bg-[#141414] min-h-screen pb-20'>
      <OnboardingCheck />
      <HomePageClient initialWidgets={widgets?.data || []} />
    </div>
  );
}
