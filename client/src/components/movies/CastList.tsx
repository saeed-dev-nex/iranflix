"use client";

import { Swiper, SwiperSlide } from "swiper/react";
import Link from "next/link";
import "swiper/css";

import { Cast } from "@/types";

interface CastListProps {
  cast: Cast[];
  showTitle?: boolean;
}

export default function CastList({ cast, showTitle = true }: CastListProps) {
  if (!cast || cast.length === 0) return null;

  return (
    <div className="py-8">
      {showTitle && (
        <h2 className="text-2xl font-bold text-white mb-6 border-r-4 border-[var(--primary)] pr-4">
          بازیگران
        </h2>
      )}
      <Swiper
        spaceBetween={20}
        slidesPerView={3}
        breakpoints={{
          640: { slidesPerView: 4 },
          768: { slidesPerView: 5 },
          1024: { slidesPerView: 6 },
        }}
      >
        {cast.map((actor) => (
          <SwiperSlide key={actor._id}>
            <Link href={`/persons/${actor.person._id}`}>
              <div className="text-center group cursor-pointer">
                <div className="w-24 h-24 md:w-32 md:h-32 mx-auto rounded-full overflow-hidden border-2 border-transparent group-hover:border-[var(--primary)] transition mb-3">
                  <img
                    src={
                      actor.person?.profile_path
                        ? actor.person.profile_path.startsWith("http")
                          ? actor.person.profile_path
                          : `https://image.tmdb.org/t/p/w185${actor.person.profile_path}`
                        : "/assets/images/placeholder-user.jpg"
                    }
                    alt={actor.person?.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-white font-medium text-sm group-hover:text-[var(--primary)] transition">
                  {actor.person?.name}
                </h3>
                <p className="text-gray-500 text-xs">{actor.character}</p>
              </div>
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
