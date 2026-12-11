"use client";

import { FaPlay } from "react-icons/fa";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Autoplay } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";

export default function TopVideoStrip({ videos }: { videos: any[] }) {
  if (!videos || videos.length === 0) return null;

  return (
    <div className="bg-black py-4 border-b border-gray-800">
      <div className="container mx-auto px-4 flex items-center gap-4">
        <div className="hidden md:flex flex-col items-center justify-center bg-[#222] text-white p-4 h-24 w-24 shrink-0 rounded">
          <span className="text-xl font-bold italic">Video</span>
          <span className="text-[10px] text-gray-400">GALLERY</span>
        </div>
        
        <div className="flex-1 min-w-0">
          <Swiper
            modules={[Navigation, Autoplay]}
            spaceBetween={10}
            slidesPerView={2}
            breakpoints={{
              640: { slidesPerView: 3 },
              768: { slidesPerView: 4 },
              1024: { slidesPerView: 5 },
            }}
            autoplay={{ delay: 3000, disableOnInteraction: false }}
            loop={true}
            className="w-full"
          >
            {videos.map((video) => (
              <SwiperSlide key={video.id || video._id}>
                <div className="relative group h-24 rounded overflow-hidden">
                  <img
                    src={video.image || '/assets/images/placeholder.jpg'}
                    alt={video.title || ''}
                    className="w-full h-full object-cover opacity-70 group-hover:opacity-100 transition"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-8 h-8 bg-black/50 rounded-full flex items-center justify-center border border-white/50 group-hover:bg-[var(--primary)] group-hover:border-transparent transition">
                      <FaPlay className="text-white text-xs" />
                    </div>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black to-transparent p-2">
                    <p className="text-[10px] text-white truncate">
                      <Link href={`/blog/${video.id || video._id}`} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]">{video.title}</Link>
                    </p>
                  </div>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      </div>
    </div>
  );
}
