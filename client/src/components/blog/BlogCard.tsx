'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FaCalendar, FaUser } from 'react-icons/fa';

interface BlogPost {
  id?: string;
  _id?: string;
  title: string;
  image: string;
  excerpt: string;
  date?: string;
  createdAt?: string;
  author: string | { name?: string; firstName?: string; lastName?: string };
  category: string;
}

export default function BlogCard({ post }: { post: BlogPost }) {
  const postId = post.id || post._id;
  const postDate =
    post.date ||
    (post.createdAt
      ? new Date(post.createdAt).toLocaleDateString('fa-IR')
      : '');

  let authorName = 'ادمین';
  if (typeof post.author === 'object') {
    if (post.author.firstName || post.author.lastName) {
      authorName = `${post.author.firstName || ''} ${
        post.author.lastName || ''
      }`.trim();
    } else if (post.author.name) {
      authorName = post.author.name;
    }
  }

  return (
    <div className='bg-[#191919] rounded-lg overflow-hidden border border-gray-800 group hover:border-[var(--primary)] transition duration-300'>
      <div className='relative h-48 overflow-hidden'>
        <Image
          src={post.image || '/assets/images/placeholder.jpg'}
          alt={post.title || ''}
          width={500}
          height={192}
          className='w-full h-full object-cover transition duration-500 group-hover:scale-110'
        />
        <div className='absolute top-4 right-4 bg-[var(--primary)] text-white text-xs font-bold px-3 py-1 rounded'>
          {post.category}
        </div>
      </div>
      <div className='p-6'>
        <div className='flex items-center gap-4 text-xs text-gray-500 mb-3'>
          <span className='flex items-center gap-1'>
            <FaCalendar /> {postDate}
          </span>
          <span className='flex items-center gap-1'>
            <FaUser /> {authorName}
          </span>
        </div>
        <h3 className='text-xl font-bold text-white mb-3 group-hover:text-[var(--primary)] transition'>
          <Link href={`/blog/${postId}`} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]">{post.title}</Link>
        </h3>
        <p className='text-gray-400 text-sm line-clamp-3 mb-4'>
          {post.excerpt}
        </p>
        <Link
          href={`/blog/${postId}`}
          className='text-[var(--primary)] text-sm font-bold hover:text-white transition rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
        >
          ادامه مطلب &larr;
        </Link>
      </div>
    </div>
  );
}
