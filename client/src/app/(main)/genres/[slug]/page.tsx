"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getGenreBySlug, getMovies } from "@/lib/api";
import MovieGrid from "@/components/movies/MovieGrid";
import { Movie } from "@/types";

export default function GenrePage() {
  const { slug } = useParams();
  const [genre, setGenre] = useState<any>(null);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [series, setSeries] = useState<Movie[]>([]);
  const [activeTab, setActiveTab] = useState<"movies" | "series">("movies");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // 1. Get Genre
        const genreRes = await getGenreBySlug(slug as string);
        if (genreRes.success) {
          setGenre(genreRes.data);
          const genreId = genreRes.data._id;

          // 2. Get Series
          const seriesRes = await getMovies({
            type: "series",
            genre: genreId,
            limit: 20,
            sort: "-vote_average",
          });
          if (seriesRes.success) setSeries(seriesRes.data);

          // 3. Get Movies
          const moviesRes = await getMovies({
            type: "movie",
            genre: genreId,
            limit: 20,
            sort: "-vote_average",
          });
          if (moviesRes.success) setMovies(moviesRes.data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    if (slug && slug !== "undefined") fetchData();
  }, [slug]);

  if (loading)
    return (
      <div className="text-white text-center py-20">در حال بارگذاری...</div>
    );
  if (!genre)
    return <div className="text-white text-center py-20">ژانر یافت نشد</div>;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8 border-r-4 border-[var(--primary)] pr-4">
        {genre.image && (
          <img
            src={genre.image}
            alt={genre.name}
            className="w-12 h-12 object-contain"
          />
        )}
        <h1 className="text-3xl font-bold text-white">ژانر: {genre.name}</h1>
      </div>

      <div className="flex gap-4 mb-8 border-b border-gray-800 pb-4">
        <button
          onClick={() => setActiveTab("movies")}
          className={`pb-2 px-4 transition ${
            activeTab === "movies"
              ? "text-[var(--primary)] border-b-2 border-[var(--primary)] font-bold"
              : "text-gray-400 hover:text-white"
          }`}
        >
          فیلم‌ها
        </button>
        <button
          onClick={() => setActiveTab("series")}
          className={`pb-2 px-4 transition ${
            activeTab === "series"
              ? "text-[var(--primary)] border-b-2 border-[var(--primary)] font-bold"
              : "text-gray-400 hover:text-white"
          }`}
        >
          سریال‌ها
        </button>
      </div>

      <div>
        {activeTab === "movies" ? (
          <MovieGrid movies={movies} />
        ) : (
          <MovieGrid movies={series} />
        )}
      </div>
    </div>
  );
}
