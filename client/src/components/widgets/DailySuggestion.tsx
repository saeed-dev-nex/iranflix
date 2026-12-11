'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FaPlay, FaStar, FaCalendar, FaClock } from 'react-icons/fa';

interface DailySuggestionProps {
  data: any[];
  settings?: any;
}

const DailySuggestion: React.FC<DailySuggestionProps> = ({
  data,
  settings = {},
}) => {
  if (!data || data.length === 0) return null;
  const movie = data[0];

  // Safely access settings with defaults
  const backgroundType = settings?.backgroundType || 'image';
  const backgroundColor = settings?.backgroundColor || '#000000';
  const gradientDirection = settings?.gradientDirection || 'to right';
  const gradientStart = settings?.gradientStart || '#000000';
  const gradientEnd = settings?.gradientEnd || '#000000';
  const backgroundImage = settings?.backgroundImage;
  const customTitle = settings?.customTitle || 'پیشنهاد ویژه امروز';

  // Compute background style
  const getBackgroundStyle = () => {
    if (backgroundType === 'color') {
      return { backgroundColor };
    }
    if (backgroundType === 'gradient') {
      return {
        background: `linear-gradient(${gradientDirection}, ${gradientStart}, ${gradientEnd})`,
      };
    }
    // Default: image
    const imgUrl =
      backgroundImage ||
      (movie.backdrop_path?.startsWith('http')
        ? movie.backdrop_path
        : `https://image.tmdb.org/t/p/original${movie.backdrop_path}`);
    return {
      backgroundImage: `url(${imgUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      filter: 'blur(20px)',
    };
  };

  return (
    <div className='container mx-auto px-4 my-12'>
      <div className='relative rounded-3xl overflow-hidden bg-gray-900 shadow-2xl border border-white/10'>
        {/* Background with Blur */}
        <div
          className='absolute inset-0 opacity-30'
          style={getBackgroundStyle()}
        ></div>

        <div className='relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 p-8 md:p-12 items-center'>
          {/* Poster */}
          <div className='md:col-span-4 lg:col-span-3'>
            <div className='relative aspect-[2/3] rounded-xl overflow-hidden shadow-2xl transform rotate-3 hover:rotate-0 transition-transform duration-500'>
              <Image
                src={
                  movie.poster_path?.startsWith('http')
                    ? movie.poster_path
                    : `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                }
                alt={movie.title || movie.name}
                fill
                className='object-cover'
              />
            </div>
          </div>

          {/* Content */}
          <div className='md:col-span-8 lg:col-span-9 text-white'>
            <div className='inline-block bg-primary/20 text-primary px-4 py-1 rounded-full text-sm font-bold mb-4 border border-primary/30'>
              {customTitle}
            </div>
            <h2 className='text-4xl md:text-5xl font-bold mb-4 leading-tight'>
              {movie.title || movie.name}
            </h2>

            <div className='flex flex-wrap items-center gap-6 text-sm text-gray-300 mb-6'>
              <div className='flex items-center gap-2'>
                <FaStar className='text-yellow-400' />
                <span className='text-white font-bold text-lg'>
                  {movie.vote_average?.toFixed(1)}
                </span>
              </div>
              <div className='flex items-center gap-2'>
                <FaCalendar />
                <span>
                  {new Date(
                    movie.release_date || movie.first_air_date
                  ).getFullYear()}
                </span>
              </div>
              {/* Add more metadata if available */}
            </div>

            <p className='text-gray-300 text-lg leading-relaxed mb-8 max-w-3xl line-clamp-3'>
              {movie.overview}
            </p>

            <div className='flex gap-4'>
              <Link
                href={`/${movie.type === 'series' ? 'series' : 'movies'}/${
                  movie.slug
                }`}
                className='flex items-center gap-2 bg-primary hover:bg-primary/90 text-white font-bold py-3 px-8 rounded-xl transition-all shadow-lg hover:shadow-primary/30'
              >
                <FaPlay />
                تماشای اکنون
              </Link>
              <button className='flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-bold py-3 px-8 rounded-xl transition-all backdrop-blur-sm'>
                اطلاعات بیشتر
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DailySuggestion;
