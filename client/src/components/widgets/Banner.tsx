"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";

interface BannerProps {
  settings: any;
}

const Banner: React.FC<BannerProps> = ({ settings }) => {
  // Normalize items
  let items = settings.items || [];
  if (items.length === 0 && settings.bannerImage) {
    items = [
      {
        title: settings.bannerTitle,
        description: settings.bannerDescription,
        image: settings.bannerImage,
        buttonText: settings.buttonText,
        buttonLink: settings.buttonLink,
      },
    ];
  }

  if (items.length === 0) return null;

  const columns = settings.gridColumns || 1;

  return (
    <div className="container mx-auto px-4 my-12">
      <div
        className="grid gap-6"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        }}
      >
        {items.map((item: any, index: number) => (
          <div
            key={index}
            className="relative w-full h-[300px] md:h-[400px] rounded-2xl overflow-hidden shadow-2xl group"
          >
            {item.image && (
              <Image
                src={item.image}
                alt={item.title || "Banner"}
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            )}
            <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-center p-6 transition-colors hover:bg-black/50">
              {item.title && (
                <h2 className="text-2xl md:text-4xl font-bold text-white mb-4 leading-tight drop-shadow-lg">
                  {item.title}
                </h2>
              )}
              {item.description && (
                <p className="text-gray-100 text-lg mb-6 line-clamp-3 max-w-lg drop-shadow-md">
                  {item.description}
                </p>
              )}
              {item.buttonText && item.buttonLink && (
                <Link
                  href={item.buttonLink}
                  className="inline-block bg-primary hover:bg-primary/90 text-white font-bold py-3 px-8 rounded-full transition-all transform hover:scale-105 shadow-lg backdrop-blur-sm"
                >
                  {item.buttonText}
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Banner;
