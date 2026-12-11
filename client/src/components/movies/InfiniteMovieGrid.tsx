"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import MovieGrid from "./MovieGrid";
import { getMovies } from "@/lib/api";
import { Movie } from "@/types";

const PAGE_SIZE = 20;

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
  // A short (or empty) first page means there is nothing more to load.
  const [hasMore, setHasMore] = useState(initialMovies.length >= PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const observer = useRef<IntersectionObserver | null>(null);

  // Refs mirror the latest state/props so the IntersectionObserver callback
  // never acts on stale page/hasMore/loading values.
  const stateRef = useRef({ page, hasMore, loading, loadError, genreId, sortBy, year, type });
  stateRef.current = { page, hasMore, loading, loadError, genreId, sortBy, year, type };

  // New server-rendered first page (filter/sort change) resets the grid.
  const prevInitialRef = useRef(initialMovies);
  useEffect(() => {
    if (prevInitialRef.current === initialMovies) return;
    prevInitialRef.current = initialMovies;
    setMovies(initialMovies);
    setPage(2);
    setHasMore(initialMovies.length >= PAGE_SIZE);
    setLoadError(false);
  }, [initialMovies]);

  const loadMoreMovies = useCallback(async (force = false) => {
    const s = stateRef.current;
    // After an error only the retry button (force) refetches — otherwise a
    // still-visible sentinel would loop retries against a down backend.
    if (s.loading || !s.hasMore || (s.loadError && !force)) return;
    setLoading(true);
    setLoadError(false);
    try {
      const res = await getMovies({
        genreId: s.genreId,
        sortBy: s.sortBy,
        year: s.year,
        type: s.type,
        page: s.page,
        limit: PAGE_SIZE,
      });

      const data = res.data || [];
      if (data.length > 0) {
        setMovies((prev) => {
          const newMovies = data.filter(
            (m) => !prev.some((p) => p._id === m._id)
          );
          return [...prev, ...newMovies];
        });
        setPage((prev) => prev + 1);
      }
      if (data.length < PAGE_SIZE) setHasMore(false);
    } catch {
      // Keep hasMore/page untouched so retry refetches the same page.
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMoreRef = useRef(loadMoreMovies);
  loadMoreRef.current = loadMoreMovies;

  const lastMovieElementRef = useCallback((node: HTMLDivElement | null) => {
    if (observer.current) observer.current.disconnect();
    if (!node) return;
    observer.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        void loadMoreRef.current();
      }
    });
    observer.current.observe(node);
  }, []);

  if (movies.length === 0) {
    return (
      <div className="text-center text-gray-400 py-16">
        موردی برای نمایش یافت نشد.
      </div>
    );
  }

  return (
    <div>
      <MovieGrid movies={movies} />
      {loading && (
        <div className="text-center text-white py-4">در حال بارگذاری...</div>
      )}
      {loadError && !loading && (
        <div className="text-center py-4">
          <p className="text-yellow-200 mb-3">
            بارگذاری موارد بیشتر ناموفق بود.
          </p>
          <button
            type="button"
            onClick={() => void loadMoreMovies(true)}
            className="rounded-lg bg-[var(--primary)] px-5 py-2 font-medium text-white transition hover:opacity-90"
          >
            تلاش دوباره
          </button>
        </div>
      )}
      <div ref={lastMovieElementRef} className="h-10" />
    </div>
  );
}
