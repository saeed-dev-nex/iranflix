'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Autoplay } from 'swiper/modules';
import { FaPlay, FaStar, FaMagic } from 'react-icons/fa';
import { Movie } from '@/types';
import 'swiper/css';
import 'swiper/css/navigation';

interface SmartWidgetProps {
  data: (Movie & { progress?: number; duration?: number })[];
  title: string;
}

const SmartWidget: React.FC<SmartWidgetProps> = ({ data, title }) => {
  if (!data || data.length === 0) return null;

  return (
    <div className='container mx-auto px-4 py-8 relative'>
      <div className='absolute inset-0 bg-primary/5 blur-3xl rounded-full -z-10 opacity-30 pointer-events-none' />

      <div className='flex items-center justify-between mb-6'>
        <h2 className='text-2xl font-bold text-white border-r-4 border-primary pr-4 flex items-center gap-3'>
          {title}
          <div className='bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1 shadow-lg animate-pulse'>
            <FaMagic />
            <span>پیشنهاد هوشمند</span>
          </div>
        </h2>
      </div>

      <Swiper
        modules={[Navigation, Autoplay]}
        spaceBetween={20}
        slidesPerView={2}
        navigation
        autoplay={{ delay: 5000, disableOnInteraction: false }}
        breakpoints={{
          640: { slidesPerView: 3 },
          768: { slidesPerView: 4 },
          1024: { slidesPerView: 5 },
          1280: { slidesPerView: 6 },
        }}
        className='movie-swiper py-4 '
      >
        {data.map((movie) => (
          <SwiperSlide key={movie._id}>
            <Link
              href={`/${movie.type === 'series' ? 'series' : 'movies'}/${
                movie.slug
              }`}
              className='group block relative aspect-[2/3] overflow-hidden rounded-xl bg-gray-900 shadow-lg transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_0_20px_rgba(236,72,153,0.4)] border border-white/10 hover:border-pink-500/50'
            >
              <Image
                src={
                  movie.poster_path?.startsWith('http')
                    ? movie.poster_path
                    : movie.poster_path
                    ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                    : '/assets/images/placeholder.jpg'
                }
                alt={movie.title || movie.name || ''}
                fill
                unoptimized
                className='object-cover transition-transform duration-500 group-hover:scale-110'
              />

              <div className='absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-3'>
                <div className='w-12 h-12 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 flex items-center justify-center text-white shadow-lg transform scale-0 group-hover:scale-100 transition-transform duration-300 delay-100'>
                  <FaPlay className='ml-1' />
                </div>
                <div className='text-center px-2 transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300 delay-150'>
                  <h3 className='text-white font-bold text-sm line-clamp-2 mb-1'>
                    {movie.title || movie.name}
                  </h3>
                  <div className='flex items-center justify-center gap-2 text-xs text-gray-300'>
                    <span>
                      {new Date(
                        movie.release_date || movie.first_air_date || 0
                      ).getFullYear()}
                    </span>
                    {movie.vote_average > 0 && (
                      <span className='flex items-center gap-1 text-yellow-400'>
                        <FaStar size={10} /> {movie.vote_average.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className='absolute top-2 right-2 bg-black/60 backdrop-blur-sm px-2 py-1 rounded-md text-xs text-yellow-400 font-bold flex items-center gap-1'>
                <FaStar size={10} /> {movie.vote_average?.toFixed(1) || 'N/A'}
              </div>

              {(movie.progress ?? 0) > 0 && (movie.duration ?? 0) > 0 && (
                <div className='absolute bottom-0 left-0 right-0 h-1.5 bg-gray-800 overflow-hidden'>
                  <div
                    className='h-full bg-primary transition-all duration-300'
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, ((movie.progress ?? 0) / (movie.duration ?? 1)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              )}
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
};

export default SmartWidget;
