"use client";

import Link from "next/link";
import { FaClock } from "react-icons/fa";

export default function FeaturedSection({ posts }: { posts: any[] }) {
  if (!posts || posts.length === 0) return null;

  const mainPost = posts[0];
  const subPosts = posts.slice(1, 5);

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-1 md:gap-2 h-auto md:h-[500px] mb-8">
      {/* Large Featured Post */}
      <div className="md:col-span-2 md:row-span-2 relative group overflow-hidden rounded-lg">
        <img
          src={mainPost.image || '/assets/images/placeholder.jpg'}
          alt={mainPost.title || ''}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        <div className="absolute bottom-0 right-0 p-6 w-full">
          <span className="bg-[#f5c518] text-black text-xs font-bold px-2 py-1 rounded mb-2 inline-block">
            {mainPost.category}
          </span>
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-2 leading-tight group-hover:text-[#f5c518] transition-colors">
            <Link href={`/blog/${mainPost.id || mainPost._id}`} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]">{mainPost.title}</Link>
          </h2>
          <div className="flex items-center text-gray-300 text-sm gap-4">
            <span className="flex items-center gap-1">
              <FaClock /> {new Date(mainPost.createdAt).toLocaleDateString("fa-IR")}
            </span>
          </div>
        </div>
      </div>

      {/* Smaller Posts Grid */}
      <div className="md:col-span-2 md:row-span-2 grid grid-cols-2 gap-1 md:gap-2">
        {subPosts.map((post) => (
          <div
            key={post.id || post._id}
            className="relative group overflow-hidden rounded-lg h-48 md:h-auto"
          >
            <img
              src={post.image || '/assets/images/placeholder.jpg'}
              alt={post.title || ''}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
            <div className="absolute bottom-0 right-0 p-4 w-full">
              <span className="bg-[var(--primary)] text-white text-[10px] font-bold px-2 py-0.5 rounded mb-1 inline-block">
                {post.category}
              </span>
              <h3 className="text-sm md:text-base font-bold text-white leading-snug group-hover:text-[var(--primary)] transition-colors line-clamp-2">
                <Link href={`/blog/${post.id || post._id}`} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]">{post.title}</Link>
              </h3>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
