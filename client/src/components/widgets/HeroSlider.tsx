'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Autoplay } from 'swiper/modules';
import {
  FaPlay,
  FaEye,
  FaHeart,
  FaChevronLeft,
  FaChevronRight,
} from 'react-icons/fa';
import type { Swiper as SwiperType } from 'swiper';
import 'swiper/css';
import 'swiper/css/navigation';
import type { Movie } from '@/types';

interface HeroSliderProps {
  data?: Movie[];
  title?: string;
}

const HeroSlider = ({ data, title }: HeroSliderProps) => {
  const [swiperInstance, setSwiperInstance] = useState<SwiperType | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  if (!data || data.length === 0) return null;

  return (
    <div className='relative w-full h-[85vh] md:h-[95vh] group overflow-hidden'>
      <Swiper
        modules={[Navigation, Autoplay]}
        autoplay={{ delay: 6000, disableOnInteraction: false }}
        loop={data.length > 1}
        className='h-full w-full'
        onSwiper={setSwiperInstance}
        onSlideChange={(swiper) => setActiveIndex(swiper.realIndex)}
      >
        {data.map((item, index) => (
          <SwiperSlide key={item._id} className='relative h-full w-full'>
            {/* Background Image */}
            <div className='absolute inset-0'>
              <Image
                src={
                  item.backdrop_path?.startsWith('http')
                    ? item.backdrop_path
                    : item.backdrop_path
                    ? `https://image.tmdb.org/t/p/original${item.backdrop_path}`
                    : '/assets/images/placeholder.jpg'
                }
                alt={item.title || item.name || ''}
                fill
                className='object-cover'
                priority={index === 0}
                unoptimized
              />
              {/* Dark Overlays */}
              <div className='absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent' />
              <div className='absolute inset-0 bg-gradient-to-r from-black/80 via-transparent to-black/80' />
            </div>

            {/* Center Play Button */}
            <div className='absolute inset-0 flex items-center justify-center'>
              <Link
                href={`/${item.type === 'series' ? 'series' : 'movies'}/${
                  item.slug
                }`}
                className='group/play relative'
              >
                {/* Pulsing Ring */}
                <div className='absolute inset-0 rounded-full bg-orange-500/30 animate-ping' />

                {/* Main Button */}
                <div className='relative w-20 h-20 md:w-28 md:h-28 bg-gradient-to-br from-orange-500 to-orange-600 rounded-full flex items-center justify-center shadow-2xl shadow-orange-500/50 transition-all duration-300 group-hover/play:scale-110 group-hover/play:shadow-orange-500/70 border-4 border-white/20'>
                  <FaPlay className='text-white text-2xl md:text-3xl ml-2' />
                </div>

                {/* Watch Now Label */}
                <div className='absolute -bottom-10 left-1/2 -translate-x-1/2 whitespace-nowrap'>
                  <span className='bg-orange-500 text-white px-5 py-1.5 rounded-full font-bold text-xs md:text-sm shadow-lg'>
                    WATCH NOW
                  </span>
                </div>
              </Link>
            </div>

            {/* Bottom Content */}
            <div className='absolute bottom-0 left-0 right-0 p-4 md:p-8 pb-24 md:pb-32'>
              <div className='max-w-7xl mx-auto'>
                <div className='flex items-center gap-2 md:gap-3 mb-2 md:mb-3'>
                  <span className='bg-orange-500 text-white px-3 py-1 rounded text-[10px] md:text-xs font-bold uppercase tracking-wider'>
                    {item.type === 'series' ? 'سریال' : 'فیلم'}
                  </span>
                  {item.vote_average > 0 && (
                    <span className='flex items-center gap-1 text-yellow-400 font-bold text-xs md:text-sm'>
                      ★ {item.vote_average.toFixed(1)}
                    </span>
                  )}
                  <span className='text-gray-300 text-xs md:text-sm'>
                    {new Date(
                      item.release_date || item.first_air_date || 0
                    ).getFullYear()}
                  </span>
                </div>

                <h2 className='text-3xl md:text-5xl lg:text-6xl font-black text-white leading-tight mb-2 md:mb-3 drop-shadow-2xl'>
                  {item.title || item.name}
                </h2>

                <p className='text-sm md:text-lg text-gray-200 max-w-2xl line-clamp-2 leading-relaxed drop-shadow-lg'>
                  {item.overview}
                </p>

                {/* Quick Stats */}
                <div className='flex items-center gap-4 md:gap-6 mt-3 md:mt-4'>
                  <div className='flex items-center gap-1.5 text-gray-300'>
                    <FaEye className='text-orange-500 text-xs md:text-sm' />
                    <span className='text-xs md:text-sm font-semibold'>
                      {item.vote_average ? '50' : '12'}K
                    </span>
                  </div>
                  <div className='flex items-center gap-1.5 text-gray-300'>
                    <FaHeart className='text-orange-500 text-xs md:text-sm' />
                    <span className='text-xs md:text-sm font-semibold'>
                      {item.vote_average ? '265' : '86'}
                    </span>
                  </div>
                  <div className='text-gray-300 text-xs md:text-sm font-semibold'>
                    {new Date(
                      item.release_date || item.first_air_date || 0
                    ).toLocaleDateString('fa-IR')}
                  </div>
                </div>
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>

      {/* Custom Navigation Buttons */}
      <button
        onClick={() => swiperInstance?.slidePrev()}
        className='absolute left-4 md:left-8 top-1/2 -translate-y-1/2 z-30 w-12 h-12 md:w-14 md:h-14 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-all duration-300 border border-white/20 hover:scale-110 group/nav'
        aria-label='Previous'
      >
        <FaChevronLeft className='text-white text-lg group-hover/nav:scale-110 transition-transform' />
      </button>

      <button
        onClick={() => swiperInstance?.slideNext()}
        className='absolute right-4 md:right-8 top-1/2 -translate-y-1/2 z-30 w-12 h-12 md:w-14 md:h-14 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-all duration-300 border border-white/20 hover:scale-110 group/nav'
        aria-label='Next'
      >
        <FaChevronRight className='text-white text-lg group-hover/nav:scale-110 transition-transform' />
      </button>

      {/* Bottom Thumbnails - Scrollable */}
      <div className='absolute bottom-2 md:bottom-4 left-0 right-0 z-20'>
        <div className='max-w-7xl mx-auto px-4 md:px-8'>
          <div className='flex gap-2 md:gap-3 overflow-x-auto scrollbar-hide pb-2'>
            {data.map((item, index) => (
              <button
                key={item._id}
                onClick={() => swiperInstance?.slideToLoop(index)}
                className={`relative flex-shrink-0 w-24 md:w-32 lg:w-40 aspect-video rounded-md md:rounded-lg overflow-hidden transition-all duration-300 group/thumb border-2 ${
                  activeIndex === index
                    ? 'border-orange-500 scale-105 shadow-xl shadow-orange-500/50'
                    : 'border-white/20 hover:border-white/40 hover:scale-105'
                }`}
              >
                <Image
                  src={
                    item.backdrop_path?.startsWith('http')
                      ? item.backdrop_path
                      : item.backdrop_path
                      ? `https://image.tmdb.org/t/p/w300${item.backdrop_path}`
                      : '/assets/images/placeholder.jpg'
                  }
                  alt={item.title || item.name || ''}
                  fill
                  className='object-cover transition-transform duration-300 group-hover/thumb:scale-110'
                  unoptimized
                />
                {/* Overlay */}
                <div className='absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent' />

                {/* Title */}
                <div className='absolute bottom-0 left-0 right-0 p-1.5 md:p-2'>
                  <h3 className='text-white font-bold text-[10px] md:text-xs line-clamp-1 drop-shadow-lg'>
                    {item.title || item.name}
                  </h3>
                </div>

                {/* Active Indicator */}
                {activeIndex === index && (
                  <div className='absolute top-1 right-1 w-2 h-2 bg-orange-500 rounded-full animate-pulse shadow-lg shadow-orange-500/50' />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroSlider;
