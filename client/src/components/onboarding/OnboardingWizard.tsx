'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FaCheck, FaSearch } from 'react-icons/fa';
import { useSession } from 'next-auth/react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/free-mode';
import 'swiper/css/navigation';

const OnboardingWizard = ({ onComplete }: { onComplete: () => void }) => {
  const router = useRouter();
  const { data: session } = useSession();
  const [step, setStep] = useState(1);
  const [options, setOptions] = useState<any>({
    movieGenres: [],
    seriesGenres: [],
    actors: [],
    movies: [],
    series: [],
  });
  const [selections, setSelections] = useState<any>({
    movieGenres: [],
    seriesGenres: [],
    likedActors: [],
    likedMovies: [],
    likedSeries: [],
  });
  const [loading, setLoading] = useState(true);

  // Actor Search State
  const [actorQuery, setActorQuery] = useState('');
  const [actorResults, setActorResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const fetchOptions = async () => {
      // @ts-ignore
      const token = session?.user?.accessToken;
      if (!token) return;

      try {
        const res = await fetch(
          'http://localhost:5000/api/onboarding/options',
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const data = await res.json();
        if (data.success) {
          setOptions(data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    if (session) {
      fetchOptions();
    }
  }, [session]);

  // Actor Search Handler
  useEffect(() => {
    const searchActors = async () => {
      if (!actorQuery || actorQuery.length < 2) {
        setActorResults([]);
        return;
      }

      setIsSearching(true);
      // @ts-ignore
      const token = session?.user?.accessToken;

      try {
        const res = await fetch(
          `http://localhost:5000/api/onboarding/search-actors?query=${encodeURIComponent(
            actorQuery
          )}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const data = await res.json();
        if (data.success) {
          setActorResults(data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearching(false);
      }
    };

    const timeoutId = setTimeout(() => {
      if (actorQuery) searchActors();
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [actorQuery, session]);

  const toggleSelection = (category: string, item: any) => {
    // console.log('Toggling selection:', category, item);
    const current = selections[category];
    if (!current) {
      console.error('Invalid category:', category);
      return;
    }
    const exists = current.includes(item);
    if (exists) {
      const newSel = current.filter((i: any) => i !== item);
      setSelections({
        ...selections,
        [category]: newSel,
      });
    } else {
      const newSel = [...current, item];
      setSelections({ ...selections, [category]: newSel });
    }
  };

  const handleNext = async () => {
    // console.log('Handling Next. Step:', step, 'Selections:', selections);
    if (step === 1) {
      // Movie Genres
      if (selections.movieGenres.length < 3)
        return alert('لطفا حداقل ۳ سبک فیلم انتخاب کنید');
      setStep(2);
    } else if (step === 2) {
      // Series Genres
      if (selections.seriesGenres.length < 3)
        return alert('لطفا حداقل ۳ سبک سریال انتخاب کنید');
      setStep(3);
    } else if (step === 3) {
      // Actors
      if (selections.likedActors.length < 3)
        return alert('لطفا حداقل ۳ بازیگر انتخاب کنید');
      setStep(4);
    } else if (step === 4) {
      // Movies
      if (selections.likedMovies.length < 3)
        return alert('لطفا حداقل ۳ فیلم انتخاب کنید');
      setStep(5);
    } else if (step === 5) {
      // Series
      if (selections.likedSeries.length < 3)
        return alert('لطفا حداقل ۳ سریال انتخاب کنید');
      await handleSubmit();
    }
  };

  const handleSubmit = async () => {
    // @ts-ignore
    const token = session?.user?.accessToken;

    // Send genres separately for content-type-specific recommendations
    const preferences = {
      filmGenres: selections.movieGenres,
      seriesGenres: selections.seriesGenres,
      likedActors: selections.likedActors,
      likedContent: [...selections.likedMovies, ...selections.likedSeries],
    };

    try {
      await fetch('http://localhost:5000/api/onboarding/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(preferences),
      });
      if (onComplete) onComplete();
      else window.location.reload();
    } catch (err) {
      console.error(err);
    }
  };

  const getImageUrl = (path: string | undefined, size = 'w342') => {
    if (!path) return '/assets/images/placeholder.jpg';
    if (path.startsWith('http')) return path;
    return `https://image.tmdb.org/t/p/${size}${path}`;
  };

  if (loading)
    return (
      <div className='fixed inset-0 bg-black/90 flex items-center justify-center z-50'>
        <div className='text-white text-xl animate-pulse'>
          در حال بارگذاری اطلاعات...
        </div>
      </div>
    );

  const totalSteps = 5;
  const progressPercentage = (step / totalSteps) * 100;

  return (
    <div
      className='fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4 backdrop-blur-sm'
      dir='rtl'
    >
      {/* Main Card */}
      <div className='bg-[#121212]/90 border border-white/10 rounded-2xl max-w-5xl w-full p-8 overflow-hidden relative shadow-2xl flex flex-col max-h-[90vh]'>
        {/* Progress Bar */}
        <div className='absolute top-0 right-0 left-0 h-1.5 bg-gray-800'>
          <div
            className='h-full bg-gradient-to-l from-red-600 to-orange-500 transition-all duration-500 ease-out'
            style={{ width: `${progressPercentage}%` }}
          />
        </div>

        {/* Header */}
        <div className='mb-6 mt-2 text-center'>
          <span className='text-xs font-medium text-gray-500 uppercase tracking-widest'>
            گام {step} از {totalSteps}
          </span>
          <h2 className='text-3xl font-bold text-white mt-2 mb-2'>
            تجربه خود را شخصی‌سازی کنید
          </h2>
          <p className='text-gray-400 text-sm'>
            علایق خود را انتخاب کنید تا هوش مصنوعی IronFlix بهترین‌ها را به شما
            پیشنهاد دهد.
          </p>
        </div>

        {/* Content Area (Scrollable) */}
        <div className='flex-1 overflow-y-auto custom-scrollbar px-2 py-4'>
          {/* STEP 1: MOVIE GENRES */}
          {step === 1 && (
            <div className='animate-fadeIn'>
              <h3 className='text-xl text-primary font-semibold mb-6 border-r-4 border-primary pr-3'>
                سبک‌های فیلم (حداقل ۳ مورد)
              </h3>
              <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3'>
                {options.movieGenres?.map((genre: any) => {
                  const isSelected = selections.movieGenres.includes(genre);
                  return (
                    <button
                      key={genre}
                      onClick={() => toggleSelection('movieGenres', genre)}
                      className={`
                        relative p-4 rounded-xl border text-sm font-bold transition-all duration-200
                        flex items-center justify-center text-center overflow-hidden group
                        ${
                          isSelected
                            ? 'border-red-500 bg-red-500/10 text-white shadow-[0_0_15px_rgba(220,38,38,0.4)]'
                            : 'border-gray-700 bg-gray-800/40 text-gray-400 hover:border-gray-500 hover:bg-gray-800'
                        }
                      `}
                    >
                      <span className='relative z-10'>{genre}</span>
                      {isSelected && (
                        <div className='absolute top-2 left-2 text-red-500 text-xs'>
                          <FaCheck />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: SERIES GENRES */}
          {step === 2 && (
            <div className='animate-fadeIn'>
              <h3 className='text-xl text-primary font-semibold mb-6 border-r-4 border-primary pr-3'>
                سبک‌های سریال (حداقل ۳ مورد)
              </h3>
              <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3'>
                {options.seriesGenres?.map((genre: any) => {
                  const isSelected = selections.seriesGenres.includes(genre);
                  return (
                    <button
                      key={genre}
                      onClick={() => toggleSelection('seriesGenres', genre)}
                      className={`
                        relative p-4 rounded-xl border text-sm font-bold transition-all duration-200
                        flex items-center justify-center text-center overflow-hidden group
                        ${
                          isSelected
                            ? 'border-indigo-500 bg-indigo-500/10 text-white shadow-[0_0_15px_rgba(99,102,241,0.4)]'
                            : 'border-gray-700 bg-gray-800/40 text-gray-400 hover:border-gray-500 hover:bg-gray-800'
                        }
                      `}
                    >
                      <span className='relative z-10'>{genre}</span>
                      {isSelected && (
                        <div className='absolute top-2 left-2 text-indigo-500 text-xs'>
                          <FaCheck />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: ACTORS */}
          {step === 3 && (
            <div className='animate-fadeIn'>
              <div className='flex flex-col md:flex-row justify-between items-end md:items-center mb-6 border-r-4 border-primary pr-3 gap-4'>
                <h3 className='text-xl text-primary font-semibold whitespace-nowrap'>
                  بازیگران مورد علاقه (حداقل ۳ مورد)
                </h3>

                {/* Search Input */}
                <div className='relative w-full md:w-1/2'>
                  <FaSearch className='absolute right-3 top-3 text-gray-500' />
                  <input
                    type='text'
                    placeholder='جستجوی بازیگر...'
                    value={actorQuery}
                    onChange={(e) => setActorQuery(e.target.value)}
                    className='w-full bg-gray-800 border border-gray-700 rounded-lg py-2 pr-10 pl-4 text-white focus:border-primary focus:outline-none placeholder-gray-500'
                  />
                </div>
              </div>

              {/* Selected Actors Chips */}
              {selections.likedActors.length > 0 && (
                <div className='flex flex-wrap gap-2 mb-6 p-3 bg-gray-800/30 rounded-lg'>
                  <span className='text-sm text-gray-400 ml-2 py-1'>
                    انتخاب‌شده:
                  </span>
                  {selections.likedActors.map((actor: string) => (
                    <span
                      key={actor}
                      className='bg-primary/20 border border-primary text-primary px-3 py-1 rounded-full text-xs flex items-center gap-2'
                    >
                      {actor}
                      <button
                        onClick={() => toggleSelection('likedActors', actor)}
                        className='text-primary hover:text-white'
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {actorQuery.length > 1 ? (
                /* Search Results Grid */
                <div className='grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4 animate-fadeIn'>
                  {actorResults.length > 0 ? (
                    actorResults.map((actor: any) => {
                      const isSelected = selections.likedActors.includes(
                        actor.name
                      );
                      return (
                        <div
                          key={actor.name}
                          onClick={() =>
                            toggleSelection('likedActors', actor.name)
                          }
                          className='group cursor-pointer flex flex-col items-center gap-2'
                        >
                          <div
                            className={`
                            relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 transition-all duration-300
                            ${
                              isSelected
                                ? 'border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)] scale-105'
                                : 'border-gray-700 group-hover:border-gray-400'
                            }
                          `}
                          >
                            <img
                              src={getImageUrl(actor.profile_path, 'w185')}
                              alt={actor.name}
                              className='w-full h-full object-cover'
                            />
                            {isSelected && (
                              <div className='absolute inset-0 bg-green-500/30 flex items-center justify-center backdrop-blur-[1px] pointer-events-none'>
                                <FaCheck className='text-white text-2xl drop-shadow-md' />
                              </div>
                            )}
                          </div>
                          <span
                            className={`text-center text-sm transition-colors ${
                              isSelected
                                ? 'text-green-400 font-bold'
                                : 'text-gray-400 group-hover:text-white'
                            }`}
                          >
                            {actor.name}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className='col-span-full text-center text-gray-500 py-10'>
                      برای "{actorQuery}" نتیجه‌ای یافت نشد.
                    </div>
                  )}
                </div>
              ) : (
                /* Popular Actors Slider */
                <div className='animate-fadeIn w-full'>
                  <p className='text-gray-400 text-sm mb-4'>
                    بازیگران محبوب ({options.actors?.length || 0}):
                  </p>
                  <Swiper
                    slidesPerView={'auto'}
                    spaceBetween={20}
                    freeMode={true}
                    modules={[FreeMode, Navigation]}
                    className='mySwiper w-full !pb-8 !px-2'
                  >
                    {options.actors?.map((actor: any) => {
                      const isSelected = selections.likedActors.includes(
                        actor.name
                      );
                      return (
                        <SwiperSlide key={actor.name} className='!w-auto'>
                          <div
                            onClick={() =>
                              toggleSelection('likedActors', actor.name)
                            }
                            className='group cursor-pointer flex flex-col items-center gap-2 w-24 sm:w-28'
                          >
                            <div
                              className={`
                                        relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 transition-all duration-300
                                        ${
                                          isSelected
                                            ? 'border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)] scale-105'
                                            : 'border-gray-700 group-hover:border-gray-400'
                                        }
                                      `}
                            >
                              <img
                                src={getImageUrl(actor.profile_path, 'w185')}
                                alt={actor.name}
                                className='w-full h-full object-cover'
                              />
                              {isSelected && (
                                <div className='absolute inset-0 bg-green-500/30 flex items-center justify-center backdrop-blur-[1px] pointer-events-none'>
                                  <FaCheck className='text-white text-2xl drop-shadow-md' />
                                </div>
                              )}
                            </div>
                            <span
                              className={`text-center text-sm transition-colors truncate w-full ${
                                isSelected
                                  ? 'text-green-400 font-bold'
                                  : 'text-gray-400 group-hover:text-white'
                              }`}
                            >
                              {actor.name}
                            </span>
                          </div>
                        </SwiperSlide>
                      );
                    })}
                  </Swiper>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: MOVIES */}
          {step === 4 && (
            <div className='animate-fadeIn'>
              <h3 className='text-xl text-primary font-semibold mb-6 border-r-4 border-primary pr-3'>
                فیلم‌های محبوب (حداقل ۳ مورد)
              </h3>
              <div className='grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4'>
                {options.movies?.map((item: any) => {
                  const isSelected = selections.likedMovies.includes(item._id);
                  return (
                    <div
                      key={item._id}
                      onClick={() => toggleSelection('likedMovies', item._id)}
                      className={`
                        relative aspect-[2/3] rounded-lg overflow-hidden cursor-pointer border-2 transition-all duration-200
                        ${
                          isSelected
                            ? 'border-green-500 scale-105 shadow-xl'
                            : 'border-transparent hover:scale-[1.02]'
                        }
                      `}
                    >
                      <img
                        src={getImageUrl(item.poster_path)}
                        alt={item.title}
                        className='w-full h-full object-cover'
                      />
                      <div className='absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-2 pt-6'>
                        <p className='text-xs text-white font-medium truncate text-center'>
                          {item.title}
                        </p>
                      </div>

                      {isSelected && (
                        <div className='absolute inset-0 bg-green-500/20 backdrop-blur-[1px] flex items-center justify-center pointer-events-none'>
                          <div className='bg-green-500 rounded-full p-2 shadow-lg scale-110'>
                            <FaCheck className='text-white' />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: SERIES */}
          {step === 5 && (
            <div className='animate-fadeIn'>
              <h3 className='text-xl text-primary font-semibold mb-6 border-r-4 border-primary pr-3'>
                سریال‌های محبوب (حداقل ۳ مورد)
              </h3>
              <div className='grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4'>
                {options.series?.map((item: any) => {
                  const isSelected = selections.likedSeries.includes(item._id);
                  return (
                    <div
                      key={item._id}
                      onClick={() => toggleSelection('likedSeries', item._id)}
                      className={`
                        relative aspect-[2/3] rounded-lg overflow-hidden cursor-pointer border-2 transition-all duration-200
                        ${
                          isSelected
                            ? 'border-green-500 scale-105 shadow-xl'
                            : 'border-transparent hover:scale-[1.02]'
                        }
                      `}
                    >
                      <img
                        src={getImageUrl(item.poster_path)}
                        alt={item.title}
                        className='w-full h-full object-cover'
                      />
                      <div className='absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-2 pt-6'>
                        <p className='text-xs text-white font-medium truncate text-center'>
                          {item.title}
                        </p>
                      </div>

                      {isSelected && (
                        <div className='absolute inset-0 bg-green-500/20 backdrop-blur-[1px] flex items-center justify-center pointer-events-none'>
                          <div className='bg-green-500 rounded-full p-2 shadow-lg scale-110'>
                            <FaCheck className='text-white' />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className='mt-6 pt-4 border-t border-white/10 flex justify-between items-center'>
          <button
            onClick={() => {
              if (step > 1) setStep(step - 1);
            }}
            disabled={step === 1}
            className={`
               px-6 py-2.5 rounded-lg font-medium transition-colors
               ${
                 step === 1
                   ? 'text-gray-600 cursor-not-allowed'
                   : 'text-gray-300 hover:text-white hover:bg-white/5'
               }
             `}
          >
            قبلی
          </button>

          <div className='flex gap-2'>
            <button
              onClick={handleNext}
              className='px-8 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold shadow-lg shadow-red-900/20 active:scale-95 transition-all flex items-center gap-2'
            >
              {step === totalSteps ? 'پایان و شروع تماشا' : 'بعدی'}
              {step !== totalSteps && <span>&larr;</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingWizard;
