'use client';

import Link from 'next/link';
import { FaPlay } from 'react-icons/fa';
import { Movie } from '@/types';

interface CollectionGridProps {
  items: any[]; // Collection items which might be flattened or have contentId
  showRank?: boolean;
}

export default function CollectionGrid({
  items,
  showRank,
}: CollectionGridProps) {
  if (!items || items.length === 0) {
    return (
      <div className='text-center text-gray-400 py-12'>موردی یافت نشد.</div>
    );
  }

  return (
    <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6'>
      {items.map((item, index) => {
        // Handle both flattened and nested structure
        const movie = item.contentId || item;
        const isMovie = item.contentType === 'Movie' || movie.title;
        const link = `/${isMovie ? 'movies' : 'series'}/${movie.slug}`;

        return (
          <Link
            key={movie._id || index}
            href={link}
            className='group block relative overflow-hidden rounded-lg'
          >
            <div className='aspect-[2/3] bg-gray-800 relative'>
              <img
                src={
                  movie.poster_path?.startsWith('http')
                    ? movie.poster_path
                    : movie.poster_path
                    ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                    : '/assets/images/placeholder.jpg'
                }
                alt={movie.title || movie.name}
                className='w-full h-full object-cover transition duration-300 group-hover:scale-110 group-hover:opacity-50'
              />

              {/* Rank Badge */}
              {showRank && (
                <div className='absolute top-2 right-2 w-8 h-8 bg-[var(--primary)] text-white font-bold flex items-center justify-center rounded-full shadow-lg z-10'>
                  {index + 1}
                </div>
              )}

              <div className='absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-300'>
                <div className='bg-[var(--primary)] p-4 rounded-full text-white shadow-lg transform scale-0 group-hover:scale-100 transition duration-300'>
                  <FaPlay size={20} />
                </div>
              </div>
              <div className='absolute top-2 left-2 bg-black/60 px-2 py-1 rounded text-xs text-yellow-400 font-bold'>
                ★ {movie.vote_average?.toFixed(1) || 'N/A'}
              </div>
            </div>
            <div className='mt-2'>
              <h3 className='text-white font-medium truncate group-hover:text-[var(--primary)] transition'>
                {movie.title || movie.name}
              </h3>
              <div className='flex items-center justify-between text-gray-500 text-xs mt-1'>
                <span>
                  {movie.release_date || movie.first_air_date
                    ? new Date(
                        movie.release_date || movie.first_air_date!
                      ).getFullYear()
                    : ''}
                </span>
                <span>{isMovie ? 'فیلم' : 'سریال'}</span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
