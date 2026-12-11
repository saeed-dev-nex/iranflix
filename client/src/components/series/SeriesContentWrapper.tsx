'use client';

import { useState } from 'react';
import SeasonSection from './SeasonSection';
import MovieTabs from '../movies/MovieTabs';
import { Series, Episode, Cast } from '@/types';
import { getSeriesEpisodes } from '@/lib/api';
import { useUIStore } from '@/store/uiStore';

interface SeriesContentWrapperProps {
  series: Series;
  initialRelatedSeries?: any[];
}

export default function SeriesContentWrapper({
  series,
}: SeriesContentWrapperProps) {
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [seasonCast, setSeasonCast] = useState<Cast[]>([]);

  // We need to sync with SeasonSection logic somehow
  // Or simpler: We don't 'wrap' the SeasonSection logic fully, we just listen to it.
  // But SeasonSection manages its own state and fetching.

  // To solve this cleanly:
  // We can let SeasonSection handle the fetching and then call a prop `onEpisodesLoaded`
  // which passing the loaded episodes up to here.
  // Then we extract cast from those episodes.

  const handleEpisodesLoaded = (episodes: Episode[]) => {
    const extraCast: Cast[] = [];
    const personIds = new Set<string>();

    episodes.forEach((ep) => {
      // @ts-ignore - guest_stars might be populated
      if (ep.guest_stars && ep.guest_stars.length > 0) {
        // @ts-ignore
        ep.guest_stars.forEach((gs) => {
          if (gs.person && !personIds.has(gs.person._id)) {
            personIds.add(gs.person._id);
            extraCast.push({
              _id: gs._id || Math.random().toString(),
              person: gs.person,
              character: gs.character || 'Guest Star',
              order: gs.order || 999,
            });
          }
        });
      }
    });

    setSeasonCast(extraCast);
  };

  return (
    <div className='mt-8 space-y-8'>
      <SeasonSection
        series={series}
        onSeasonExpand={(seasonNum, episodes) => {
          setSelectedSeason(seasonNum);
          if (episodes) handleEpisodesLoaded(episodes);
        }}
      />
      <MovieTabs movie={series} extraCast={seasonCast} />
    </div>
  );
}
