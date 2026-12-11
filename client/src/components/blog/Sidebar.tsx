import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  FaFacebookF,
  FaTwitter,
  FaInstagram,
  FaTelegramPlane,
  FaSearch,
} from 'react-icons/fa';
import axios from 'axios';
import Image from 'next/image';

export default function Sidebar({
  popularPosts,
  categories,
}: {
  popularPosts: any[];
  categories: any[];
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [ads, setAds] = useState<any[]>([]);
  console.log(ads);

  const router = useRouter();

  useEffect(() => {
    const fetchAds = async () => {
      try {
        const baseURL =
          process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
        // Assuming ads with type 'sidebar' or generic active ads
        const res = await axios.get(`${baseURL}/ads?active=true`);
        if (res.data.success) {
          // Filter sidebar ads if applicable, or just take random/first
          // Assuming admin assigns 'position' or type.
          // Let's filter for ads suitable for sidebar if identifiable, or just show up to 2.
          // For now, take first 2.
          setAds(res.data.data.slice(0, 2));
        }
      } catch (err) {
        console.error('Failed to load ads', err);
      }
    };
    fetchAds();
  }, []);

  const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      router.push(`/blog?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className='space-y-8'>
      {/* Search Widget */}
      <div className='bg-[#191919] p-6 rounded-lg border border-gray-800'>
        <h3 className='text-lg font-bold text-white mb-4 border-r-4 border-[var(--primary)] pr-3'>
          جستجو
        </h3>
        <div className='relative'>
          <input
            type='text'
            placeholder='جستجو در مطالب...'
            className='w-full bg-[#222] text-white border border-gray-700 rounded py-2 pr-4 pl-10 focus:outline-none focus:border-[var(--primary)]'
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearch}
          />
          <FaSearch className='absolute left-3 top-3 text-gray-500' />
        </div>
      </div>

      {/* Social Media Widget */}
      <div className='bg-[#191919] p-6 rounded-lg border border-gray-800'>
        <h3 className='text-lg font-bold text-white mb-4 border-r-4 border-[var(--primary)] pr-3'>
          شبکه‌های اجتماعی
        </h3>
        <div className='grid grid-cols-4 gap-2'>
          <a
            href='#'
            className='flex items-center justify-center h-10 bg-[#3b5998] text-white rounded hover:opacity-90 transition'
          >
            <FaFacebookF />
          </a>
          <a
            href='#'
            className='flex items-center justify-center h-10 bg-[#1da1f2] text-white rounded hover:opacity-90 transition'
          >
            <FaTwitter />
          </a>
          <a
            href='#'
            className='flex items-center justify-center h-10 bg-[#e1306c] text-white rounded hover:opacity-90 transition'
          >
            <FaInstagram />
          </a>
          <a
            href='#'
            className='flex items-center justify-center h-10 bg-[#0088cc] text-white rounded hover:opacity-90 transition'
          >
            <FaTelegramPlane />
          </a>
        </div>
      </div>

      {/* Categories Widget */}
      <div className='bg-[#191919] p-6 rounded-lg border border-gray-800'>
        <h3 className='text-lg font-bold text-white mb-4 border-r-4 border-[var(--primary)] pr-3'>
          دسته‌بندی‌ها
        </h3>
        <ul className='space-y-2'>
          {(showAllCategories ? categories : categories.slice(0, 5)).map(
            (cat, idx) => (
              <li key={idx}>
                <Link
                  href={`/blog?category=${encodeURIComponent(cat.name)}`}
                  className='flex items-center justify-between text-gray-400 hover:text-[var(--primary)] transition group'
                >
                  <span>{cat.name}</span>
                  <span className='bg-[#222] text-xs px-2 py-0.5 rounded group-hover:bg-[var(--primary)] group-hover:text-white transition'>
                    {cat.count}
                  </span>
                </Link>
              </li>
            )
          )}
        </ul>
        {categories.length > 5 && (
          <button
            onClick={() => setShowAllCategories(!showAllCategories)}
            className='mt-4 text-sm text-[var(--primary)] hover:underline w-full text-center'
          >
            {showAllCategories ? 'نمایش کمتر' : 'همه دسته‌بندی‌ها'}
          </button>
        )}
      </div>

      {/* Popular Posts Widget */}
      <div className='bg-[#191919] p-6 rounded-lg border border-gray-800'>
        <h3 className='text-lg font-bold text-white mb-4 border-r-4 border-[var(--primary)] pr-3'>
          محبوب‌ترین‌ها
        </h3>
        <div className='space-y-4'>
          {popularPosts.map((post) => (
            <div
              key={post.id || post._id}
              className='flex gap-3 group cursor-pointer'
            >
              <div className='w-20 h-16 shrink-0 rounded overflow-hidden'>
                <Image
                  src={post?.image}
                  alt={post.title}
                  width={80}
                  height={72}
                  className='w-full h-full object-cover group-hover:scale-110 transition duration-500'
                />
              </div>
              <div>
                <h4 className='text-sm text-white font-medium leading-snug group-hover:text-[var(--primary)] transition line-clamp-2'>
                  <Link href={`/blog/${post.id || post._id}`}>
                    {post.title}
                  </Link>
                </h4>
                <span className='text-xs text-gray-500 mt-1 block'>
                  {new Date(post.createdAt).toLocaleDateString('fa-IR')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Ad Widget */}
      {ads.length > 0 ? (
        ads.map((ad) => (
          <div
            key={ad._id}
            className='bg-[#191919] p-6 rounded-lg border border-gray-800 text-center mx-auto'
          >
            {/* Logic to display ad based on type (image/embed). Assuming image for now */}
            <a href={ad.link || '#'} target='_blank' rel='noopener noreferrer'>
              <Image
                src={ad.image}
                alt={ad.title}
                width={400}
                height={300}
                className='rounded h-auto object-cover'
              />
            </a>
          </div>
        ))
      ) : (
        <div className='bg-[#191919] p-6 rounded-lg border border-gray-800 text-center'>
          <div className='bg-[#222] w-full h-64 flex items-center justify-center text-gray-500 text-sm border border-dashed border-gray-700'>
            تبلیغات
          </div>
        </div>
      )}
    </div>
  );
}
