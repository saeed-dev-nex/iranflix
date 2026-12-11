import MovieInfo from '@/components/movies/MovieInfo';
import MovieTabs from '@/components/movies/MovieTabs';
import CommentSection from '@/components/comments/CommentSection';
import MovieRow from '@/components/movies/MovieRow';
import SeriesContentWrapper from '@/components/series/SeriesContentWrapper';
import { getSeriesBySlug, getSimilarContent } from '@/lib/api';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { canAccessContent } from '@/lib/checkAccess';
import AccessDeniedMessage from '@/components/shared/AccessDeniedMessage';
import { getMySubscription } from '@/lib/api';
import type { Movie } from '@/types';

// Personalized response (plan-filtered stream links) — never ISR-cache it.
export const dynamic = 'force-dynamic';

export default async function SeriesDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getServerSession(authOptions);

  const seriesResponse = await getSeriesBySlug(id, session?.user?.accessToken);
  const series = seriesResponse?.data;

  // Access Control Logic
  let userPlan = 'Free';
  if (session?.user?.accessToken) {
    try {
      const subRes = await getMySubscription(session.user.accessToken);
      if (subRes.success && subRes.data?.isActive) {
        userPlan = subRes.data.plan;
      }
    } catch (e) {
      console.error('Failed to fetch subscription for access check', e);
    }
  }

  // Determine required level (default Free)
  const requiredLevel = series?.access_level || 'Free';
  const hasAccess = canAccessContent(userPlan, requiredLevel);

  if (!series) {
    return (
      <div className='min-h-screen flex items-center justify-center text-white'>
        سریال مورد نظر یافت نشد.
      </div>
    );
  }

  // If access denied, show lock screen
  if (!hasAccess) {
    return (
      <div className='bg-[#141414] min-h-screen pt-20'>
        <AccessDeniedMessage
          requiredLevel={requiredLevel}
          userPlan={userPlan}
        />
      </div>
    );
  }

  let relatedSeries: Movie[] = [];
  if (series) {
    const relatedSeriesResponse = await getSimilarContent(series._id, 'series');
    relatedSeries = relatedSeriesResponse?.data || [];
  }

  return (
    <div className='bg-[#141414] min-h-screen pb-20'>
      <MovieInfo movie={series} />

      <div className='mt-8 space-y-8'>
        <SeriesContentWrapper series={series as any} />

        <div className='border-t border-gray-800 my-8'></div>

        <CommentSection targetId={series._id} targetModel='TVSeries' />

        <div className='border-t border-gray-800 my-8'></div>

        <MovieRow title='سریال‌های مشابه' movies={relatedSeries} />
      </div>
    </div>
  );
}
