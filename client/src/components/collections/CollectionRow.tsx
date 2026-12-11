'use client';

import React from 'react';
import Link from 'next/link';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination } from 'swiper/modules';
import { FaPlay, FaChevronLeft } from 'react-icons/fa';
import { motion } from 'framer-motion';

import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';

interface CollectionRowProps {
  collection: any;
}

const CollectionRow: React.FC<CollectionRowProps> = ({ collection }) => {
  const items = collection.items || [];
  const displayItems = items.slice(0, 10); // Show only top 10

  return (
    <div className='py-8 border-b border-white/10 last:border-0'>
      <div className='container mx-auto px-4 mb-6 flex justify-between items-center'>
        <h2 className='text-2xl font-bold text-white border-r-4 border-[var(--primary)] pr-3'>
          {collection.name}
        </h2>
        <Link
          href={`/collections/${collection.slug}`}
          className='text-sm text-gray-400 hover:text-white transition-colors flex items-center gap-1'
        >
          مشاهده همه
          <FaChevronLeft size={12} />
        </Link>
      </div>

      <div className='container mx-auto px-4'>
        <Swiper
          slidesPerView={2}
          spaceBetween={15}
          navigation={true}
          modules={[Navigation]}
          breakpoints={{
            640: { slidesPerView: 3, spaceBetween: 20 },
            768: { slidesPerView: 4, spaceBetween: 20 },
            1024: { slidesPerView: 5, spaceBetween: 25 },
            1280: { slidesPerView: 6, spaceBetween: 25 },
          }}
          className='collection-row-swiper !pb-10'
        >
          {displayItems.map((item: any, index: number) => {
            // Check if item is populated correctly.
            // The backend might return { contentId: {...}, contentType: ..., order: ... }
            // OR if it's populated and flattened.
            // Based on previous `pageLayoutController`, we flattened it.
            // But here we are fetching from `getCollections` which might return raw structure.
            // Let's assume raw structure { contentId: { ...movie/series data... } } or flattened.
            // I'll handle both.
            const content = item.contentId || item;
            const isMovie = item.contentType === 'Movie' || content.title; // simple check
            const link = `/${isMovie ? 'movies' : 'series'}/${content.slug}`;

            return (
              <SwiperSlide key={content._id || index}>
                <Link
                  href={link}
                  className='block group relative aspect-[2/3] rounded-lg overflow-hidden bg-gray-900'
                >
                  <img
                    src={content.poster_path}
                    alt={content.title || content.name}
                    className='w-full h-full object-cover transition-transform duration-500 group-hover:scale-110'
                  />

                  {/* Rank Badge */}
                  {collection.showRank && (
                    <div className='absolute top-2 right-2 w-8 h-8 bg-[var(--primary)] text-white font-bold flex items-center justify-center rounded-full shadow-lg z-10'>
                      {index + 1}
                    </div>
                  )}

                  {/* Overlay */}
                  <div className='absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center'>
                    <FaPlay className='text-white text-3xl' />
                  </div>

                  <div className='absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black to-transparent'>
                    <h3 className='text-white text-sm font-medium truncate text-center'>
                      {content.title || content.name}
                    </h3>
                  </div>
                </Link>
              </SwiperSlide>
            );
          })}

          {/* See More Slide */}
          <SwiperSlide>
            <Link
              href={`/collections/${collection.slug}`}
              className='block h-full aspect-[2/3] rounded-lg overflow-hidden bg-white/5 hover:bg-white/10 transition-colors border-2 border-dashed border-white/20 flex flex-col items-center justify-center gap-3 group'
            >
              <div className='w-12 h-12 rounded-full bg-white/10 flex items-center justify-center group-hover:scale-110 transition-transform'>
                <FaChevronLeft className='text-white' />
              </div>
              <span className='text-white font-medium'>بیشتر</span>
            </Link>
          </SwiperSlide>
        </Swiper>
      </div>
    </div>
  );
};

export default CollectionRow;
