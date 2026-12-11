"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Autoplay } from "swiper/modules";
import { FaPlay, FaStar } from "react-icons/fa";
import "swiper/css";
import "swiper/css/navigation";

interface SpecialContentProps {
  data: any[];
  title: string;
  settings: any;
}

const SpecialContent: React.FC<SpecialContentProps> = ({
  data,
  title,
  settings,
}) => {
  if (!data || data.length === 0) return null;

  return (
    <div
      className="relative py-12 my-8"
      style={{
        ...(settings.backgroundType === "color"
          ? { backgroundColor: settings.backgroundColor || "#000000" }
          : settings.backgroundType === "gradient"
          ? {
              background: `linear-gradient(${
                settings.gradientDirection || "to right"
              }, ${settings.gradientStart || "#000000"}, ${
                settings.gradientEnd || "#000000"
              })`,
            }
          : {
              backgroundImage: settings.backgroundImage
                ? `url(${settings.backgroundImage})`
                : "none",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }),
      }}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/80"></div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="flex items-center gap-4 mb-8">
          {settings.icon && (
            <div className="w-12 h-12 relative">
              {/* Try to render as image if URL, else as class icon (simplified for now assuming URL or we'd need an icon mapper) */}
              {settings.icon.includes("/") ? (
                <Image
                  src={settings.icon}
                  alt="icon"
                  fill
                  className="object-contain"
                />
              ) : (
                <i className={`${settings.icon} text-3xl text-primary`}></i>
              )}
            </div>
          )}
          <h2 className="text-3xl font-bold text-white">{title}</h2>
        </div>

        <Swiper
          modules={[Navigation, Autoplay]}
          spaceBetween={20}
          slidesPerView={2}
          navigation
          autoplay={{ delay: 4000, disableOnInteraction: false }}
          breakpoints={{
            640: { slidesPerView: 3 },
            768: { slidesPerView: 4 },
            1024: { slidesPerView: 5 },
            1280: { slidesPerView: 6 },
          }}
          className="movie-swiper py-4"
        >
          {data.map((movie) => (
            <SwiperSlide key={movie._id}>
              <Link
                href={`/${movie.type === "series" ? "series" : "movies"}/${
                  movie.slug
                }`}
                className="group block relative aspect-[2/3] overflow-hidden rounded-xl bg-gray-900 shadow-lg transition-all duration-300 hover:-translate-y-2 hover:shadow-primary/20"
              >
                <Image
                  src={
                    movie.poster_path?.startsWith("http")
                      ? movie.poster_path
                      : movie.poster_path
                      ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                      : "/assets/images/placeholder.jpg"
                  }
                  alt={movie.title || movie.name}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-110"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-white shadow-lg transform scale-0 group-hover:scale-100 transition-transform duration-300 delay-100">
                    <FaPlay className="ml-1" />
                  </div>
                  <div className="text-center px-2 transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300 delay-150">
                    <h3 className="text-white font-bold text-sm line-clamp-2 mb-1">
                      {movie.title || movie.name}
                    </h3>
                    <div className="flex items-center justify-center gap-2 text-xs text-gray-300">
                      <span>
                        {new Date(
                          movie.release_date || movie.first_air_date
                        ).getFullYear()}
                      </span>
                      {movie.vote_average > 0 && (
                        <span className="flex items-center gap-1 text-yellow-400">
                          <FaStar size={10} /> {movie.vote_average.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </div>
  );
};

export default SpecialContent;
