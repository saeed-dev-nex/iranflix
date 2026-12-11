'use client';

import Link from 'next/link';
import { FaPlay, FaHeart, FaRegHeart, FaPlus } from 'react-icons/fa';
import { Movie } from '@/types';
import { useState } from 'react';
import { useSession } from 'next-auth/react';
import AddToPlaylistModal from '@/components/shared/AddToPlaylistModal';
import { useFavorites } from '@/hooks/useFavorites';
import { getAccessConfig } from '@/lib/checkAccess';
import Image from 'next/image';

interface MovieCardProps {
  movie: Movie;
}

export default function MovieCard({ movie }: MovieCardProps) {
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const { data: session } = useSession();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [loadingFav, setLoadingFav] = useState(false);

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      setLoadingFav(true);
      await toggleFavorite(
        movie._id,
        movie.type === 'series' ? 'TVSeries' : 'Movie'
      );
    } finally {
      setLoadingFav(false);
    }
  };

  const openPlaylistModal = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!session) {
      alert('برای افزودن به لیست پخش لطفا وارد شوید.');
      return;
    }
    setShowPlaylistModal(true);
  };

  const favorited = isFavorite(movie._id);
  const accessConfig = getAccessConfig(movie.access_level || 'Free');

  const releaseYear =
    movie.release_date || movie.first_air_date
      ? new Date(movie.release_date || movie.first_air_date!).getFullYear()
      : null;

  return (
    <>
      <Link
        href={
          movie.slug
            ? `/${movie.type === 'series' ? 'series' : 'movies'}/${movie.slug}`
            : '#'
        }
        className='group relative block h-full w-full overflow-hidden rounded-2xl bg-gray-900 shadow-md transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl'
      >
        {/* Poster Image */}
        <div className='relative aspect-[2/3] w-full overflow-hidden'>
          <Image
            fill
            src={
              movie.poster_path?.startsWith('http')
                ? movie.poster_path
                : movie.poster_path
                ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                : '/assets/images/placeholder.jpg'
            }
            alt={movie.title || movie.name || ''}
            className='h-full w-full object-cover transition-transform duration-700 ease-in-out group-hover:scale-110'
            sizes='(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 20vw'
            unoptimized
          />

          {/* Gradient Overlay - Always visible but darker on hover */}
          <div className='absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-80' />

          {/* Active Hover Overlay (Glassmorphism) */}
          <div className='absolute inset-0 flex flex-col items-center justify-center bg-black/40 opacity-0 backdrop-blur-[2px] transition-all duration-300 group-hover:opacity-100'>
            {/* Play Button */}
            <div className='mb-4 flex h-14 w-14 transform items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/40 transition-all duration-300 hover:scale-110 hover:bg-red-600 group-hover:translate-y-0 translate-y-4'>
              <FaPlay className='ml-1' size={20} />
            </div>

            {/* Action Buttons */}
            <div className='flex gap-3 translate-y-4 transition-transform duration-300 group-hover:translate-y-0 delay-75'>
              <button
                onClick={handleToggleFavorite}
                className={`group/btn flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 backdrop-blur-md transition-all hover:border-[var(--primary)] hover:bg-[var(--primary)] text-white`}
                title='افزودن به علاقه‌مندی‌ها'
              >
                {favorited ? (
                  <FaHeart
                    className='text-red-500 group-hover/btn:text-white'
                    size={16}
                  />
                ) : (
                  <FaRegHeart size={16} />
                )}
              </button>
              <button
                onClick={openPlaylistModal}
                className='flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 backdrop-blur-md transition-all hover:scale-110 hover:bg-white hover:text-black'
                title='افزودن به لیست پخش'
              >
                <FaPlus size={16} />
              </button>
            </div>
          </div>

          {/* Top Badges */}
          <div className='absolute left-3 top-3 flex flex-col gap-2'>
            {/* Access Badge */}
            <div
              className={`overflow-hidden rounded-lg backdrop-blur-md shadow-lg border border-white/10 ${
                movie.access_level === 'Exclusive'
                  ? 'bg-fuchsia-600/80'
                  : movie.access_level === 'Special'
                  ? 'bg-amber-500/80'
                  : movie.access_level === 'Silver'
                  ? 'bg-slate-500/80'
                  : 'bg-emerald-500/80'
              }`}
            >
              <span className='px-3 py-1 text-[10px] font-bold text-white uppercase tracking-wider'>
                {accessConfig.label}
              </span>
            </div>
          </div>

          <div className='absolute right-3 top-3'>
            <div className='flex items-center gap-1 rounded-lg bg-black/50 px-2 py-1 backdrop-blur-md border border-white/10 shadow-sm'>
              <span className='text-yellow-400 text-xs'>★</span>
              <span className='text-xs font-bold text-white'>
                {movie.vote_average?.toFixed(1) || 'N/A'}
              </span>
            </div>

            {movie.quality && (
              <div className='mt-2 flex justify-end'>
                <div className='rounded bg-white/20 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase backdrop-blur-sm'>
                  {movie.quality}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Content Info */}
        <div className='absolute bottom-0 w-full p-4 transition-transform duration-300 transform translate-y-2 group-hover:translate-y-0'>
          <h3 className='truncate text-lg font-bold text-white drop-shadow-md'>
            {movie.title || movie.name}
          </h3>

          <div className='flex items-center gap-3 text-xs font-medium text-gray-300 mt-1 opacity-80 group-hover:opacity-100 transition-opacity'>
            <span>{releaseYear}</span>
            <span className='h-1 w-1 rounded-full bg-gray-500'></span>
            <span className='uppercase'>
              {movie.type === 'series' ? 'سریال' : 'فیلم'}
            </span>
            {movie.runtime && (
              <>
                <span className='h-1 w-1 rounded-full bg-gray-500'></span>
                <span>{movie.runtime} min</span>
              </>
            )}
          </div>
        </div>
      </Link>

      <AddToPlaylistModal
        isOpen={showPlaylistModal}
        onClose={() => setShowPlaylistModal(false)}
        contentId={movie._id}
        contentType={movie.type === 'series' ? 'TVSeries' : 'Movie'}
      />
    </>
  );
}
