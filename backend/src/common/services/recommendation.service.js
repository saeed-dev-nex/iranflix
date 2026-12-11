import User from '../../modules/auth/user.model.js';
import Movie from '../../modules/movies/models/movie.model.js';
import Genre from '../../modules/genres/genre.model.js';
import Person from '../../modules/movies/models/person.model.js';
import TVSeries from '../../modules/movies/models/tvSeries.model.js';
import logger from '../utils/logger.js';

class RecommendationService {
  constructor() {
    this.cache = new Map();
    this.CACHE_TTL = 30 * 60 * 1000; // 30 minutes
  }

  /**
   * Get recommended movies/series for a user based on preferences
   * Hybrid Approach: MongoDB Content-Filtering + AI Re-ranking
   * @param {string} userId
   * @param {number} limit
   * @param {string} type 'movie', 'series', or 'all'
   */
  async getRecommendationsForUser(userId, limit = 12, type = 'all') {
    const cacheKey = `${userId}:${type}:${limit}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.data;
    }

    try {
      // 1. Fetch User Data (Preferences + Favorites)
      const user = await User.findById(userId).populate({
        path: 'favorites.contentId',
        select: 'genres cast', // Need genres from favorites to enrich profile
      });

      if (!user) return this.getPopularContent(limit, type);

      const profile = await this._buildUserProfile(user, type);

      // If profile is empty (new user, no interaction), return popular
      if (profile.genreIds.length === 0 && profile.actorIds.length === 0) {
        return this.getPopularContent(limit, type);
      }

      // 2. Candidate Generation (MongoDB Aggregation)
      // Fetch more than limit (e.g. 50) to allow AI to filter/sort
      const candidateLimit = 50;
      const promises = [];

      if (type === 'movie' || type === 'all') {
        promises.push(
          this._executePipeline(Movie, profile, candidateLimit, 'movie')
        );
      }

      if (type === 'series' || type === 'all') {
        promises.push(
          this._executePipeline(TVSeries, profile, candidateLimit, 'series')
        );
      }

      const rawResults = (await Promise.all(promises)).flat();

      // 3. AI Re-ranking (if candidates exist)
      let finalRecommendations = rawResults;

      if (rawResults.length > 0) {
        try {
          // Lazy load AI service to avoid circular dependency issues if any
          const aiService = (await import('./ai.service.js')).default;

          // Generate Persona
          const persona = await aiService.generateUserPersona(
            { genres: profile.genreNames, likedActors: profile.actorNames },
            user.favorites.map((f) => f.contentId).filter(Boolean) // Use favorites as watch history proxy
          );

          if (persona) {
            // Re-rank Top 20 Candidates
            const topCandidates = rawResults.slice(0, 20);
            const rankedIds = await aiService.rankContent(
              persona,
              topCandidates
            );

            // Sort rawResults based on rankedIds order
            const rankMap = new Map(
              rankedIds.map((id, index) => [id.toString(), index])
            );

            finalRecommendations = topCandidates.sort((a, b) => {
              const rankA = rankMap.has(a._id.toString())
                ? rankMap.get(a._id.toString())
                : 999;
              const rankB = rankMap.has(b._id.toString())
                ? rankMap.get(b._id.toString())
                : 999;
              return rankA - rankB;
            });

            // Append the rest of candidates (21-50) sorted by original score
            if (rawResults.length > 20) {
              finalRecommendations = [
                ...finalRecommendations,
                ...rawResults.slice(20),
              ];
            }
          }
        } catch (aiError) {
          logger.warn(
            'AI Ranking failed, falling back to db score:',
            aiError.message
          );
          // Fallback: finalRecommendations is already sorted by DB score
        }
      }

      // 4. Final Slicing & Backfill
      let finalData = finalRecommendations.slice(0, limit);

      if (finalData.length < limit) {
        const popular = await this.getPopularContent(
          limit - finalData.length,
          type
        );
        const exists = new Set(finalData.map((r) => r._id.toString()));
        const uniquePopular = popular.filter(
          (p) => !exists.has(p._id.toString())
        );
        finalData = [...finalData, ...uniquePopular];
      }

      // 5. Cache Result
      this.cache.set(cacheKey, { timestamp: Date.now(), data: finalData });
      return finalData;
    } catch (err) {
      logger.error('Recommendation Error:', err);
      // Fail safely to popular content
      return this.getPopularContent(limit, type);
    }
  }

  /**
   * Helper: Extract Signals from User
   */
  async _buildUserProfile(user, type) {
    const genreIdsSet = new Set();
    const actorIdsSet = new Set();
    const genreNamesSet = new Set(user.preferences?.genres || []);

    // 1. Explicit Preferences (Names)
    if (type === 'movie' || type === 'all') {
      user.preferences?.filmGenres?.forEach((g) => genreNamesSet.add(g));
    }
    if (type === 'series' || type === 'all') {
      user.preferences?.seriesGenres?.forEach((g) => genreNamesSet.add(g));
    }
    const actorNames = user.preferences?.likedActors || [];

    // 2. Implicit Signals (Favorites) - Harvest IDs directly
    if (user.favorites && user.favorites.length > 0) {
      user.favorites.forEach((fav) => {
        const content = fav.contentId;
        if (!content) return;

        // Collect Genres
        if (content.genres && Array.isArray(content.genres)) {
          content.genres.forEach((gId) => genreIdsSet.add(gId.toString()));
        }

        // Collect Cast (Actors)
        if (content.cast && Array.isArray(content.cast)) {
          // Slice top 3 actors from each favorite to avoid noise
          content.cast.slice(0, 3).forEach((c) => {
            if (c.person) actorIdsSet.add(c.person.toString());
          });
        }
      });
    }

    // 3. Resolve Explicit Names to IDs and add to Sets
    if (genreNamesSet.size > 0) {
      const genreDocs = await Genre.find({
        name: { $in: Array.from(genreNamesSet) },
      }).select('_id');
      genreDocs.forEach((g) => genreIdsSet.add(g._id.toString()));
    }

    if (actorNames.length > 0) {
      const actorDocs = await Person.find({ name: { $in: actorNames } }).select(
        '_id'
      );
      actorDocs.forEach((a) => actorIdsSet.add(a._id.toString()));
    }

    return {
      genreIds: Array.from(genreIdsSet),
      actorIds: Array.from(actorIdsSet),
      genreNames: Array.from(genreNamesSet),
      actorNames: actorNames,
    };
  }

  async _executePipeline(Model, profile, limit, typeLiteral) {
    const { genreIds, actorIds } = profile;
    const now = new Date();
    const currentYear = now.getFullYear();

    const pipeline = [
      {
        $match: {
          is_active: true,
          ...(typeLiteral === 'series'
            ? { publication_status: 'published' }
            : {}),
          $or: [
            { genres: { $in: genreIds } },
            { 'cast.person': { $in: actorIds } },
          ],
        },
      },
      // Calculate Signals
      {
        $addFields: {
          // 1. Genre Overlap Count
          genreMatchCount: {
            $size: { $setIntersection: ['$genres', genreIds] },
          },
          // 2. Actor Overlap Count
          actorMatchCount: {
            $size: {
              $setIntersection: [
                {
                  $map: {
                    input: { $ifNull: ['$cast', []] },
                    as: 'c',
                    in: '$$c.person',
                  },
                },
                actorIds,
              ],
            },
          },
          // 3. Recency Boost (Binary: Is it from this year or last year?)
          isRecent: {
            $cond: {
              if: {
                $gte: [
                  {
                    $year: {
                      $ifNull: [
                        '$release_date',
                        '$first_air_date',
                        new Date(0),
                      ],
                    },
                  },
                  currentYear - 1,
                ],
              },
              then: 1,
              else: 0,
            },
          },
        },
      },
      // Compute weighted Score
      {
        $addFields: {
          score: {
            $add: [
              { $multiply: ['$genreMatchCount', 3] }, // 3 points per genre
              { $multiply: ['$actorMatchCount', 6] }, // 6 points per actor (high intent)
              { $multiply: ['$vote_average', 0.8] }, // 0-8 points (Rating matters)
              { $multiply: ['$isRecent', 2] }, // +2 points if new
              // Optional: Log popularity to give a small nudge to popular items (0-3 points usually)
              { $multiply: [{ $ln: { $add: ['$popularity', 1] } }, 0.5] },
            ],
          },
        },
      },
      { $sort: { score: -1 } },
      { $limit: limit },
      // Projection
      {
        $project: {
          title: { $ifNull: ['$title', '$name'] },
          poster_path: 1,
          backdrop_path: 1,
          slug: 1,
          vote_average: 1,
          release_date: { $ifNull: ['$release_date', '$first_air_date'] },
          overview: 1, // Needed for AI
          genres: 1, // Needed for AI
          score: 1,
          type: { $literal: typeLiteral },
        },
      },
    ];

    return Model.aggregate(pipeline);
  }

  async getPopularContent(limit, type = 'all') {
    const promises = [];
    const _limit = limit; // Fetch enough to sort and slice

    if (type === 'movie' || type === 'all') {
      promises.push(
        Movie.find({ is_active: true })
          .sort({ popularity: -1, createdAt: -1 })
          .limit(_limit)
          .select(
            'title poster_path backdrop_path slug vote_average release_date popularity'
          )
          .lean()
          .then((docs) => docs.map((d) => ({ ...d, type: 'movie' })))
      );
    }
    if (type === 'series' || type === 'all') {
      promises.push(
        TVSeries.find({ is_active: true, publication_status: 'published' })
          .sort({ popularity: -1, createdAt: -1 })
          .limit(_limit)
          .select(
            'name poster_path backdrop_path slug vote_average first_air_date popularity'
          )
          .lean()
          .then((docs) =>
            docs.map((d) => ({
              ...d,
              type: 'series',
              title: d.name,
              release_date: d.first_air_date,
            }))
          )
      );
    }

    const results = await Promise.all(promises);
    const combined = results
      .flat()
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return combined.slice(0, limit);
  }

  /**
   * Get recently viewed series for "Continue Watching" row
   * Explicitly excludes movies
   * @param {Object} user
   * @param {number} limit
   */
  async getLastViewedSeries(user, limit = 12) {
    if (!user.watchHistory || user.watchHistory.length === 0) return [];

    const seriesMap = new Map();

    for (const item of user.watchHistory) {
      if (!item.contentId) continue;

      let seriesData = null;

      // Handle direct series entry or episode entry
      if (item.contentType === 'TVSeries') {
        seriesData = item.contentId;
      } else if (item.contentType === 'Episode' && item.contentId.series_ref) {
        seriesData = item.contentId.series_ref;
      }

      if (seriesData) {
        const seriesId = seriesData._id.toString();
        // Since watchHistory is sorted by lastWatchedAt desc,
        // the first time we see a series, it's the most recent interaction.
        if (!seriesMap.has(seriesId)) {
          // Avoid potential circular refs or large objects by toObject() and picking fields
          const seriesObj = seriesData.toObject
            ? seriesData.toObject()
            : seriesData;

          seriesMap.set(seriesId, {
            ...seriesObj,
            type: 'series',
            title: seriesObj.name,
            lastWatchedAt: item.lastWatchedAt,
            progress: item.progress,
            duration: item.duration,
          });
        }
      }

      if (seriesMap.size >= limit) break;
    }

    return Array.from(seriesMap.values()).sort(
      (a, b) => new Date(b.lastWatchedAt) - new Date(a.lastWatchedAt)
    );
  }
}

export default new RecommendationService();
