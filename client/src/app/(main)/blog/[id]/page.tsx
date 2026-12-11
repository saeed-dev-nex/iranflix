'use client';

import { useState, useEffect, use, useMemo } from 'react';
import DOMPurify from 'isomorphic-dompurify';
import axios from 'axios';
import Link from 'next/link';
import {
  FaCalendarAlt,
  FaEye,
  FaComment,
  FaShareAlt,
  FaFacebookF,
  FaTwitter,
  FaTelegramPlane,
  FaWhatsapp,
} from 'react-icons/fa';
import TopVideoStrip from '@/components/blog/TopVideoStrip';
import NewsTicker from '@/components/blog/NewsTicker';
import Sidebar from '@/components/blog/Sidebar';
import CommentSection from '@/components/comments/CommentSection';
import Image from 'next/image';
import toast from 'react-hot-toast';

interface BlogPost {
  _id: string;
  id?: string;
  title: string;
  content: string;
  image: string;
  excerpt?: string;
  category: string;
  author: {
    name?: string;
    firstName?: string;
    lastName?: string;
    avatar?: string;
  };
  createdAt: string;
  views: number;
  tags: string[];
}

export default function BlogPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [post, setPost] = useState<BlogPost | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<any[]>([]);
  const [videoStrip, setVideoStrip] = useState<any[]>([]);
  const [breakingNews, setBreakingNews] = useState<{ title: string; id?: string }[]>([]);
  const [popularPosts, setPopularPosts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // H3: blog content is author-supplied HTML — sanitize before rendering
  // so stored markup cannot execute in visitors' browsers.
  const sanitizedContent = useMemo(
    () =>
      post
        ? DOMPurify.sanitize(post.content || '', {
            ALLOWED_TAGS: [
              'p', 'br', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li',
              'blockquote', 'h2', 'h3', 'h4', 'img', 'figure', 'figcaption',
              'code', 'pre', 'span', 'div', 'table', 'thead', 'tbody', 'tr',
              'th', 'td', 'hr',
            ],
            ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'class', 'target', 'rel'],
          })
        : '',
    [post]
  );

  useEffect(() => {
    const fetchData = async () => {
      try {
        const baseURL =
          '/api';

        // Fetch Single Post
        const postRes = await axios.get(`${baseURL}/blog/${id}`);
        const postData = postRes.data.data;
        setPost(postData);

        // Fetch Related Posts (same category)
        if (postData.category) {
          const relatedRes = await axios.get(
            `${baseURL}/blog?category=${postData.category}&limit=3&_id[ne]=${id}`
          );
          setRelatedPosts(relatedRes.data.data);
        }

        // Fetch Video Strip
        const videoRes = await axios.get(`${baseURL}/blog?type=video&limit=10`);
        setVideoStrip(videoRes.data.data);

        // Fetch Breaking News
        const breakingRes = await axios.get(
          `${baseURL}/blog?isBreaking=true&limit=5`
        );
        setBreakingNews(
          breakingRes.data.data.map((p: any) => ({
            title: p.title,
            id: p.id || p._id,
          }))
        );

        // Fetch Popular Posts for Sidebar
        const popularRes = await axios.get(
          `${baseURL}/blog?sort=-views&limit=5`
        );
        setPopularPosts(popularRes.data.data);

        // Fetch Categories (Dynamic)
        const categoriesRes = await axios.get(`${baseURL}/blog/categories`);
        setCategories(categoriesRes.data.data);

        setLoading(false);
      } catch {
        setLoading(false);
      }
    };

    if (id) {
      fetchData();
    }
  }, [id]);

  const handleShare = async () => {
    if (!post) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('لینک مقاله کپی شد.');
      }
    } catch (err) {
      // User dismissed the native share sheet — not an error.
      if (err instanceof DOMException && err.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(url);
        toast.success('لینک مقاله کپی شد.');
      } catch {
        toast.error('اشتراک‌گذاری ممکن نشد.');
      }
    }
  };

  const handleShareTo = (network: 'facebook' | 'twitter' | 'telegram' | 'whatsapp') => {
    if (!post) return;
    const url = encodeURIComponent(window.location.href);
    const title = encodeURIComponent(post.title);
    const shareUrls = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${title}`,
      telegram: `https://t.me/share/url?url=${url}&text=${title}`,
      whatsapp: `https://wa.me/?text=${title}%20${url}`,
    };
    window.open(shareUrls[network], '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className='bg-[#141414] min-h-screen flex items-center justify-center text-white'>
        در حال بارگذاری...
      </div>
    );
  }

  if (!post) {
    return (
      <div className='bg-[#141414] min-h-screen flex items-center justify-center text-white'>
        مقاله یافت نشد.
      </div>
    );
  }

  return (
    <div className='bg-[#141414] min-h-screen pb-20 font-sans'>
      {/* Top Section */}
      <TopVideoStrip videos={videoStrip} />
      <NewsTicker items={breakingNews} />

      <div className='container mx-auto px-4 md:px-16 py-8'>
        <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
          {/* Main Content Column */}
          <div className='lg:col-span-2'>
            <article className='bg-[#191919] p-6 md:p-8 rounded-lg border border-gray-800'>
              {/* Header Info */}
              <div className='mb-6'>
                <div className='flex flex-wrap items-center gap-4 text-xs text-gray-400 mb-3'>
                  <span className='bg-[var(--primary)] text-white px-2 py-1 rounded font-bold'>
                    {post.category}
                  </span>
                  <span className='flex items-center gap-1'>
                    <FaCalendarAlt />{' '}
                    {new Date(post.createdAt).toLocaleDateString('fa-IR')}
                  </span>
                  <span className='flex items-center gap-1'>
                    <FaEye /> {post.views} بازدید
                  </span>
                  <span className='flex items-center gap-1'>
                    <FaComment /> ۰ دیدگاه
                  </span>
                </div>
                <h1 className='text-3xl md:text-4xl font-bold text-white leading-tight mb-4'>
                  {post.title}
                </h1>
                {post.excerpt && (
                  <p className='text-gray-300 text-lg leading-relaxed mb-4 font-medium border-r-4 border-gray-600 pr-4'>
                    {post.excerpt}
                  </p>
                )}
                <div className='flex items-center gap-3 border-t border-gray-800 pt-4'>
                  <div className='w-10 h-10 rounded-full bg-gray-700 overflow-hidden'>
                    <img
                      width={40}
                      height={40}
                      src={
                        post.author?.avatar ||
                        `https://ui-avatars.com/api/?name=${
                          post.author?.firstName && post.author?.lastName
                            ? `${post.author.firstName} ${post.author.lastName}`
                            : post.author?.name || 'Admin'
                        }`
                      }
                      alt={post.author?.name || 'Admin'}
                      className='w-full h-full object-cover'
                    />
                  </div>
                  <div>
                    <p className='text-white text-sm font-bold'>
                      {post.author?.firstName && post.author?.lastName
                        ? `${post.author.firstName} ${post.author.lastName}`
                        : post.author?.name || 'ادمین'}
                    </p>
                    <p className='text-gray-500 text-xs'>سردبیر</p>
                  </div>
                </div>
              </div>

              {/* Featured Image */}
              <div className='relative aspect-video rounded-lg overflow-hidden mb-8 shadow-2xl'>
                <Image
                  src={post.image || '/assets/images/placeholder.jpg'}
                  alt={post.title || ''}
                  width={500}
                  height={500}
                  className='w-full h-full object-cover'
                />
              </div>

              {/* Social Share */}
              <div className='flex items-center justify-between bg-[#222] p-4 rounded mb-8'>
                <span className='text-white font-bold flex items-center gap-2'>
                  <FaShareAlt /> اشتراک‌گذاری:
                </span>
                <div className='flex gap-2'>
                  <button
                    type='button'
                    onClick={() => handleShareTo('facebook')}
                    aria-label='اشتراک‌گذاری در فیسبوک'
                    className='w-8 h-8 rounded-full bg-[#3b5998] text-white flex items-center justify-center hover:opacity-80 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                  >
                    <FaFacebookF aria-hidden='true' />
                  </button>
                  <button
                    type='button'
                    onClick={() => handleShareTo('twitter')}
                    aria-label='اشتراک‌گذاری در توییتر'
                    className='w-8 h-8 rounded-full bg-[#1da1f2] text-white flex items-center justify-center hover:opacity-80 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                  >
                    <FaTwitter aria-hidden='true' />
                  </button>
                  <button
                    type='button'
                    onClick={() => handleShareTo('telegram')}
                    aria-label='اشتراک‌گذاری در تلگرام'
                    className='w-8 h-8 rounded-full bg-[#0088cc] text-white flex items-center justify-center hover:opacity-80 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                  >
                    <FaTelegramPlane aria-hidden='true' />
                  </button>
                  <button
                    type='button'
                    onClick={() => handleShareTo('whatsapp')}
                    aria-label='اشتراک‌گذاری در واتس‌اپ'
                    className='w-8 h-8 rounded-full bg-[#25d366] text-white flex items-center justify-center hover:opacity-80 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                  >
                    <FaWhatsapp aria-hidden='true' />
                  </button>
                  <button
                    type='button'
                    onClick={handleShare}
                    aria-label='اشتراک‌گذاری یا کپی لینک مقاله'
                    className='w-8 h-8 rounded-full bg-[#444] text-white flex items-center justify-center hover:opacity-80 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                  >
                    <FaShareAlt aria-hidden='true' />
                  </button>
                </div>
              </div>

              {/* Content */}
              <div
                className='prose prose-invert prose-lg max-w-none mb-12'
                dangerouslySetInnerHTML={{ __html: sanitizedContent }}
              />

              {/* Tags */}
              {post.tags && post.tags.length > 0 && (
                <div className='flex flex-wrap gap-2 mb-8 border-t border-gray-800 pt-6'>
                  <span className='text-gray-400 text-sm py-1'>برچسب‌ها:</span>
                  {post.tags.map((tag: string, index: number) => (
                    <Link
                      key={index}
                      href={`/blog?tag=${encodeURIComponent(tag)}`}
                      className='bg-[#222] text-gray-300 px-3 py-1 rounded text-sm hover:bg-[var(--primary)] hover:text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}
            </article>

            {/* Related Posts */}
            {relatedPosts.length > 0 && (
              <div className='mt-12'>
                <h3 className='text-2xl font-bold text-white mb-6 border-r-4 border-[var(--primary)] pr-3'>
                  مطالب مرتبط
                </h3>
                <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
                  {relatedPosts.map((related) => (
                    <div
                      key={related.id || related._id}
                      className='bg-[#191919] rounded-lg overflow-hidden group'
                    >
                      <div className='h-40 overflow-hidden'>
                        <Image
                          src={related.image || '/assets/images/placeholder.jpg'}
                          alt={related.title || ''}
                          width={250}
                          height={200}
                          className='w-full h-full object-cover group-hover:scale-110 transition duration-500'
                        />
                      </div>
                      <div className='p-4'>
                        <h4 className='text-white font-bold text-sm mb-2 line-clamp-2 group-hover:text-[var(--primary)] transition'>
                          <Link
                            href={`/blog/${related.id || related._id}`}
                            className='rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                          >
                            {related.title}
                          </Link>
                        </h4>
                        <span className='text-gray-500 text-xs'>
                          {new Date(related.createdAt).toLocaleDateString(
                            'fa-IR'
                          )}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Comments */}
            <div className='mt-12'>
              <CommentSection
                targetId={post.id || post._id}
                targetModel='Blog'
              />
            </div>
          </div>

          {/* Sidebar Column */}
          <div className='lg:col-span-1'>
            <Sidebar popularPosts={popularPosts} categories={categories} />
          </div>
        </div>
      </div>
    </div>
  );
}
