import FilterBar from "@/components/movies/FilterBar";
import InfiniteMovieGrid from "@/components/movies/InfiniteMovieGrid";
import api from "@/lib/axios";
import { ApiResponse, Movie } from "@/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface SeriesPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function SeriesPage({ searchParams }: SeriesPageProps) {
  const params = await searchParams;

  const genreId = typeof params.genre === "string" ? params.genre : undefined;
  const sortBy = typeof params.sort === "string" ? params.sort : "latest";
  const year = typeof params.year === "string" ? params.year : undefined;

  console.log("Series Page - Search Params:", { genreId, sortBy, year });

  // Fetch series directly
  const { data } = await api.get<ApiResponse<Movie[]>>("/series", {
    params: {
      genreId,
      sortBy,
      year,
      limit: 20,
    },
  });
  const series = data?.data || [];

  console.log("Series fetched:", series.length);

  return (
    <div className="bg-[#141414] min-h-screen px-4 md:px-16 py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-white border-r-4 border-[var(--primary)] pr-4">
          سریال‌ها
        </h1>
      </div>

      <div className="mb-8">
        <FilterBar />
      </div>

      <InfiniteMovieGrid
        initialMovies={series}
        genreId={genreId}
        sortBy={sortBy}
        year={year}
        type="series"
      />
    </div>
  );
}
