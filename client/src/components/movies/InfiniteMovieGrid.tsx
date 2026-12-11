"use client";

import { useState, useRef, useCallback } from "react";
import MovieGrid from "./MovieGrid";
import { getMovies } from "@/lib/api";
import { Movie } from "@/types";

interface InfiniteMovieGridProps {
  initialMovies: Movie[];
  genreId?: string;
  sortBy?: string;
  year?: string;
  type?: "movie" | "series";
}

export default function InfiniteMovieGrid({
  initialMovies,
  genreId,
  sortBy,
  year,
  type = "movie",
}: InfiniteMovieGridProps) {
  const [movies, setMovies] = useState<Movie[]>(initialMovies);
  const [page, setPage] = useState(2);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const observer = useRef<IntersectionObserver | null>(null);

  const lastMovieElementRef = useCallback(
    (node: HTMLDivElement) => {
      if (loading) return;
      if (observer.current) observer.current.disconnect();
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          loadMoreMovies();
        }
      });
      if (node) observer.current.observe(node);
    },
    [loading, hasMore]
  );

  const loadMoreMovies = async () => {
    setLoading(true);
    try {
      const res = await getMovies({
        genreId,
        sortBy,
        year,
        type,
        page,
        limit: 20,
      });

      if (res.data && res.data.length > 0) {
        setMovies((prev) => {
          const newMovies = res.data.filter(
            (m) => !prev.some((p) => p._id === m._id)
          );
          return [...prev, ...newMovies];
        });
        setPage((prev) => prev + 1);
        if (res.data.length < 20) setHasMore(false);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error("Error loading more movies:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <MovieGrid movies={movies} />
      {loading && (
        <div className="text-center text-white py-4">در حال بارگذاری...</div>
      )}
      <div ref={lastMovieElementRef} className="h-10" />
    </div>
  );
}
