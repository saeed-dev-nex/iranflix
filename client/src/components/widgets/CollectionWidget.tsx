'use client';

import React from 'react';
import Link from 'next/link';
import { FaPlay, FaInfoCircle, FaChevronRight } from 'react-icons/fa';
import { Swiper, SwiperSlide } from 'swiper/react';
import {
  Navigation,
  Pagination,
  Autoplay,
  EffectCoverflow,
} from 'swiper/modules';
import { motion } from 'framer-motion';
import type { Collection } from '@/types';

// Import Swiper styles
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import 'swiper/css/effect-coverflow';

interface CollectionWidgetProps {
  data?: Collection | null;
  settings?: {
    background?: { type: string; value: string };
  } | null;
  title?: string;
}

const CollectionWidget: React.FC<CollectionWidgetProps> = ({
  data,
  settings,
  title,
}) => {
  if (!data || !data.items || data.items.length === 0) return null;

  const collection = data;
  const items = collection.items;
  const background = settings?.background || collection.background;

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.8 } },
  };

  const textVariants = {
    hidden: { x: -50, opacity: 0 },
    visible: { x: 0, opacity: 1, transition: { delay: 0.3, duration: 0.6 } },
  };

  return (
    <motion.div
      initial='hidden'
      whileInView='visible'
      viewport={{ once: true, amount: 0.2 }}
      variants={containerVariants}
      className='relative w-full py-16 md:py-24 overflow-hidden'
    >
      {/* Dynamic Background */}
      <div className='absolute inset-0 z-0'>
        {background?.type === 'image' ? (
          <motion.div
            className='w-full h-full'
            initial={{ scale: 1.1 }}
            whileInView={{ scale: 1 }}
            transition={{
              duration: 10,
              repeat: Infinity,
              repeatType: 'reverse',
            }}
          >
            <img
              src={background.value}
              alt={title || collection.name}
              className='w-full h-full object-cover opacity-20 blur-sm'
            />
          </motion.div>
        ) : (
          <div
            className='w-full h-full'
            style={{
              background:
                background?.type === 'gradient'
                  ? background.value
                  : background?.value || '#0f0f0f',
            }}
          />
        )}
        {/* Gradient Overlays */}
        <div className='absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/80 to-transparent z-10' />
        <div className='absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-[#141414] z-10' />
      </div>

      <div className='relative z-20 container mx-auto px-4 md:px-8 flex flex-col lg:flex-row items-center gap-12'>
        {/* Text Content */}
        <motion.div
          variants={textVariants}
          className='lg:w-1/3 text-center lg:text-right space-y-6'
        >
          <h2 className='text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400 leading-tight'>
            {title || collection.name}
          </h2>

          {collection.description && (
            <p className='text-gray-300 text-lg leading-relaxed line-clamp-3'>
              {collection.description}
            </p>
          )}

          <Link
            href={`/collections/${collection.slug}`}
            className='inline-flex items-center gap-3 px-8 py-3 bg-[var(--primary)] text-white rounded-full font-bold text-lg hover:bg-white hover:text-[var(--primary)] transition-all duration-300 shadow-[0_0_20px_rgba(var(--primary-rgb),0.5)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)] group'
          >
            <span>مشاهده کامل کالکشن</span>
            <FaChevronRight className='group-hover:-translate-x-1 transition-transform' />
          </Link>
        </motion.div>

        {/* Swiper Carousel */}
        <div className='lg:w-2/3 w-full'>
          <Swiper
            effect={'coverflow'}
            grabCursor={true}
            centeredSlides={true}
            slidesPerView={'auto'}
            coverflowEffect={{
              rotate: 0,
              stretch: 0,
              depth: 100,
              modifier: 2.5,
              slideShadows: false,
            }}
            autoplay={{
              delay: 3000,
              disableOnInteraction: false,
              pauseOnMouseEnter: true,
            }}
            pagination={{ clickable: true, dynamicBullets: true }}
            modules={[EffectCoverflow, Pagination, Autoplay]}
            className='w-full py-10 px-4 collection-swiper'
            breakpoints={{
              320: {
                slidesPerView: 2,
                spaceBetween: 20,
              },
              640: {
                slidesPerView: 3,
                spaceBetween: 30,
              },
              1024: {
                slidesPerView: 3,
                spaceBetween: 40,
              },
            }}
          >
            {items.map((item: any) => (
              <SwiperSlide
                key={item._id}
                className='max-w-[200px] md:max-w-[240px]'
              >
                <Link
                  href={`/${item.type === 'movie' ? 'movies' : 'series'}/${
                    item.slug
                  }`}
                  className='block group relative aspect-[2/3] rounded-xl overflow-hidden shadow-2xl transition-transform duration-300'
                >
                  <img
                    src={item.poster_path}
                    alt={item.title || item.name}
                    className='w-full h-full object-cover transition-transform duration-500 group-hover:scale-110'
                  />

                  {/* Glassmorphism Overlay */}
                  <div className='absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-center items-center gap-4 backdrop-blur-[2px]'>
                    <div className='transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300 flex flex-col items-center gap-3'>
                      <button className='w-12 h-12 bg-[var(--primary)] rounded-full flex items-center justify-center text-white shadow-lg hover:scale-110 transition-transform'>
                        <FaPlay className='ml-1' />
                      </button>
                      <span className='text-white font-bold text-sm bg-black/50 px-3 py-1 rounded-full'>
                        {item.vote_average?.toFixed(1)} ★
                      </span>
                    </div>
                  </div>

                  {/* Title Label */}
                  <div className='absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black via-black/80 to-transparent opacity-100 group-hover:opacity-0 transition-opacity duration-300'>
                    <h3 className='text-white font-bold text-sm truncate text-center'>
                      {item.title || item.name}
                    </h3>
                  </div>
                </Link>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      </div>
    </motion.div>
  );
};

export default CollectionWidget;
