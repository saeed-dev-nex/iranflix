'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FaPlay,
  FaPlus,
  FaShareAlt,
  FaStar,
  FaVideo,
  FaHeart,
  FaRegHeart,
  FaUsers,
  FaGlobeAmericas,
  FaLanguage,
  FaCalendarAlt,
  FaClock,
  FaFilm,
  FaTv,
} from 'react-icons/fa';
import { Movie } from '@/types';
import TrailerModal from './TrailerModal';
import AddToPlaylistModal from '@/components/shared/AddToPlaylistModal';
import { useSession } from 'next-auth/react';
import { useFavorites } from '@/hooks/useFavorites';
import { useSubscription } from '@/hooks/useSubscription';
import StarRating from '../shared/StarRating';
import EnhancedVideoPlayer from '../player/EnhancedVideoPlayer';
import QualitySelector, { type StreamQuality } from '../player/QualitySelector';
import toast from 'react-hot-toast';

interface MovieInfoProps {
  movie: Movie;
}

export default function MovieInfo({ movie }: MovieInfoProps) {
  const { data: session } = useSession();
  const router = useRouter();
  // Use the subscription hook to get fresh subscription data from API
  const { userPlan, isAuthenticated } = useSubscription();
  const [showTrailer, setShowTrailer] = useState(false);
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [loadingFav, setLoadingFav] = useState(false);
  const [showQualitySelector, setShowQualitySelector] = useState(false);
  const [selectedQuality, setSelectedQuality] = useState<StreamQuality | null>(
    null
  );
  const [selectedIsDubbed, setSelectedIsDubbed] = useState(false);
  const [showPlayer, setShowPlayer] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();

  // State for user score
  const [userRatingAvg, setUserRatingAvg] = useState(
    movie.user_rating_average || 0
  );
  const [userRatingCount, setUserRatingCount] = useState(
    movie.user_rating_count || 0
  );

  const isFav = isFavorite(movie._id);

  const handleToggleFavorite = async () => {
    if (!session) {
      toast.error('برای افزودن به علاقه‌مندی‌ها لطفا وارد شوید.');
      router.push('/login');
      return;
    }

    setLoadingFav(true);
    try {
      await toggleFavorite(
        movie._id,
        movie.type === 'series' ? 'TVSeries' : 'Movie'
      );
    } finally {
      setLoadingFav(false);
    }
  };

  const openPlaylistModal = () => {
    if (!session) {
      toast.error('برای افزودن به لیست پخش لطفا وارد شوید.');
      router.push('/login');
      return;
    }
    setShowPlaylistModal(true);
  };

  const handleUserRatingUpdate = (newAvg: number, newCount?: number) => {
    setUserRatingAvg(newAvg);
    if (newCount !== undefined) {
      setUserRatingCount(newCount);
    }
  };

  // Handle Play Online - Redirect to login if not authenticated
  const handlePlayOnline = () => {
    // Check authentication first
    if (!session) {
      toast.error('برای پخش آنلاین لطفا وارد شوید.');
      router.push('/login');
      return;
    }

    // Check if stream links exist in database
    const streamLinks = movie.stream_links || [];
    if (streamLinks.length === 0) {
      toast.error('لینک پخشی برای پلن شما در دسترس نیست. اشتراک خود را ارتقا دهید.');
      return;
    }

    // Show quality selector dialog
    setShowQualitySelector(true);
  };

  const handleQualitySelect = (quality: StreamQuality, isDubbed: boolean) => {
    setSelectedQuality(quality);
    setSelectedIsDubbed(isDubbed);
    setShowQualitySelector(false);
    setShowPlayer(true);
  };

  // Helper: Get country flag emoji from ISO code
  const getCountryFlag = (isoCode: string) => {
    if (!isoCode || isoCode.length !== 2) return '🌍';
    const codePoints = isoCode
      .toUpperCase()
      .split('')
      .map((char) => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  };

  // Extract production countries and spoken languages
  const countries = movie.production_countries || [];
  const languages = movie.spoken_languages || [];

  return (
    <>
      <div className='relative w-full min-h-[85vh]'>
        {/* Background with cinematic gradient overlay */}
        <div
          className='absolute inset-0 bg-cover bg-center bg-no-repeat'
          style={{
            backgroundImage: `url(${
              movie.backdrop_path ||
              movie.poster_path ||
              '/assets/images/placeholder.jpg'
            })`,
          }}
        >
          {/* Multi-layer gradient for depth */}
          <div className='absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/70 to-transparent'></div>
          <div className='absolute inset-0 bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a]/50 to-transparent'></div>
          <div className='absolute inset-0 bg-black/20'></div>
        </div>

        {/* Main Content */}
        <div className='relative h-full flex items-end pb-12 px-4 md:px-16 pt-32'>
          <div className='flex flex-col lg:flex-row gap-10 items-start w-full max-w-7xl mx-auto'>
            {/* Poster with glassmorphism effect */}
            <div className='hidden lg:block flex-shrink-0'>
              <div className='relative group'>
                <div className='absolute -inset-1 bg-gradient-to-r from-primary via-purple-500 to-pink-500 rounded-2xl blur-lg opacity-50 group-hover:opacity-75 transition duration-500'></div>
                <div className='relative w-72 rounded-xl overflow-hidden shadow-2xl border border-white/10 backdrop-blur-sm'>
                  <img
                    src={movie.poster_path || '/assets/images/placeholder.jpg'}
                    alt={movie.title || movie.name || 'Movie Poster'}
                    className='w-full h-auto transform group-hover:scale-105 transition duration-500'
                  />
                </div>
              </div>
            </div>

            {/* Info Section */}
            <div className='flex-1 space-y-6 text-white'>
              {/* Title Section */}
              <div className='space-y-2'>
                <h1 className='text-4xl md:text-5xl lg:text-6xl font-bold leading-tight bg-gradient-to-r from-white via-gray-100 to-gray-300 bg-clip-text text-transparent'>
                  {movie.title || movie.name}
                </h1>
                {movie.original_title &&
                  movie.original_title !== movie.title && (
                    <h2 className='text-lg md:text-xl text-gray-400 font-medium'>
                      {movie.original_title}
                    </h2>
                  )}
              </div>

              {/* Rating Badges */}
              <div className='flex flex-wrap items-center gap-4'>
                {/* IMDB Score */}
                <div className='flex items-center gap-2 bg-gradient-to-r from-yellow-500/20 to-yellow-600/10 backdrop-blur-sm px-4 py-2 rounded-xl border border-yellow-500/30'>
                  <span className='bg-yellow-500 text-black px-2 py-0.5 rounded-md font-black text-xs'>
                    IMDb
                  </span>
                  <span className='flex items-center gap-1 text-white font-bold text-lg'>
                    <FaStar className='text-yellow-500' />
                    {movie.vote_average?.toFixed(1) || 'N/A'}
                  </span>
                </div>

                {/* User Score */}
                <div className='flex items-center gap-2 bg-gradient-to-r from-blue-500/20 to-blue-600/10 backdrop-blur-sm px-4 py-2 rounded-xl border border-blue-500/30'>
                  <FaUsers className='text-blue-400' />
                  <span className='flex items-center gap-1 text-white font-bold text-lg'>
                    <FaStar className='text-blue-500' />
                    {userRatingAvg > 0 ? userRatingAvg.toFixed(1) : 'N/A'}
                  </span>
                  {userRatingCount > 0 && (
                    <span className='text-xs text-gray-400'>
                      ({userRatingCount} رای)
                    </span>
                  )}
                </div>
              </div>

              {/* Meta Info Pills */}
              <div className='flex flex-wrap items-center gap-3 text-sm'>
                {/* Year */}
                {(movie.release_date || (movie as any).first_air_date) && (
                  <div className='flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full border border-white/10 hover:border-white/30 transition'>
                    <FaCalendarAlt className='text-primary' />
                    <span>
                      {new Date(
                        movie.release_date || (movie as any).first_air_date
                      ).getFullYear()}
                    </span>
                  </div>
                )}

                {/* Runtime / Episodes */}
                {movie.type === 'series' ? (
                  <>
                    {(movie as any).number_of_seasons && (
                      <div className='flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full border border-white/10 hover:border-white/30 transition'>
                        <FaTv className='text-primary' />
                        <span>{(movie as any).number_of_seasons} فصل</span>
                      </div>
                    )}
                    {(movie as any).number_of_episodes && (
                      <div className='flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full border border-white/10 hover:border-white/30 transition'>
                        <FaFilm className='text-primary' />
                        <span>{(movie as any).number_of_episodes} قسمت</span>
                      </div>
                    )}
                  </>
                ) : (
                  movie.runtime && (
                    <div className='flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full border border-white/10 hover:border-white/30 transition'>
                      <FaClock className='text-primary' />
                      <span>{movie.runtime} دقیقه</span>
                    </div>
                  )
                )}

                {/* Quality Badge */}
                {movie.quality && (
                  <div className='bg-gradient-to-r from-primary to-red-600 px-4 py-2 rounded-full font-bold text-sm uppercase shadow-lg shadow-primary/30'>
                    {movie.quality}
                  </div>
                )}
              </div>

              {/* Country & Language Section - Modern Cards */}
              {(countries.length > 0 || languages.length > 0) && (
                <div className='flex flex-wrap gap-4'>
                  {/* Country Card */}
                  {countries.length > 0 && (
                    <div className='group flex items-center gap-3 bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/10 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300'>
                      <div className='w-10 h-10 flex items-center justify-center bg-gradient-to-br from-primary/30 to-purple-500/30 rounded-xl group-hover:scale-110 transition-transform'>
                        <FaGlobeAmericas className='text-primary text-lg' />
                      </div>
                      <div className='flex flex-col'>
                        <span className='text-xs text-gray-400 font-medium'>
                          کشور سازنده
                        </span>
                        <div className='flex items-center gap-2 flex-wrap'>
                          {countries.slice(0, 3).map((c, idx) => (
                            <span
                              key={idx}
                              className='text-white font-medium flex items-center gap-1'
                            >
                              <span className='text-lg'>
                                {getCountryFlag(c.iso_3166_1)}
                              </span>
                              {c.name}
                              {idx < Math.min(countries.length, 3) - 1 && (
                                <span className='text-gray-500 mx-1'>•</span>
                              )}
                            </span>
                          ))}
                          {countries.length > 3 && (
                            <span className='text-gray-400 text-xs'>
                              +{countries.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Language Card */}
                  {languages.length > 0 && (
                    <div className='group flex items-center gap-3 bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/10 hover:border-blue-500/50 hover:shadow-lg hover:shadow-blue-500/10 transition-all duration-300'>
                      <div className='w-10 h-10 flex items-center justify-center bg-gradient-to-br from-blue-500/30 to-cyan-500/30 rounded-xl group-hover:scale-110 transition-transform'>
                        <FaLanguage className='text-blue-400 text-lg' />
                      </div>
                      <div className='flex flex-col'>
                        <span className='text-xs text-gray-400 font-medium'>
                          زبان
                        </span>
                        <div className='flex items-center gap-2 flex-wrap'>
                          {languages.slice(0, 3).map((l, idx) => (
                            <span key={idx} className='text-white font-medium'>
                              {l.name || l.english_name}
                              {idx < Math.min(languages.length, 3) - 1 && (
                                <span className='text-gray-500 mx-1'>•</span>
                              )}
                            </span>
                          ))}
                          {languages.length > 3 && (
                            <span className='text-gray-400 text-xs'>
                              +{languages.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Genres */}
              <div className='flex flex-wrap gap-2'>
                {Array.isArray(movie.genres) &&
                  movie.genres.map((g: any, idx: number) => (
                    <span
                      key={typeof g === 'string' ? g : g._id || idx}
                      className='text-sm text-primary border border-primary/50 px-4 py-1.5 rounded-full bg-primary/10 hover:bg-primary/20 hover:border-primary transition-all cursor-pointer'
                    >
                      {typeof g === 'string' ? g : g.name}
                    </span>
                  ))}
              </div>

              {/* Overview */}
              <p className='text-gray-300 text-base md:text-lg leading-relaxed max-w-3xl line-clamp-4 md:line-clamp-none'>
                {movie.overview}
              </p>

              {/* User Rating */}
              <div className='py-2 max-w-xs'>
                <StarRating
                  contentId={movie._id}
                  contentType={movie.type === 'series' ? 'tvSeries' : 'Movie'}
                  initialRating={0}
                  onRatingUpdate={handleUserRatingUpdate}
                />
              </div>

              {/* Action Buttons */}
              <div className='flex items-center gap-3 pt-4 flex-wrap'>
                <button
                  onClick={handlePlayOnline}
                  className='group flex items-center gap-3 bg-gradient-to-r from-primary to-red-600 hover:from-red-600 hover:to-primary text-white px-8 py-4 rounded-xl font-bold transition-all transform hover:scale-105 shadow-lg shadow-primary/30 hover:shadow-primary/50'
                >
                  <FaPlay className='group-hover:animate-pulse' />
                  <span>پخش آنلاین</span>
                </button>

                {movie.video_source && (
                  <button
                    onClick={() => setShowTrailer(true)}
                    className='flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-6 py-4 rounded-xl font-bold backdrop-blur-sm transition-all border border-white/10 hover:border-white/30'
                  >
                    <FaVideo />
                    <span>پیش‌نمایش</span>
                  </button>
                )}

                <button
                  onClick={openPlaylistModal}
                  className='flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-6 py-4 rounded-xl font-bold backdrop-blur-sm transition-all border border-white/10 hover:border-white/30'
                >
                  <FaPlus />
                  <span className='hidden sm:inline'>افزودن به لیست</span>
                </button>

                <button
                  onClick={handleToggleFavorite}
                  disabled={loadingFav}
                  className={`flex items-center justify-center w-14 h-14 rounded-xl font-bold backdrop-blur-sm transition-all border ${
                    isFav
                      ? 'bg-red-500/20 border-red-500/50 hover:bg-red-500/30'
                      : 'bg-white/10 border-white/10 hover:bg-white/20 hover:border-white/30'
                  }`}
                  title='افزودن به علاقه‌مندی‌ها'
                >
                  {isFav ? (
                    <FaHeart className='text-red-500 text-xl' />
                  ) : (
                    <FaRegHeart className='text-xl' />
                  )}
                </button>

                <button className='flex items-center justify-center w-14 h-14 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold backdrop-blur-sm transition-all border border-white/10 hover:border-white/30'>
                  <FaShareAlt className='text-xl' />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <TrailerModal
        isOpen={showTrailer}
        onClose={() => setShowTrailer(false)}
        videoSource={movie.video_source}
        title={movie.title}
      />

      <AddToPlaylistModal
        isOpen={showPlaylistModal}
        onClose={() => setShowPlaylistModal(false)}
        contentId={movie._id}
        contentType={movie.type === 'series' ? 'TVSeries' : 'Movie'}
      />

      {/* Quality Selector */}
      <QualitySelector
        open={showQualitySelector}
        streamLinks={movie.stream_links || []}
        userPlan={userPlan}
        onSelect={handleQualitySelect}
        onClose={() => setShowQualitySelector(false)}
        title={movie.title || movie.name}
        subtitles={movie.subtitles || []}
      />

      {/* Video Player */}
      {showPlayer && selectedQuality && (
        <EnhancedVideoPlayer
          streamLinks={movie.stream_links || []}
          poster={movie.poster_path || ''}
          title={movie.title || movie.name || ''}
          onClose={() => {
            setShowPlayer(false);
            setSelectedQuality(null);
            setSelectedIsDubbed(false);
          }}
          userPlan={userPlan}
          selectedQuality={selectedQuality}
          selectedIsDubbed={selectedIsDubbed}
          subtitles={movie.subtitles || []}
          contentId={movie._id}
          contentType={movie.type === 'series' ? 'TVSeries' : 'Movie'}
        />
      )}
    </>
  );
}
