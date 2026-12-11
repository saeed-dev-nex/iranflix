'use client';

import { Movie } from '@/types';
import MovieCard from './MovieCard';

interface MovieGridProps {
  movies: Movie[];
}

export default function MovieGrid({ movies }: MovieGridProps) {
  if (!movies || movies.length === 0) {
    return (
      <div className='text-center text-gray-400 py-12'>موردی یافت نشد.</div>
    );
  }

  return (
    <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6'>
      {movies.map((movie) => (
        <div key={movie._id} className='h-full'>
          <MovieCard movie={movie} />
        </div>
      ))}
    </div>
  );
}
