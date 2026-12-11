'use client';

import React, { useState, useEffect } from 'react';
import { FaTimes, FaPlus, FaFilm, FaTv, FaUser } from 'react-icons/fa';
import api from '@/lib/axios';

interface PreferencesManagerProps {
  token: string;
}

interface UserPreferences {
  filmGenres: string[];
  seriesGenres: string[];
  likedActors: string[];
}

interface AvailableOptions {
  movieGenres: string[];
  seriesGenres: string[];
  actors: { name: string; profile_path: string }[];
}

const PreferencesManager: React.FC<PreferencesManagerProps> = ({ token }) => {
  const [preferences, setPreferences] = useState<UserPreferences>({
    filmGenres: [],
    seriesGenres: [],
    likedActors: [],
  });
  const [options, setOptions] = useState<AvailableOptions>({
    movieGenres: [],
    seriesGenres: [],
    actors: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [showAddModal, setShowAddModal] = useState<string | null>(null); // 'filmGenres' | 'seriesGenres' | 'actors'
  const [actorSearch, setActorSearch] = useState('');
  const [actorResults, setActorResults] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Fetch user preferences and available options
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch user preferences
        const userRes = await api.get('/users/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (userRes.data.success && userRes.data.data.preferences) {
          const prefs = userRes.data.data.preferences;
          setPreferences({
            filmGenres: prefs.filmGenres || [],
            seriesGenres: prefs.seriesGenres || [],
            likedActors: prefs.likedActors || [],
          });
        }

        // Fetch available options from onboarding
        const optionsRes = await api.get('/onboarding/options', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (optionsRes.data.success) {
          setOptions(optionsRes.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch preferences', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token]);

  // Actor search
  useEffect(() => {
    if (!actorSearch || actorSearch.length < 2) {
      setActorResults([]);
      return;
    }

    const searchActors = async () => {
      setSearchLoading(true);
      try {
        const res = await api.get('/onboarding/search-actors', {
          params: { query: actorSearch },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data.success) {
          setActorResults(res.data.data);
        }
      } catch (err) {
        console.error('Actor search failed', err);
      } finally {
        setSearchLoading(false);
      }
    };

    const timeoutId = setTimeout(searchActors, 500);
    return () => clearTimeout(timeoutId);
  }, [actorSearch, token]);

  const removeItem = (category: keyof UserPreferences, item: string) => {
    setPreferences((prev) => ({
      ...prev,
      [category]: prev[category].filter((i) => i !== item),
    }));
  };

  const addItem = (category: keyof UserPreferences, item: string) => {
    if (preferences[category].includes(item)) return;
    setPreferences((prev) => ({
      ...prev,
      [category]: [...prev[category], item],
    }));
  };

  const savePreferences = async () => {
    setSaving(true);
    setMessage({ text: '', type: '' });

    try {
      const res = await api.put(
        '/users/preferences',
        {
          filmGenres: preferences.filmGenres,
          seriesGenres: preferences.seriesGenres,
          likedActors: preferences.likedActors,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (res.data.success) {
        setMessage({ text: 'تنظیمات با موفقیت ذخیره شد.', type: 'success' });
      } else {
        setMessage({ text: 'خطا در ذخیره تنظیمات', type: 'error' });
      }
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.message || 'خطا در ارتباط با سرور',
        type: 'error',
      });
    } finally {
      setSaving(false);
      setTimeout(() => setMessage({ text: '', type: '' }), 3000);
    }
  };

  const getImageUrl = (path: string | undefined) => {
    if (!path) return '/assets/images/placeholder.jpg';
    if (path.startsWith('http')) return path;
    return `https://image.tmdb.org/t/p/w185${path}`;
  };

  if (loading) {
    return (
      <div className='text-center text-gray-400 py-8'>
        در حال بارگذاری ترجیحات...
      </div>
    );
  }

  return (
    <div className='space-y-8'>
      {/* Message */}
      {message.text && (
        <div
          className={`p-3 rounded text-sm ${
            message.type === 'success'
              ? 'bg-green-500/20 text-green-500'
              : 'bg-red-500/20 text-red-500'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Film Genres */}
      <div className='bg-[#222] p-6 rounded-xl border border-gray-800'>
        <div className='flex items-center justify-between mb-4'>
          <h3 className='text-lg font-bold text-white flex items-center gap-2'>
            <FaFilm className='text-red-500' />
            سبک‌های فیلم مورد علاقه
          </h3>
          <button
            onClick={() => setShowAddModal('filmGenres')}
            className='text-[var(--primary)] flex items-center gap-1 text-sm hover:text-white transition'
          >
            <FaPlus size={12} /> افزودن
          </button>
        </div>
        <div className='flex flex-wrap gap-2'>
          {preferences.filmGenres.length === 0 ? (
            <span className='text-gray-500 text-sm'>
              هیچ سبکی انتخاب نشده است
            </span>
          ) : (
            preferences.filmGenres.map((genre) => (
              <span
                key={genre}
                className='bg-red-500/20 border border-red-500/50 text-red-400 px-3 py-1.5 rounded-full text-sm flex items-center gap-2'
              >
                {genre}
                <button
                  onClick={() => removeItem('filmGenres', genre)}
                  className='hover:text-white transition'
                >
                  <FaTimes size={12} />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* Series Genres */}
      <div className='bg-[#222] p-6 rounded-xl border border-gray-800'>
        <div className='flex items-center justify-between mb-4'>
          <h3 className='text-lg font-bold text-white flex items-center gap-2'>
            <FaTv className='text-indigo-500' />
            سبک‌های سریال مورد علاقه
          </h3>
          <button
            onClick={() => setShowAddModal('seriesGenres')}
            className='text-[var(--primary)] flex items-center gap-1 text-sm hover:text-white transition'
          >
            <FaPlus size={12} /> افزودن
          </button>
        </div>
        <div className='flex flex-wrap gap-2'>
          {preferences.seriesGenres.length === 0 ? (
            <span className='text-gray-500 text-sm'>
              هیچ سبکی انتخاب نشده است
            </span>
          ) : (
            preferences.seriesGenres.map((genre) => (
              <span
                key={genre}
                className='bg-indigo-500/20 border border-indigo-500/50 text-indigo-400 px-3 py-1.5 rounded-full text-sm flex items-center gap-2'
              >
                {genre}
                <button
                  onClick={() => removeItem('seriesGenres', genre)}
                  className='hover:text-white transition'
                >
                  <FaTimes size={12} />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* Liked Actors */}
      <div className='bg-[#222] p-6 rounded-xl border border-gray-800'>
        <div className='flex items-center justify-between mb-4'>
          <h3 className='text-lg font-bold text-white flex items-center gap-2'>
            <FaUser className='text-green-500' />
            بازیگران مورد علاقه
          </h3>
          <button
            onClick={() => setShowAddModal('actors')}
            className='text-[var(--primary)] flex items-center gap-1 text-sm hover:text-white transition'
          >
            <FaPlus size={12} /> افزودن
          </button>
        </div>
        <div className='flex flex-wrap gap-2'>
          {preferences.likedActors.length === 0 ? (
            <span className='text-gray-500 text-sm'>
              هیچ بازیگری انتخاب نشده است
            </span>
          ) : (
            preferences.likedActors.map((actor) => (
              <span
                key={actor}
                className='bg-green-500/20 border border-green-500/50 text-green-400 px-3 py-1.5 rounded-full text-sm flex items-center gap-2'
              >
                {actor}
                <button
                  onClick={() => removeItem('likedActors', actor)}
                  className='hover:text-white transition'
                >
                  <FaTimes size={12} />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* Save Button */}
      <div className='flex justify-end'>
        <button
          onClick={savePreferences}
          disabled={saving}
          className='bg-[var(--primary)] hover:bg-red-700 text-white px-8 py-3 rounded-lg font-bold transition disabled:opacity-50'
        >
          {saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
        </button>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className='fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4'>
          <div className='bg-[#191919] p-6 rounded-xl max-w-lg w-full border border-gray-700 max-h-[80vh] overflow-y-auto'>
            <div className='flex justify-between items-center mb-6'>
              <h3 className='text-xl font-bold text-white'>
                {showAddModal === 'filmGenres'
                  ? 'افزودن سبک فیلم'
                  : showAddModal === 'seriesGenres'
                  ? 'افزودن سبک سریال'
                  : 'افزودن بازیگر'}
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(null);
                  setActorSearch('');
                  setActorResults([]);
                }}
                className='text-gray-400 hover:text-white'
              >
                <FaTimes />
              </button>
            </div>

            {showAddModal === 'actors' ? (
              <div>
                <input
                  type='text'
                  placeholder='جستجوی نام بازیگر...'
                  value={actorSearch}
                  onChange={(e) => setActorSearch(e.target.value)}
                  className='w-full bg-[#222] border border-gray-700 rounded-lg p-3 text-white mb-4'
                />
                {searchLoading ? (
                  <div className='text-center text-gray-400 py-4'>
                    در حال جستجو...
                  </div>
                ) : (
                  <div className='grid grid-cols-3 gap-3 max-h-64 overflow-y-auto'>
                    {/* Popular actors first */}
                    {actorSearch.length < 2 ? (
                      options.actors.slice(0, 12).map((actor) => (
                        <button
                          key={actor.name}
                          onClick={() => {
                            addItem('likedActors', actor.name);
                            setShowAddModal(null);
                          }}
                          disabled={preferences.likedActors.includes(
                            actor.name
                          )}
                          className={`p-2 rounded-lg text-center transition ${
                            preferences.likedActors.includes(actor.name)
                              ? 'bg-green-500/20 border border-green-500/50 opacity-50'
                              : 'bg-gray-800 hover:bg-gray-700 border border-gray-700'
                          }`}
                        >
                          <img
                            src={getImageUrl(actor.profile_path)}
                            alt={actor.name}
                            className='w-16 h-16 rounded-full mx-auto mb-2 object-cover'
                          />
                          <span className='text-white text-xs block truncate'>
                            {actor.name}
                          </span>
                        </button>
                      ))
                    ) : actorResults.length > 0 ? (
                      actorResults.map((actor: any) => (
                        <button
                          key={actor.name}
                          onClick={() => {
                            addItem('likedActors', actor.name);
                            setShowAddModal(null);
                          }}
                          disabled={preferences.likedActors.includes(
                            actor.name
                          )}
                          className={`p-2 rounded-lg text-center transition ${
                            preferences.likedActors.includes(actor.name)
                              ? 'bg-green-500/20 border border-green-500/50 opacity-50'
                              : 'bg-gray-800 hover:bg-gray-700 border border-gray-700'
                          }`}
                        >
                          <img
                            src={getImageUrl(actor.profile_path)}
                            alt={actor.name}
                            className='w-16 h-16 rounded-full mx-auto mb-2 object-cover'
                          />
                          <span className='text-white text-xs block truncate'>
                            {actor.name}
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className='col-span-3 text-center text-gray-500 py-4'>
                        نتیجه‌ای یافت نشد
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className='grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto'>
                {(showAddModal === 'filmGenres'
                  ? options.movieGenres
                  : options.seriesGenres
                ).map((genre) => {
                  const selected =
                    showAddModal === 'filmGenres'
                      ? preferences.filmGenres.includes(genre)
                      : preferences.seriesGenres.includes(genre);
                  return (
                    <button
                      key={genre}
                      onClick={() => {
                        addItem(
                          showAddModal as 'filmGenres' | 'seriesGenres',
                          genre
                        );
                        setShowAddModal(null);
                      }}
                      disabled={selected}
                      className={`p-3 rounded-lg text-sm font-medium transition ${
                        selected
                          ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                          : showAddModal === 'filmGenres'
                          ? 'bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20'
                          : 'bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/20'
                      }`}
                    >
                      {genre}
                      {selected && ' ✓'}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PreferencesManager;
