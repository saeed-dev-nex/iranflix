import type { MetadataRoute } from 'next';
import { getMovies } from '@/lib/api';

const siteUrl = (
  process.env.NEXTAUTH_URL || 'http://localhost:3000'
).replace(/\/$/, '');

// Regenerate at most hourly; dynamic entries are best-effort so a backend
// outage (including at build time) still yields the static routes.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${siteUrl}/movies`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/series`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/collections`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${siteUrl}/genres`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${siteUrl}/blog`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${siteUrl}/pricing`, changeFrequency: 'monthly', priority: 0.6 },
  ];

  const dynamicRoutes: MetadataRoute.Sitemap = [];
  for (const type of ['movie', 'series'] as const) {
    try {
      const res = await getMovies({ type, limit: 100, sortBy: 'latest' });
      for (const item of res?.data || []) {
        if (!item.slug) continue;
        dynamicRoutes.push({
          url: `${siteUrl}/${type === 'movie' ? 'movies' : 'series'}/${encodeURIComponent(item.slug)}`,
          ...(item.createdAt
            ? { lastModified: new Date(item.createdAt) }
            : {}),
          changeFrequency: 'weekly',
          priority: 0.8,
        });
      }
    } catch {
      // Backend unavailable — static routes only.
    }
  }

  return [...staticRoutes, ...dynamicRoutes];
}
