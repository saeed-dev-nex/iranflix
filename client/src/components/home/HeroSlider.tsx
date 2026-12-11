import { useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, Navigation, EffectFade } from 'swiper/modules';
import Link from 'next/link';
import { FaPlay, FaPlus, FaHeart, FaRegHeart } from 'react-icons/fa';
import { Movie } from '@/types';
import { useSession } from 'next-auth/react';
import AddToPlaylistModal from '@/components/shared/AddToPlaylistModal';
import { useFavorites } from '@/hooks/useFavorites';
import { getAccessBadgeColor, getAccessConfig } from '@/lib/checkAccess';

interface HeroSliderProps {
  slides: Movie[];
}

function HeroSlideItem({ slide }: { slide: Movie }) {
  const { data: session } = useSession();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [loadingFav, setLoadingFav] = useState(false);

  const handleToggleFavorite = async () => {
    if (!session) {
      alert('لطفا وارد شوید.');
      return;
    }
    setLoadingFav(true);
    try {
      await toggleFavorite(
        slide._id,
        slide.type === 'series' ? 'TVSeries' : 'Movie'
      );
    } finally {
      setLoadingFav(false);
    }
  };

  const isFav = isFavorite(slide._id);

  return (
    <div
      className='relative w-full h-full bg-cover bg-center'
      style={{
        backgroundImage: `url(${
          slide?.backdrop_path
            ? slide.backdrop_path.startsWith('http')
              ? slide.backdrop_path
              : `https://image.tmdb.org/t/p/original${slide.backdrop_path}`
            : slide?.poster_path
            ? slide.poster_path.startsWith('http')
              ? slide.poster_path
              : `https://image.tmdb.org/t/p/original${slide.poster_path}`
            : '/assets/images/placeholder.jpg'
        })`,
        backgroundColor: '#141414',
      }}
    >
      {/* Gradient Overlay */}
      <div className='absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent'></div>
      <div className='absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-transparent'></div>

      <div className='absolute inset-0 flex items-center px-4 md:px-16'>
        <div className='max-w-2xl text-white space-y-6'>
          <div className='flex items-center gap-4 text-sm font-medium text-[var(--primary)]'>
            {slide.access_level && slide.access_level !== 'Free' && (
              <span
                className={`px-3 py-1 rounded text-white ${
                  getAccessConfig(slide.access_level).color
                }`}
              >
                {getAccessConfig(slide.access_level).label}
              </span>
            )}
            <span className='bg-white/10 px-2 py-1 rounded text-white'>
              {Array.isArray(slide.genres)
                ? slide.genres
                    .map((g) => (typeof g === 'string' ? g : g.name))
                    .join('، ')
                : 'ژانر'}
            </span>
            <span>
              {slide.release_date
                ? new Date(slide.release_date).getFullYear()
                : ''}
            </span>
            {slide.runtime && <span>{slide.runtime} دقیقه</span>}
            <span className='text-yellow-400'>★ {slide.vote_average}</span>
          </div>

          <h1 className='text-4xl md:text-6xl font-bold leading-tight'>
            {slide.title}
          </h1>

          <p className='text-gray-300 text-lg line-clamp-3 md:line-clamp-none'>
            {slide.overview}
          </p>

          <div className='flex items-center gap-4 pt-4'>
            <Link
              href={
                slide.slug
                  ? `/${slide.type === 'series' ? 'series' : 'movies'}/${
                      slide.slug
                    }`
                  : '#'
              }
              className='flex items-center gap-2 bg-[var(--primary)] hover:bg-red-700 text-white px-8 py-3 rounded font-bold transition transform hover:scale-105'
            >
              <FaPlay /> تماشا کنید
            </Link>

            <button
              onClick={() =>
                session ? setShowPlaylistModal(true) : alert('لطفا وارد شوید')
              }
              className='flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white px-6 py-3 rounded font-bold backdrop-blur-sm transition'
            >
              <FaPlus /> لیست پخش
            </button>

            <button
              onClick={handleToggleFavorite}
              className='flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white px-4 py-3 rounded font-bold backdrop-blur-sm transition'
              title='افزودن به علاقه‌مندی‌ها'
            >
              {isFav ? <FaHeart className='text-red-500' /> : <FaRegHeart />}
            </button>
          </div>
        </div>
      </div>

      <AddToPlaylistModal
        isOpen={showPlaylistModal}
        onClose={() => setShowPlaylistModal(false)}
        contentId={slide._id}
        contentType={slide.type === 'series' ? 'TVSeries' : 'Movie'}
      />
    </div>
  );
}

export default function HeroSlider({ slides }: HeroSliderProps) {
  if (!slides || slides.length === 0) return null;

  return (
    <div className='relative w-full h-[80vh] md:h-[90vh]'>
      <Swiper
        modules={[Autoplay, Pagination, Navigation, EffectFade]}
        effect='fade'
        autoplay={{ delay: 5000, disableOnInteraction: false }}
        pagination={{ clickable: true }}
        navigation={true}
        loop={true}
        className='h-full w-full'
      >
        {slides.map((slide) => (
          <SwiperSlide key={slide._id}>
            <HeroSlideItem slide={slide} />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
