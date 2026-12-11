'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Autoplay } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import type { Person } from '@/types';

interface ActorListProps {
  data?: Person[];
  title?: string;
}

const ActorList = ({ data, title }: ActorListProps) => {
  if (!data || data.length === 0) return null;

  return (
    <div className='container mx-auto px-4 py-8'>
      <h2 className='text-2xl font-bold text-white mb-6 border-r-4 border-primary pr-4'>
        {title}
      </h2>
      <Swiper
        modules={[Navigation, Autoplay]}
        spaceBetween={20}
        slidesPerView={3}
        navigation
        autoplay={{ delay: 3000, disableOnInteraction: false }}
        breakpoints={{
          640: { slidesPerView: 4 },
          768: { slidesPerView: 5 },
          1024: { slidesPerView: 7 },
          1280: { slidesPerView: 8 },
        }}
        className='actor-swiper py-4'
      >
        {data.map((actor) => (
          <SwiperSlide key={actor._id}>
            <Link href={`/persons/${actor._id}`}>
              <div className='flex flex-col items-center group cursor-pointer'>
                <div className='relative w-24 h-24 md:w-32 md:h-32 rounded-full overflow-hidden mb-3 border-2 border-gray-700 group-hover:border-primary transition-all duration-300 transform group-hover:scale-105'>
                  <Image
                    src={
                      actor.profile_path?.startsWith('http')
                        ? actor.profile_path
                        : actor.profile_path
                        ? `https://image.tmdb.org/t/p/w185${actor.profile_path}`
                        : 'https://res.cloudinary.com/dr0j8l8k0/image/upload/v1765481230/irflix/assets/default_actor_placeholder.jpg'
                    }
                    alt={actor.name}
                    fill
                    className='object-cover'
                  />
                </div>
                <p className='text-sm md:text-base text-gray-300 font-medium truncate w-full text-center group-hover:text-primary transition-colors'>
                  {actor.name}
                </p>
              </div>
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
};

export default ActorList;
