'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Series, Episode } from '@/types';
import { getSeriesEpisodes } from '@/lib/api';
import { FaPlay, FaClock, FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { useUIStore } from '@/store/uiStore';
import EnhancedVideoPlayer from '../player/EnhancedVideoPlayer';
import QualitySelector, { type StreamQuality } from '../player/QualitySelector';
import { useSession } from 'next-auth/react';
import { useSubscription } from '@/hooks/useSubscription';
import toast from 'react-hot-toast';

interface SeasonSectionProps {
  series: Series;
  onSeasonExpand?: (seasonNum: number, episodes?: Episode[]) => void;
}

export default function SeasonSection({
  series,
  onSeasonExpand,
}: SeasonSectionProps) {
  const router = useRouter();
  const { data: session } = useSession();
  // Use the subscription hook to get fresh subscription data from API
  const { userPlan } = useSubscription();
  // Store episodes for each season: { [seasonNumber]: Episode[] }
  const [episodesMap, setEpisodesMap] = useState<Record<number, Episode[]>>({});
  const [expandedSeason, setExpandedSeason] = useState<number | null>(1); // Default expand season 1
  const [loadingSeason, setLoadingSeason] = useState<number | null>(null);
  const [playingEpisode, setPlayingEpisode] = useState<Episode | null>(null);
  const [showQualitySelector, setShowQualitySelector] = useState(false);
  const [selectedQuality, setSelectedQuality] = useState<StreamQuality | null>(
    null
  );
  const [selectedIsDubbed, setSelectedIsDubbed] = useState(false);
  const { showAlert } = useUIStore();

  // Determine available seasons
  const seasons = series.seasons || [];
  const numberOfSeasons = series.number_of_seasons || seasons.length || 1;

  // Create an array of season numbers
  const seasonNumbers =
    seasons.length > 0
      ? seasons.map((s) => s.season_number)
      : Array.from({ length: numberOfSeasons }, (_, i) => i + 1);

  const toggleSeason = async (seasonNum: number) => {
    if (expandedSeason === seasonNum) {
      setExpandedSeason(null); // Collapse
      return;
    }

    setExpandedSeason(seasonNum);

    // If we already have episodes, notify parent immediately
    if (episodesMap[seasonNum]) {
      onSeasonExpand?.(seasonNum, episodesMap[seasonNum]);
    }

    // Fetch episodes if not already loaded
    if (!episodesMap[seasonNum]) {
      setLoadingSeason(seasonNum);
      try {
        const res = await getSeriesEpisodes(series._id, seasonNum);
        if (res.success) {
          setEpisodesMap((prev) => ({ ...prev, [seasonNum]: res.data }));
          // Notify parent after fetch
          onSeasonExpand?.(seasonNum, res.data);
        }
      } catch (error) {
        console.error('Failed to fetch episodes', error);
        showAlert('خطا', 'در دریافت لیست قسمت‌ها خطایی رخ داد.', 'error');
      } finally {
        setLoadingSeason(null);
      }
    }
  };

  // Handle Play Episode - Redirect to login if not authenticated
  const handlePlayEpisode = (episode: Episode) => {
    // Check authentication first
    if (!session) {
      toast.error('برای پخش آنلاین لطفا وارد شوید.');
      router.push('/login');
      return;
    }

    // Check if stream links exist in database
    const streamLinks = episode.stream_links || [];
    if (streamLinks.length === 0) {
      toast.error('لینک پخش برای این قسمت موجود نیست.');
      return;
    }

    // Show quality selector dialog
    setPlayingEpisode(episode);
    setShowQualitySelector(true);
  };

  const handleQualitySelect = (quality: StreamQuality, isDubbed: boolean) => {
    setSelectedQuality(quality);
    setSelectedIsDubbed(isDubbed);
    setShowQualitySelector(false);
  };

  // Initial fetch for default expanded season (usually 1)
  useState(() => {
    if (expandedSeason) {
      toggleSeason(expandedSeason);
    }
  });

  return (
    <div className='px-4 md:px-16 py-8'>
      <h2 className='text-2xl font-bold text-white mb-6 border-r-4 border-[var(--primary)] pr-4'>
        فصل‌ها و قسمت‌ها
      </h2>

      <div className='space-y-4'>
        {seasonNumbers.map((seasonNum) => {
          const seasonDetails = seasons.find(
            (s) => s.season_number === seasonNum
          );
          const isExpanded = expandedSeason === seasonNum;
          const episodes = episodesMap[seasonNum] || [];
          const isLoading = loadingSeason === seasonNum;

          return (
            <div
              key={seasonNum}
              className='bg-[#191919] rounded-xl border border-gray-800 overflow-hidden'
            >
              {/* Accordion Header */}
              <button
                onClick={() => toggleSeason(seasonNum)}
                className='w-full flex items-center justify-between p-6 hover:bg-[#222] transition'
              >
                <div className='flex items-center gap-4'>
                  {seasonDetails?.poster_path && (
                    <img
                      src={
                        seasonDetails.poster_path.startsWith('http')
                          ? seasonDetails.poster_path
                          : `https://image.tmdb.org/t/p/w92${seasonDetails.poster_path}`
                      }
                      alt={`Season ${seasonNum}`}
                      className='w-12 h-16 object-cover rounded'
                    />
                  )}
                  <div className='text-right'>
                    <h3 className='text-lg font-bold text-white'>
                      {seasonDetails?.name || `فصل ${seasonNum}`}
                    </h3>
                    <div className='text-sm text-gray-400 flex items-center gap-3'>
                      {seasonDetails?.episode_count && (
                        <span>{seasonDetails.episode_count} قسمت</span>
                      )}
                      {seasonDetails?.air_date && (
                        <span>
                          {new Date(seasonDetails.air_date).getFullYear()}
                        </span>
                      )}
                      {seasonDetails?.vote_average && (
                        <span className='text-yellow-500 font-bold text-xs border border-yellow-500/30 px-2 py-0.5 rounded bg-yellow-500/10'>
                          ★ {seasonDetails.vote_average.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className='text-gray-400'>
                  {isExpanded ? <FaChevronUp /> : <FaChevronDown />}
                </div>
              </button>

              {/* Accordion Content */}
              {isExpanded && (
                <div className='border-t border-gray-800 p-4 bg-[#141414]'>
                  {isLoading ? (
                    <div className='text-center text-gray-500 py-8'>
                      در حال بارگذاری قسمت‌ها...
                    </div>
                  ) : episodes.length > 0 ? (
                    <div className='space-y-4'>
                      {episodes.map((episode) => (
                        <div
                          key={episode._id}
                          className='group flex flex-col md:flex-row gap-4 bg-[#191919] hover:bg-[#222] p-4 rounded-lg border border-gray-800 transition duration-300'
                        >
                          {/* Episode Image */}
                          <div className='relative w-full md:w-48 h-28 flex-shrink-0 rounded-lg overflow-hidden'>
                            <img
                              src={
                                episode.still_path
                                  ? episode.still_path.startsWith('http')
                                    ? episode.still_path
                                    : `https://image.tmdb.org/t/p/w300${episode.still_path}`
                                  : '/assets/images/placeholder.jpg'
                              }
                              alt={episode.name}
                              className='w-full h-full object-cover transition duration-300 group-hover:scale-105'
                            />
                            <div className='absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-300'>
                              <button
                                onClick={() => handlePlayEpisode(episode)}
                                className='bg-[var(--primary)] text-white p-2 rounded-full shadow-lg transform scale-0 group-hover:scale-100 transition duration-300'
                              >
                                <FaPlay size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Episode Info */}
                          <div className='flex-1 flex flex-col justify-center'>
                            <div className='flex items-center justify-between mb-2'>
                              <h4 className='text-base font-bold text-white'>
                                {episode.episode_number}. {episode.name}
                              </h4>
                              <span className='text-xs text-gray-500 flex items-center gap-1'>
                                <FaClock /> {episode.runtime || '?'} min
                              </span>
                            </div>
                            <p className='text-gray-400 text-xs line-clamp-2 mb-3'>
                              {episode.overview ||
                                'توضیحاتی برای این قسمت ثبت نشده است.'}
                            </p>
                            <div className='flex items-center justify-between mt-auto'>
                              <span className='text-xs text-gray-500'>
                                {episode.air_date
                                  ? new Date(
                                      episode.air_date
                                    ).toLocaleDateString('fa-IR')
                                  : ''}
                              </span>
                              <button
                                onClick={() => handlePlayEpisode(episode)}
                                className='text-[var(--primary)] text-xs font-bold hover:text-white transition'
                              >
                                تماشا کنید
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className='text-center text-gray-500 py-8'>
                      قسمتی برای این فصل یافت نشد.
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quality Selector */}
      {playingEpisode && (
        <QualitySelector
          open={showQualitySelector}
          streamLinks={playingEpisode.stream_links || []}
          userPlan={userPlan}
          onSelect={handleQualitySelect}
          onClose={() => {
            setShowQualitySelector(false);
            setPlayingEpisode(null);
          }}
          title={`${series.name} - ${playingEpisode.episode_number}. ${playingEpisode.name}`}
          subtitles={playingEpisode.subtitles || []}
        />
      )}

      {/* Video Player for Episodes */}
      {playingEpisode && selectedQuality && (
        <EnhancedVideoPlayer
          streamLinks={playingEpisode.stream_links || []}
          poster={playingEpisode.still_path || series.poster_path || ''}
          title={`${series.name} - ${playingEpisode.episode_number}. ${playingEpisode.name}`}
          onClose={() => {
            setPlayingEpisode(null);
            setSelectedQuality(null);
            setSelectedIsDubbed(false);
          }}
          userPlan={userPlan}
          selectedQuality={selectedQuality}
          selectedIsDubbed={selectedIsDubbed}
          subtitles={playingEpisode.subtitles || []}
          contentId={playingEpisode._id}
          contentType='Episode'
        />
      )}
    </div>
  );
}
