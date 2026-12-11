import FilterBar from "@/components/movies/FilterBar";
import InfiniteMovieGrid from "@/components/movies/InfiniteMovieGrid";
import { getMovies } from "@/lib/api";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface MoviesPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function MoviesPage({ searchParams }: MoviesPageProps) {
  const params = await searchParams;

  const genreId = typeof params.genre === "string" ? params.genre : undefined;
  const sortBy = typeof params.sort === "string" ? params.sort : "latest";
  const year = typeof params.year === "string" ? params.year : undefined;

  console.log("Movies Page - Search Params:", { genreId, sortBy, year });

  const moviesData = await getMovies({
    genreId,
    sortBy,
    year,
    limit: 20,
  });
  const movies = moviesData?.data || [];

  console.log("Movies fetched:", movies.length);

  return (
    <div className="bg-[#141414] min-h-screen px-4 md:px-16 py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-white border-r-4 border-[var(--primary)] pr-4">
          فیلم‌ها
        </h1>
      </div>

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
