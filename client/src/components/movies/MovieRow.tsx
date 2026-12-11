'use client';

import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation } from 'swiper/modules';
import Link from 'next/link';
import { Movie } from '@/types';
import MovieCard from './MovieCard';

interface MovieRowProps {
  title: string;
  movies: Movie[];
}

export default function MovieRow({ title, movies }: MovieRowProps) {
  if (!movies || movies.length === 0) return null;

  return (
    <div className='py-8 px-4 md:px-16 space-y-4'>
      <div className='flex items-center justify-between'>
        <h2 className='text-2xl font-bold text-white border-r-4 border-[var(--primary)] pr-4'>
          {title}
        </h2>
        <Link
          href='/movies'
          className='text-sm text-gray-400 hover:text-white transition'
        >
          مشاهده همه
        </Link>
      </div>

      <Swiper
        modules={[Navigation]}
        navigation
        spaceBetween={20}
        slidesPerView={2}
        breakpoints={{
          640: { slidesPerView: 3 },
          768: { slidesPerView: 4 },
          1024: { slidesPerView: 5 },
          1280: { slidesPerView: 6 },
        }}
        className='movie-swiper'
      >
        {movies.map((movie) => (
          <SwiperSlide key={movie._id} className='pb-2'>
            <div className='h-full'>
              <MovieCard movie={movie} />
            </div>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
