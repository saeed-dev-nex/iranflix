"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import NewsTicker from "@/components/blog/NewsTicker";
import FeaturedSection from "@/components/blog/FeaturedSection";
import VideoSection from "@/components/blog/VideoSection";
import Sidebar from "@/components/blog/Sidebar";
import BlogCard from "@/components/blog/BlogCard";

function BlogPageContent() {
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("search");
  const categoryQuery = searchParams.get("category");
  const tagQuery = searchParams.get("tag");

  const [breakingNews, setBreakingNews] = useState<{ title: string; id?: string }[]>([]);
  const [featuredPosts, setFeaturedPosts] = useState<any[]>([]);
  const [videoPosts, setVideoPosts] = useState<any[]>([]);
  const [latestPosts, setLatestPosts] = useState<any[]>([]);
  const [popularPosts, setPopularPosts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 10;

  useEffect(() => {
    const fetchData = async () => {
      try {
        const baseURL = '/api';
        setLoading(true);

        // Fetch Categories (Dynamic)
        const categoriesRes = await axios.get(`${baseURL}/blog/categories`);
        setCategories(categoriesRes.data.data);

        // Fetch Popular Posts
        const popularRes = await axios.get(`${baseURL}/blog?sort=-views&limit=5`);
        setPopularPosts(popularRes.data.data);

        // Fetch Breaking News
        const breakingRes = await axios.get(`${baseURL}/blog?isBreaking=true&limit=5`);
        setBreakingNews(
          breakingRes.data.data.map((post: any) => ({
            title: post.title,
            id: post.id || post._id,
          }))
        );

        let postsRes;
        if (searchQuery) {
          // Search Mode
          postsRes = await axios.get(
            `${baseURL}/blog?search=${encodeURIComponent(searchQuery)}&page=${currentPage}&limit=${limit}`
          );
        } else if (tagQuery) {
          // Tag Mode (backend supports ?tag=)
          postsRes = await axios.get(
            `${baseURL}/blog?tag=${encodeURIComponent(tagQuery)}&page=${currentPage}&limit=${limit}`
          );
        } else if (categoryQuery) {
          // Category Mode
          postsRes = await axios.get(
            `${baseURL}/blog?category=${encodeURIComponent(categoryQuery)}&page=${currentPage}&limit=${limit}`
          );
        } else {
          // Normal Mode
          // Fetch Featured Posts (only on first page)
          if (currentPage === 1) {
             const featuredRes = await axios.get(`${baseURL}/blog?isFeatured=true&limit=5`);
             setFeaturedPosts(featuredRes.data.data);

             const videoRes = await axios.get(`${baseURL}/blog?type=video&limit=8`);
             setVideoPosts(videoRes.data.data);
          }

          // Fetch Latest Posts
          postsRes = await axios.get(`${baseURL}/blog?limit=${limit}&page=${currentPage}`);
        }

        if (postsRes) {
          setLatestPosts(postsRes.data.data);
          setTotalPages(Math.ceil(postsRes.data.total / limit));
        }

        setLoading(false);
      } catch {
        setLatestPosts([]);
        setLoading(false);
      }
    };

    fetchData();
  }, [searchQuery, categoryQuery, tagQuery, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryQuery, tagQuery]);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (loading) {
    return (
      <div className="bg-[#141414] min-h-screen flex items-center justify-center text-white">
        در حال بارگذاری...
      </div>
    );
  }

  return (
    <div className="bg-[#141414] min-h-screen pb-12">
      {/* News Ticker */}
      <NewsTicker items={breakingNews} />

      <div className="px-4 md:px-16 pt-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8 border-b border-gray-800 pb-4">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">
              مجله خبری <span className="text-[var(--primary)]">ایر‌فلیکس</span>
            </h1>
            <p className="text-gray-400 text-sm">
              {searchQuery
                ? `نتایج جستجو برای: "${searchQuery}"`
                : categoryQuery
                ? `مطالب دسته‌بندی: "${categoryQuery}"`
                : tagQuery
                ? `مطالب با برچسب: "${tagQuery}"`
                : "جدیدترین اخبار، نقد و بررسی‌ها و مقالات دنیای سینما"}
            </p>
          </div>
        </div>

        {!searchQuery && !categoryQuery && !tagQuery && (
          <>
            {/* Featured Section */}
            <FeaturedSection posts={featuredPosts} />

            {/* Video Section */}
            <VideoSection videos={videoPosts} />
          </>
        )}

        {/* Main Content Area */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-12">
          {/* Latest Posts Column */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-6 border-b border-gray-800 pb-2">
              <h2 className="text-xl font-bold text-white border-r-4 border-[var(--primary)] pr-3">
                {searchQuery
                  ? "نتایج جستجو"
                  : categoryQuery
                  ? `مطالب ${categoryQuery}`
                  : tagQuery
                  ? `مطالب با برچسب ${tagQuery}`
                  : "آخرین مطالب"}
              </h2>
            </div>

            {latestPosts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {latestPosts.map((post) => (
                  <BlogCard key={post.id || post._id} post={post} />
                ))}
              </div>
            ) : (
              <div className="text-gray-400 text-center py-10">
                موردی یافت نشد.
              </div>
            )}

            {/* Pagination (wired to API page/limit; hidden for a single page) */}
            {totalPages > 1 && (
              <nav aria-label="صفحه‌بندی مطالب" className="flex justify-center mt-12 gap-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="صفحه قبلی"
                  className="px-4 h-10 flex items-center justify-center bg-[#222] text-gray-400 hover:bg-[#333] rounded transition disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                >
                  قبلی
                </button>
                
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    aria-label={`صفحه ${page}`}
                    aria-current={currentPage === page ? "page" : undefined}
                    className={`w-10 h-10 flex items-center justify-center rounded transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                      currentPage === page
                        ? "bg-[var(--primary)] text-white"
                        : "bg-[#222] text-gray-400 hover:bg-[#333]"
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  aria-label="صفحه بعدی"
                  className="px-4 h-10 flex items-center justify-center bg-[#222] text-gray-400 hover:bg-[#333] rounded transition disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                >
                  بعدی
                </button>
              </nav>
            )}
          </div>

          {/* Sidebar Column */}
          <div className="lg:col-span-1">
            <Sidebar popularPosts={popularPosts} categories={categories} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BlogPage() {
  return (
    <Suspense fallback={<div className="text-white text-center py-10">در حال بارگذاری...</div>}>
      <BlogPageContent />
    </Suspense>
  );
}
