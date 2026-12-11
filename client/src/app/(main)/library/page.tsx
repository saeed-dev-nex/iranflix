'use client';

import { useState, useEffect } from 'react';
import { getMyPlaylists, createPlaylist, deletePlaylist } from '@/lib/api';
import { Playlist } from '@/types';
import { FaPlus, FaTrash, FaLock, FaGlobe } from 'react-icons/fa';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import { useUIStore } from '@/store/uiStore';

export default function LibraryPage() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const { data: session, status } = useSession();
  const showAlert = useUIStore((state) => state.showAlert);

  const loadPlaylists = async () => {
    if (!session) return;
    try {
      const res = await getMyPlaylists(session.user.accessToken);
      if (res.success) {
        setPlaylists(res.data);
      }
    } catch {
      toast.error('بارگذاری لیست‌های پخش ممکن نشد.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated' && session) {
      loadPlaylists();
    } else if (status === 'unauthenticated') {
      // H7: guests must not sit on an infinite loading screen.
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, status]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim() || !session) return;

    try {
      await createPlaylist(newPlaylistName, isPublic, session.user.accessToken);
      setShowCreateModal(false);
      setNewPlaylistName('');
      setIsPublic(false);
      loadPlaylists();
    } catch (err: any) {
      // Handle tier limit error
      if (err.response?.status === 403) {
        const msg =
          err.response.data.message ||
          'شما به سقف مجاز لیست پخش در پلن خود رسیده‌اید.';
        setError(msg);
      } else {
        setError('خطا در ایجاد لیست پخش.');
      }
    }
  };

  const handleDelete = (id: string) => {
    if (!session) return;
    showAlert(
      'حذف لیست پخش',
      'آیا از حذف این لیست اطمینان دارید؟',
      'warning',
      async () => {
        try {
          await deletePlaylist(id, session.user.accessToken);
          setPlaylists((prev) => prev.filter((p) => p._id !== id));
        } catch {
          toast.error('حذف لیست پخش ممکن نشد.');
        }
      }
    );
  };

  if (status === 'loading' || (loading && session))
    return (
      <div className='text-white text-center py-20'>در حال بارگذاری...</div>
    );
  if (status === 'unauthenticated' || !session)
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

  return (
    <div className='bg-[#141414] min-h-screen px-4 md:px-16 py-12'>
      <div className='flex justify-between items-center mb-8'>
        <div className='flex items-center gap-4'>
          <button
            onClick={() => router.push('/profile')}
            className='text-gray-400 hover:text-white transition'
          >
            ← بازگشت
          </button>
          <h1 className='text-3xl font-bold text-white'>کتابخانه شخصی من</h1>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className='bg-[var(--primary)] hover:bg-red-700 text-white px-4 py-2 rounded flex items-center gap-2 font-bold transition'
        >
          <FaPlus /> لیست جدید
        </button>
      </div>

      {playlists.length === 0 ? (
        <div className='text-center text-gray-500 py-12 bg-[#191919] rounded-lg'>
          <p>شما هنوز هیچ لیست پخشی ایجاد نکرده‌اید.</p>
        </div>
      ) : (
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
          {playlists.map((playlist) => (
            <div
              key={playlist._id}
              className='bg-[#191919] border border-gray-800 rounded-lg p-6 hover:border-[var(--primary)] transition group relative'
            >
              <div className='flex justify-between items-start mb-4'>
                <h3 className='text-xl font-bold text-white'>
                  {playlist.name}
                </h3>
                {playlist.isPublic ? (
                  <FaGlobe className='text-blue-400' title='عمومی' />
                ) : (
                  <FaLock className='text-gray-500' title='خصوصی' />
                )}
              </div>

              <p className='text-gray-400 mb-6 text-sm'>
                {playlist.items.length} آیتم
              </p>

              {/* Thumbnails Preview */}
              <div className='flex -space-x-3 space-x-reverse mb-6 overflow-hidden'>
                {playlist.items.slice(0, 4).map((item: any, idx) => (
                  <div
                    key={idx}
                    className='w-10 h-10 md:w-12 md:h-12 rounded-full border-2 border-[#191919] overflow-hidden relative'
                  >
                    <Image
                      src={
                        item.contentId?.poster_path
                          ? item.contentId.poster_path
                          : '/assets/images/placeholder.jpg'
                      }
                      alt={item.contentId?.title || 'movie'}
                      fill
                      className='object-cover'
                      sizes='(max-width: 768px) 40px, 48px'
                    />
                  </div>
                ))}
                {playlist.items.length > 4 && (
                  <div className='w-10 h-10 md:w-12 md:h-12 rounded-full border-2 border-[#191919] bg-gray-800 flex items-center justify-center text-xs text-white font-bold'>
                    +{playlist.items.length - 4}
                  </div>
                )}
              </div>

              <div className='flex justify-between items-center'>
                <button
                  onClick={() => router.push(`/library/${playlist._id}`)}
                  className='text-sm text-gray-300 hover:text-white'
                >
                  مشاهده محتوا
                </button>
                <button
                  onClick={() => handleDelete(playlist._id)}
                  aria-label={`حذف لیست ${playlist.name}`}
                  className='text-red-500 hover:text-red-400 p-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                >
                  <FaTrash aria-hidden='true' />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className='fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4'>
          <div
            role='dialog'
            aria-modal='true'
            aria-label='ایجاد لیست پخش جدید'
            className='bg-[#191919] p-8 rounded-lg max-w-md w-full border border-gray-700'
          >
            <h2 className='text-2xl font-bold text-white mb-6'>
              ایجاد لیست پخش جدید
            </h2>

            {error && (
              <div className='bg-red-500/20 text-red-500 p-3 rounded mb-4 text-sm border border-red-500/50'>
                {error}
                {error.includes('Upgrade') || error.includes('پلن') ? (
                  <button
                    onClick={() => router.push('/pricing')}
                    className='block mt-2 underline font-bold'
                  >
                    ارتقای پلن
                  </button>
                ) : null}
              </div>
            )}

            <form onSubmit={handleCreate}>
              <div className='mb-4'>
                <label htmlFor='newPlaylistName' className='block text-gray-400 mb-2'>نام لیست</label>
                <input
                  id='newPlaylistName'
                  type='text'
                  value={newPlaylistName}
                  onChange={(e) => {
                    setNewPlaylistName(e.target.value);
                    setError('');
                  }}
                  className='w-full bg-[#222] border border-gray-700 rounded p-3 text-white focus:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]'
                  placeholder='مثلا: فیلم‌های اکشن مورد علاقه'
                />
              </div>

              <div className='mb-6 flex items-center gap-3'>
                <input
                  type='checkbox'
                  id='isPublic'
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className='w-4 h-4'
                />
                <label htmlFor='isPublic' className='text-gray-400 select-none'>
                  این لیست عمومی باشد؟
                </label>
              </div>

              <div className='flex gap-4'>
                <button
                  type='button'
                  onClick={() => setShowCreateModal(false)}
                  className='flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded font-bold'
                >
                  انصراف
                </button>
                <button
                  type='submit'
                  className='flex-1 bg-[var(--primary)] hover:bg-red-700 text-white py-3 rounded font-bold'
                >
                  ایجاد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
