import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import axios from 'axios';
import MovieInfo from '@/components/movies/MovieInfo';
import CommentSection from '@/components/comments/CommentSection';
import MovieRow from '@/components/movies/MovieRow';
import SeriesContentWrapper from '@/components/series/SeriesContentWrapper';
import { getSeriesBySlug, getSimilarContent, getMySubscription } from '@/lib/api';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { canAccessContent } from '@/lib/checkAccess';
import AccessDeniedMessage from '@/components/shared/AccessDeniedMessage';
import type { Movie } from '@/types';

// Personalized response (plan-filtered stream links) — never ISR-cache it.
export const dynamic = 'force-dynamic';

// Deduped per request so generateMetadata + page share one backend call.
const fetchSeries = cache(
  async (slug: string, token?: string) => getSeriesBySlug(slug, token),
);

function posterUrl(path?: string): string | undefined {
  if (!path) return undefined;
  return path.startsWith('http')
    ? path
    : `https://image.tmdb.org/t/p/w500${path}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    const res = await fetchSeries(id, session?.user?.accessToken);
    const series = res?.data;
    if (!series) return { title: 'سریال یافت نشد' };
    const title = series.title || series.name || 'سریال';
    const description =
      series.overview?.slice(0, 160) ||
      `تماشای آنلاین ${title} با زیرنویس و دوبله فارسی در IRFLIX.`;
    const image = posterUrl(series.backdrop_path || series.poster_path);
    return {
      title,
      description,
      openGraph: {
        title: `${title} | IRFLIX`,
        description,
        type: 'video.tv_show',
        locale: 'fa_IR',
        url: `/series/${series.slug || id}`,
        ...(image ? { images: [{ url: image, alt: title }] } : {}),
      },
    };
  } catch {
    return { title: 'سریال' };
  }
}

export default async function SeriesDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const token = session?.user?.accessToken;

  let series: Movie | null | undefined;
  try {
    const res = await fetchSeries(id, token);
    series = res?.data;
  } catch (error) {
    // Real 404 from the backend => real 404 page; anything else (backend
    // down, 5xx) degrades gracefully instead of hitting the root error page.
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      notFound();
    }
    return (
      <div className='bg-[#141414] min-h-screen flex items-center justify-center px-4'>
        <div className='rounded-lg border border-yellow-600/50 bg-yellow-900/30 px-6 py-4 text-center text-yellow-200'>
          در حال حاضر ارتباط با سرور برقرار نیست؛ لطفاً کمی بعد دوباره تلاش کنید.
        </div>
      </div>
    );
  }

  if (!series) {
    notFound();
  }

  // Subscription (access check) and similar titles are independent once the
  // series is known — fetch them in parallel instead of sequentially.
  const [userPlan, relatedSeries] = await Promise.all([
    (async (): Promise<string> => {
      if (!token) return 'Free';
      try {
        const subRes = await getMySubscription(token);
        return subRes.success && subRes.data?.isActive
          ? subRes.data.plan
          : 'Free';
      } catch {
        return 'Free';
      }
    })(),
    getSimilarContent(series._id, 'series')
      .then((res) => res?.data || [])
      .catch((): Movie[] => []),
  ]);

  const requiredLevel = series.access_level || 'Free';
  const hasAccess = canAccessContent(userPlan, requiredLevel, session?.user?.role);

  if (!hasAccess) {
    return (
      <div className='bg-[#141414] min-h-screen pt-20'>
        <AccessDeniedMessage requiredLevel={requiredLevel} userPlan={userPlan} />
      </div>
    );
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
