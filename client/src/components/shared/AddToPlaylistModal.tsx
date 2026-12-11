'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { getMyPlaylists, createPlaylist, addItemToPlaylist } from '@/lib/api';
import { Playlist } from '@/types';
import { FaPlus, FaTimes, FaLock, FaGlobe } from 'react-icons/fa';

interface Props {
  contentId: string;
  contentType: 'Movie' | 'TVSeries';
  isOpen: boolean;
  onClose: () => void;
}

export default function AddToPlaylistModal({
  contentId,
  contentType,
  isOpen,
  onClose,
}: Props) {
  const { data: session } = useSession();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (isOpen && session) {
      loadPlaylists();
    }
  }, [isOpen, session]);

  const loadPlaylists = async () => {
    if (!session) return;
    try {
      setLoading(true);
      const res = await getMyPlaylists(session.user.accessToken);
      if (res.success) setPlaylists(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!newPlaylistName.trim() || !session) return;
    try {
      const res = await createPlaylist(
        newPlaylistName,
        isPublic,
        session.user.accessToken
      );
      if (res.success) {
        setPlaylists([...playlists, res.data]);
        setCreating(false);
        setNewPlaylistName('');
      }
    } catch (err: any) {
      setMessage(err.response?.data?.message || 'Error creating playlist');
    }
  };

  const handleAddToPlaylist = async (playlistId: string) => {
    if (!session) return;
    try {
      await addItemToPlaylist(
        playlistId,
        contentId,
        contentType,
        session.user.accessToken
      );
      setMessage('با موفقیت به لیست افزوده شد!');
      setTimeout(() => {
        setMessage('');
        onClose();
      }, 1000);
    } catch (err: any) {
      console.error(err);
      setMessage(
        err.response?.data?.message ||
          err.response?.message ||
          'خطا در افزودن به لیست'
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className='fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4 text-right'
      onClick={onClose}
    >
      <div
        className='bg-[#191919] w-full max-w-md rounded-lg border border-gray-800 p-6'
        onClick={(e) => e.stopPropagation()}
      >
        <div className='flex justify-between items-center mb-6'>
          <h3 className='text-xl font-bold text-white'>افزودن به لیست پخش</h3>
          <button onClick={onClose} className='text-gray-400 hover:text-white'>
            <FaTimes />
          </button>
        </div>

        {message && (
          <div
            className={`p-3 rounded mb-4 text-sm ${
              message.includes('success') || message.includes('موفقیت')
                ? 'bg-green-500/20 text-green-500'
                : 'bg-red-500/20 text-red-500'
            }`}
          >
            {message}
          </div>
        )}

        <div className='max-h-[300px] overflow-y-auto mb-4 space-y-2'>
          {loading ? (
            <div className='text-center text-gray-400 border-2 border-red-500'>
              در حال بارگزاری...
            </div>
          ) : playlists.length === 0 ? (
            <div className='text-center text-gray-500 py-4'>
              لیستی یافت نشد. یکی بسازید!
            </div>
          ) : (
            playlists.map((p) => (
              <button
                key={p._id}
                onClick={() => handleAddToPlaylist(p._id)}
                className='w-full flex items-center justify-between bg-[#222] hover:bg-[#333] p-3 rounded text-right transition group'
              >
                <span className='text-white font-medium truncate group-hover:text-[var(--primary)]'>
                  {p.name}
                </span>
                <span className='text-xs text-gray-500 flex items-center gap-1'>
                  {p.isPublic ? (
                    <FaGlobe title='عمومی' />
                  ) : (
                    <FaLock title='خصوصی' />
                  )}
                  {p.items.length} آیتم
                </span>
              </button>
            ))
          )}
        </div>

        {creating ? (
          <div className='border-t border-gray-800 pt-4'>
            <input
              type='text'
              placeholder='نام لیست جدید...'
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              className='w-full bg-[#222] border border-gray-700 rounded p-2 text-white mb-2 text-right dir-rtl'
            />
            <div className='flex items-center gap-2 mb-3'>
              <input
                type='checkbox'
                id='new-public'
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              <label
                htmlFor='new-public'
                className='text-gray-400 text-sm cursor-pointer select-none'
              >
                لیست عمومی باشد
              </label>
            </div>
            <div className='flex gap-2'>
              <button
                onClick={handleCreate}
                className='flex-1 bg-[var(--primary)] text-white py-2 rounded font-bold text-sm'
              >
                ایجاد
              </button>
              <button
                onClick={() => setCreating(false)}
                className='flex-1 bg-gray-700 text-white py-2 rounded font-bold text-sm'
              >
                انصراف
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setCreating(true)}
            className='w-full bg-gray-800 hover:bg-gray-700 text-white py-3 rounded font-bold flex items-center justify-center gap-2 transition'
          >
            <FaPlus /> ایجاد لیست جدید
          </button>
        )}
      </div>
    </div>
  );
}
