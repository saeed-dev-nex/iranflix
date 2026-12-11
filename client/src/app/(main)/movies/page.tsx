import type { Metadata } from "next";
import FilterBar from "@/components/movies/FilterBar";
import InfiniteMovieGrid from "@/components/movies/InfiniteMovieGrid";
import { getMovies } from "@/lib/api";
import type { Movie } from "@/types";

export const metadata: Metadata = {
  title: "فیلم‌ها",
  description: "تماشای آنلاین فیلم‌های ایرانی و خارجی با زیرنویس و دوبله فارسی در IRFLIX.",
  openGraph: {
    title: "فیلم‌ها | IRFLIX",
    description: "تماشای آنلاین فیلم‌های ایرانی و خارجی با زیرنویس و دوبله فارسی در IRFLIX.",
    type: "website",
    locale: "fa_IR",
    url: "/movies",
  },
};

// Filtered by searchParams; single consistent config (no revalidate alongside).
export const dynamic = "force-dynamic";

interface MoviesPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function MoviesPage({ searchParams }: MoviesPageProps) {
  const params = await searchParams;

  const genreId = typeof params.genre === "string" ? params.genre : undefined;
  const sortBy = typeof params.sort === "string" ? params.sort : "latest";
  const year = typeof params.year === "string" ? params.year : undefined;

  let movies: Movie[] = [];
  let loadFailed = false;
  try {
    const res = await getMovies({
      genreId,
      sortBy,
      year,
      limit: 20,
      type: "movie",
    });
    movies = res?.data || [];
  } catch {
    loadFailed = true;
  }

  return (
    <div className="bg-[#141414] min-h-screen px-4 md:px-16 py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-white border-r-4 border-[var(--primary)] pr-4">
          فیلم‌ها
        </h1>
      </div>

      {loadFailed && (
        <div className="mb-8 rounded-lg border border-yellow-600/50 bg-yellow-900/30 px-4 py-3 text-center text-yellow-200">
          در حال حاضر ارتباط با سرور برقرار نیست؛ لطفاً کمی بعد دوباره تلاش کنید.
        </div>
      )}

      <div className="mb-8">
        <FilterBar />
      </div>

      <InfiniteMovieGrid
        initialMovies={movies}
        genreId={genreId}
        sortBy={sortBy}
        year={year}
        type="movie"
      />
    </div>
  );
}
