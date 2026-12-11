'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Playlist, PlaylistItem } from '@/types';
import { getPlaylist, removeItemFromPlaylist } from '@/lib/api';
import { FaTrash, FaPlay, FaArrowRight } from 'react-icons/fa';
import Link from 'next/link';
import Image from 'next/image';
import toast from 'react-hot-toast';
import { useUIStore } from '@/store/uiStore';

export default function PlaylistDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session, status } = useSession();
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [loading, setLoading] = useState(true);
  const showAlert = useUIStore((state) => state.showAlert);

  useEffect(() => {
    if (status === 'unauthenticated') {
      setLoading(false);
    } else if (session && id) {
      loadPlaylist(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, status, id]);

  const loadPlaylist = async (playlistId: string) => {
    try {
      const res = await getPlaylist(playlistId, session?.user?.accessToken);
      if (res.success) {
        setPlaylist(res.data);
      }
    } catch {
      toast.error('بارگذاری لیست پخش ممکن نشد.');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveItem = (contentId: string) => {
    if (!session || !id) return;
    showAlert(
      'حذف از لیست',
      'آیا از حذف این آیتم اطمینان دارید؟',
      'warning',
      async () => {
        try {
          await removeItemFromPlaylist(id, contentId, session.user.accessToken);
          setPlaylist((prev) =>
            prev
              ? {
                  ...prev,
                  items: prev.items.filter(
                    (item: PlaylistItem) =>
                      (item.contentId._id || item.contentId) !== contentId
                  ),
                }
              : prev
          );
        } catch {
          toast.error('حذف آیتم ممکن نشد.');
        }
      }
    );
  };

  if (status === 'loading' || loading) {
    return (
      <div className='text-white text-center py-20'>در حال بارگذاری...</div>
    );
  }

  if (status === 'unauthenticated' || !session) {
    return (
      <div className='text-white text-center py-20'>
        <p className='mb-6'>برای مشاهده کتابخانه ابتدا وارد حساب کاربری خود شوید.</p>
        <button
          onClick={() => router.push('/login?callbackUrl=/library')}
          className='bg-[var(--primary)] hover:bg-red-700 text-white px-6 py-3 rounded font-bold transition'
        >
          ورود به حساب کاربری
        </button>
      </div>
    );
  }

  if (!playlist) {
    return (
      <div className='text-white text-center py-20'>
        لیست پخش مورد نظر یافت نشد.
      </div>
    );
  }

  return (
    <div className='bg-[#141414] min-h-screen px-4 md:px-16 py-12'>
      <div className='mb-8'>
        <button
          onClick={() => router.back()}
          className='text-gray-400 hover:text-white flex items-center gap-2 mb-4 transition'
        >
          <FaArrowRight /> بازگشت
        </button>
        <h1 className='text-3xl font-bold text-white'>{playlist.name}</h1>
        <p className='text-gray-400 mt-2'>{playlist.items.length} آیتم</p>
      </div>

      {playlist.items.length === 0 ? (
        <div className='text-gray-500 text-center py-12 bg-[#191919] rounded-lg'>
          این لیست پخش خالی است.
        </div>
      ) : (
        <div className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6'>
          {playlist.items.map((item: PlaylistItem, idx: number) => {
            // Handle cases where contentId might be populated or just an ID
            const content = item.contentId || {};
            const imagePath = content.poster_path
              ? `${content.poster_path}`
              : '/assets/images/placeholder.jpg';
            const title = content.title || content.name || 'عنوان نامشخص';
            const link =
              content.type === 'series' || item.contentType === 'TVSeries'
                ? `/series/${content.slug || content._id}`
                : `/movies/${content.slug || content._id}`;

            return (
              <div
                key={content._id || idx}
                className='group relative bg-[#191919] rounded-lg overflow-hidden border border-gray-800 hover:border-[var(--primary)] transition'
              >
                <div className='aspect-[2/3] relative'>
                  <Image
                    src={imagePath}
                    alt={title}
                    fill
                    className='object-cover'
                    sizes='(max-width: 768px) 40px, 48px'
                  />
                  <div className='absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-4'>
                    <Link
                      href={link}
                      aria-label={`مشاهده ${title}`}
                      className='bg-[var(--primary)] text-white p-3 rounded-full hover:scale-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                    >
                      <FaPlay aria-hidden='true' />
                    </Link>
                    <button
                      onClick={() => handleRemoveItem(content._id)}
                      className='bg-white/20 text-red-500 p-3 rounded-full hover:bg-white/30 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                      title='حذف از لیست'
                      aria-label={`حذف ${title} از لیست`}
                    >
                      <FaTrash aria-hidden='true' />
                    </button>
                  </div>
                </div>
                <div className='p-3'>
                  <h3 className='text-white font-medium truncate'>{title}</h3>
                  <div className='text-xs text-gray-500 mt-1 flex justify-between'>
                    <span>
                      {item.contentType === 'TVSeries' ? 'سریال' : 'فیلم'}
                    </span>
                    {content.vote_average && (
                      <span className='text-yellow-500'>
                        ★ {content.vote_average.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
