"use client";

import Link from "next/link";
import { FaPlay } from "react-icons/fa";

export default function VideoSection({ videos }: { videos: any[] }) {
  if (!videos || videos.length === 0) return null;

  return (
    <div className="bg-[#111] py-8 my-8 -mx-4 md:-mx-16 px-4 md:px-16 border-y border-gray-800">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-white border-r-4 border-[#f5c518] pr-3">
          ویدیوهای اختصاصی
        </h2>
        <Link href="/blog" className="text-sm text-gray-400 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]">
          مشاهده همه &larr;
        </Link>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {videos.map((video) => (
          <div key={video.id || video._id} className="group">
            <div className="relative aspect-video rounded-lg overflow-hidden mb-2">
              <img
                src={video.image || '/assets/images/placeholder.jpg'}
                alt={video.title || ''}
                className="w-full h-full object-cover transition duration-300 group-hover:scale-105 opacity-80 group-hover:opacity-100"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-12 h-12 bg-red-600 rounded-full flex items-center justify-center pl-1 shadow-lg group-hover:scale-110 transition">
                  <FaPlay className="text-white text-lg" />
                </div>
              </div>
              <span className="absolute bottom-2 left-2 bg-black/80 text-white text-xs px-2 py-0.5 rounded">
                {video.duration || "00:00"}
              </span>
            </div>
            <h3 className="text-white font-medium text-sm group-hover:text-[#f5c518] transition">
              <Link href={`/blog/${video.id || video._id}`} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]">{video.title}</Link>
            </h3>
          </div>
        ))}
      </div>
    </div>
  );
}
