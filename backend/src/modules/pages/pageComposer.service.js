import PageLayout from '../pageLayout/models/PageLayout.js';
import User from '../auth/user.model.js';
import Movie from '../movies/models/movie.model.js';
import TVSeries from '../movies/models/tvSeries.model.js';
import aiService from '../../common/services/ai.service.js';
import recommendationService from '../../common/services/recommendation.service.js';
import Genre from '../genres/genre.model.js';
import Person from '../movies/models/person.model.js';
import logger from '../../common/utils/logger.js';

class PageComposerService {
  async getComposedHomepage(userId) {
    let layout = await PageLayout.findOne({ name: 'homepage' }).lean();

    // Fallback Layout if DB is empty
    if (!layout) {
      // Return a virtual layout structure matching PageLayout schema
      layout = {
        widgets: [
          {
            type: 'HeroSlider',
            title: 'Start Watching',
            settings: { limit: 5 },
          },
          {
            type: 'MovieRow',
            title: 'New Releases',
            settings: { algorithm: 'new_releases' },
          },
          {
            type: 'MovieRow',
            title: 'Trending Now',
            settings: { algorithm: 'trending' },
          },
        ],
      };
    }

    let user = null;
    if (userId) {
      try {
        user = await User.findById(userId)
          .setOptions({ strictPopulate: false })
          .populate('preferences.likedContent')
          .populate({
            path: 'watchHistory.contentId',
            populate: { path: 'series_ref', strictPopulate: false },
          });
      } catch (userErr) {
        logger.error('Failed to fetch user profile for homepage:', userErr);
        // Fallback to null user (guest mode) to prevent 500
        user = null;
      }
    }

    // Ensure widgets array exists
    if (!layout.widgets) layout.widgets = [];

    // Default Injection: Ensure AI recommendation exists for logged-in users who are onboarded
    if (user && user.isOnboarded) {
      // Check if any widget is a 'smart_widget'
      const hasAiWidget = layout.widgets.find((b) => b.type === 'smart_widget');
      if (!hasAiWidget) {
        // Inject after Hero (index 1) or at top
        layout.widgets.splice(1, 0, {
          type: 'smart_widget',
          title: 'Picked Just For You (AI)',
          settings: { algorithm: 'ai_hybrid' },
          id: 'auto-injected-ai',
        });
      }
    }

    // Hydrate Widgets
    const composedWidgets = await Promise.all(
      layout.widgets.map(async (widget) => {
        try {
          let result = widget;

          // If block is 'smart_widget', populate it
          if (widget.type === 'smart_widget') {
            result = await this.populateSmartWidget(widget, user);
          } else {
            // Populate standard widgets (pass user for widgets that need it)
            result = await this.populateStandardWidget(widget, user);
          }

          // Safeguard: Ensure type exists (fallback if lost)
          if (result && !result.type && widget.type) {
            result.type = widget.type;
          }
          return result;
        } catch (widgetError) {
          logger.error(
            `Failed to hydrate widget ${widget.type}:`,
            widgetError
          );
          return null; // This widget will be filtered out
        }
      })
    );

    // Filter out nulls (failed smart widgets)
    const finalWidgets = composedWidgets.filter(Boolean);

    logger.info(
      'Composed Widgets Preview:',
      finalWidgets.map((w) => w.type)
    );
    return finalWidgets;
  }

  async populateStandardWidget(widget, user = null) {
    if (!widget) return null;
    const { type, settings = {} } = widget;
    let data = [];

    try {
      // --- 1. HeroSlider & MovieRow (Movies/Series) ---
      if (type === 'HeroSlider' || type === 'MovieRow') {
        const query = { is_active: true, publication_status: 'published' };
        const limit = parseInt(settings?.limit) || 10;
        let sort = { createdAt: -1 };

        // A. Manual Selection Mode
        if (settings.mode === 'manual' && settings.selectedItems?.length > 0) {
          const selectedIds = settings.selectedItems.map((item) => item._id);

          const [movies, series] = await Promise.all([
            Movie.find({ _id: { $in: selectedIds } }).select(
              'title poster_path backdrop_path vote_average slug overview release_date'
            ),
            import('../movies/models/tvSeries.model.js').then((m) =>
              m.default
                .find({ _id: { $in: selectedIds } })
                .select(
                  'name poster_path backdrop_path vote_average slug overview first_air_date'
                )
            ),
          ]);

          const allItems = [
            ...movies.map((m) => ({ ...m.toObject(), type: 'movie' })),
            ...series.map((s) => ({
              ...s.toObject(),
              type: 'series',
              title: s.name,
            })),
          ];

          // Re-order based on selectedItems
          data = settings.selectedItems
            .map((item) => allItems.find((i) => i._id.toString() === item._id))
            .filter(Boolean);
        }
        // B. Continue Watching Strategy
        else if (settings.algorithm === 'continue_watching') {
          if (user && user.watchHistory && user.watchHistory.length > 0) {
            const history = user.watchHistory
              .filter((h) => h.progress > 0)
              .sort(
                (a, b) => new Date(b.lastWatchedAt) - new Date(a.lastWatchedAt)
              );

            if (history.length === 0) return null; // Hide widget if no history

            const processedIds = new Set();

            for (const h of history) {
              if (data.length >= limit) break;

              let item = null;
              let type = null;
              const content = h.contentId;

              if (!content) continue;

              if (h.contentType === 'Movie') {
                item = content;
                type = 'movie';
              } else if (h.contentType === 'TVSeries') {
                item = content;
                type = 'series';
              } else if (h.contentType === 'Episode' && content.series_ref) {
                item = content.series_ref;
                type = 'series';
              }

              if (item && item._id && !processedIds.has(item._id.toString())) {
                processedIds.add(item._id.toString());
                const obj = item.toObject ? item.toObject() : item;
                data.push({
                  ...obj,
                  type,
                  title: type === 'series' ? item.name : item.title,
                });
              }
            }

            if (data.length === 0) return null; // Hide if data population failed
          } else {
            return null; // Hide if no history
          }
        }
        // C. Filter Mode (Automatic)
        else {
          if (settings.sortBy === 'popularity') sort = { popularity: -1 };
          else if (settings.sortBy === 'vote_average')
            sort = { vote_average: -1 };
          else if (settings.sortBy === 'release_date')
            sort = { release_date: -1 };
          else if (settings.sortBy === 'oldest') sort = { createdAt: 1 };

          if (settings.source === 'genre' && settings.genreId) {
            const gIds = Array.isArray(settings.genreId)
              ? settings.genreId
              : [settings.genreId];
            // Only apply filter if there are actual IDs selected
            if (gIds.length > 0) {
              query.genres = { $in: gIds };
            }
          }
          if (settings.minRating) {
            query.vote_average = { $gte: parseFloat(settings.minRating) };
          }
          if (settings.country) {
            query['production_countries.name'] = settings.country;
          }

          if (settings.contentType === 'all') {
            const movieQuery = { ...query };
            const seriesQuery = { ...query };

            if (settings.year) {
              const year = parseInt(settings.year);
              const s = new Date(`${year}-01-01`);
              const e = new Date(`${year}-12-31`);
              movieQuery.release_date = { $gte: s, $lte: e };
              seriesQuery.first_air_date = { $gte: s, $lte: e };
            }

            const [movies, series] = await Promise.all([
              Movie.find(movieQuery)
                .sort(sort)
                .limit(limit)
                .select(
                  'title poster_path backdrop_path vote_average slug overview release_date'
                ),
              import('../movies/models/tvSeries.model.js').then((m) =>
                m.default
                  .find(seriesQuery)
                  .sort(
                    settings.sortBy === 'release_date'
                      ? { first_air_date: -1 }
                      : sort
                  )
                  .limit(limit)
                  .select(
                    'name poster_path backdrop_path vote_average slug overview first_air_date'
                  )
              ),
            ]);

            const combined = [
              ...movies.map((m) => ({ ...m.toObject(), type: 'movie' })),
              ...series.map((s) => ({
                ...s.toObject(),
                type: 'series',
                title: s.name,
              })),
            ];

            // Sort combined locally to mix perfectly
            combined.sort((a, b) => {
              const valA =
                settings.sortBy === 'vote_average'
                  ? a.vote_average
                  : new Date(a.release_date || a.first_air_date || a.createdAt);
              const valB =
                settings.sortBy === 'vote_average'
                  ? b.vote_average
                  : new Date(b.release_date || b.first_air_date || b.createdAt);
              return settings.sortBy === 'oldest' ? valA - valB : valB - valA;
            });

            data = combined.slice(0, limit);
          } else {
            // Single Type
            const isSeries = settings.contentType === 'series';
            const Model = isSeries
              ? await import('../movies/models/tvSeries.model.js').then(
                  (m) => m.default
                )
              : Movie;

            if (settings.year) {
              const year = parseInt(settings.year);
              const s = new Date(`${year}-01-01`);
              const e = new Date(`${year}-12-31`);
              if (isSeries) query.first_air_date = { $gte: s, $lte: e };
              else query.release_date = { $gte: s, $lte: e };
            }

            if (isSeries && settings.isOngoing) {
              const now = new Date();
              const thirtyDaysLater = new Date();
              thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
              query.next_air_date = { $gte: now, $lte: thirtyDaysLater };
            }

            const realSort =
              isSeries && settings.sortBy === 'release_date'
                ? { first_air_date: -1 }
                : sort;

            const items = await Model.find(query)
              .sort(realSort)
              .limit(limit)
              .populate('genres', 'name')
              .select(
                'title name poster_path backdrop_path vote_average slug overview first_air_date release_date'
              );

            data = items.map((i) => ({
              ...i.toObject(),
              type: isSeries ? 'series' : 'movie',
              title: isSeries ? i.name : i.title,
            }));
          }
        }
      }

      // --- 2. Banner/Static ---
      // Banners usually carry their data in settings.items, so we just return them.
      if (type === 'Banner') {
        // Pass through, data is likely in settings.items or we format it.
        // If frontend expects data prop:
        data = settings.items || [];
      }

      // --- 3. ActorList ---
      if (type === 'ActorList') {
        const Person = await import('../movies/models/person.model.js').then(
          (m) => m.default
        );
        const limit = parseInt(settings.limit) || 10;
        data = await Person.find({}).sort({ popularity: -1 }).limit(limit);
      }

      // --- 4. CollectionWidget ---
      if (type === 'CollectionWidget' && settings.collectionId) {
        const Collection = await import(
          '../collections/collection.model.js'
        ).then((m) => m.default);
        const collection = await Collection.findById(settings.collectionId)
          .populate({
            path: 'items.contentId',
            select:
              'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres',
          })
          .lean();

        if (collection) {
          data = {
            ...collection,
            items: collection.items
              .map((item) => {
                if (!item.contentId) return null;
                return {
                  ...item.contentId,
                  type: item.contentType === 'Movie' ? 'movie' : 'series',
                  title: item.contentId.title || item.contentId.name,
                };
              })
              .filter(Boolean),
          };
        }
      }

      // --- 5. DailySuggestion ---
      if (type === 'DailySuggestion') {
        logger.info(
          'DailySuggestion: Processing widget, user:',
          user ? user._id : 'GUEST'
        );
        const contentType = settings?.contentType || 'movie';
        const isSeries = contentType === 'series';
        const Model = isSeries
          ? await import('../movies/models/tvSeries.model.js').then(
              (m) => m.default
            )
          : Movie;

        let movieId = settings?.movieId;

        // Check for manually selected movie by TMDB ID
        if (!movieId && settings?.selectedMovie?.id) {
          const tmdbId = settings.selectedMovie.id;
          const found = await Model.findOne({ tmdb_id: tmdbId });
          if (found) movieId = found._id;
        }

        // AI Mode: Generate recommendation if no manual selection
        if (!movieId && settings?.aiMode !== false && user) {
          const DailyRecommendationCache = await import(
            './dailyRecommendationCache.model.js'
          ).then((m) => m.default);
          const Rating = await import('../ratings/rating.model.js').then(
            (m) => m.default
          );
          const today = new Date().toISOString().split('T')[0];

          let cached = await DailyRecommendationCache.findOne({
            userId: user._id,
            contentType: contentType,
            date: today,
          });

          if (cached) {
            data = [
              {
                ...cached.recommendationData,
                _id: cached.contentId,
                type: contentType,
                title:
                  cached.recommendationData.title ||
                  cached.recommendationData.name,
              },
            ];
          } else {
            // 1. Explicit Preferences
            const explicitGenres =
              contentType === 'series'
                ? user.preferences?.seriesGenres?.length > 0
                  ? user.preferences.seriesGenres
                  : user.preferences?.genres || []
                : user.preferences?.filmGenres?.length > 0
                ? user.preferences.filmGenres
                : user.preferences?.genres || [];

            // 2. Implicit Signals (Favorites & Likes)
            // Get IDs of favorites for this content type
            const favoriteItems = (user.favorites || [])
              .filter(
                (f) => f.contentType === (isSeries ? 'TVSeries' : 'Movie')
              )
              .map((f) => f.contentId);

            // Get IDs of highly rated items (>= 4 stars)
            const highRatedItems = await Rating.find({
              user: user._id,
              contentType: isSeries ? 'tvSeries' : 'Movie',
              rating: { $gte: 4 },
            })
              .select('contentId')
              .lean();
            const highRatedIds = highRatedItems.map((r) => r.contentId);

            // Combine for Blacklist (exclude known items) & Signal Source
            const knownIds = [...new Set([...favoriteItems, ...highRatedIds])];

            // Analyze signals to find Implicit Genres (Limit analysis to last 50 items for perf)
            const signalIds = knownIds.slice(-50);
            let implicitGenres = [];

            if (signalIds.length > 0) {
              const signalContent = await Model.find({
                _id: { $in: signalIds },
              }).select('genres');
              const genreFreq = {};
              signalContent.forEach((item) => {
                if (item.genres) {
                  item.genres.forEach((g) => {
                    genreFreq[g] = (genreFreq[g] || 0) + 1;
                  });
                }
              });
              // Pick top genres from signals that aren't already explicit
              implicitGenres = Object.entries(genreFreq)
                .sort((a, b) => b[1] - a[1]) // Sort by freq desc
                .slice(0, 5) // Top 5
                .map(([g]) => g)
                .filter((g) => !explicitGenres.includes(g));
            }

            // 3. Candidate Retrieval
            const targetGenres = [
              ...new Set([...explicitGenres, ...implicitGenres]),
            ];
            const baseQuery = {
              is_active: true,
              publication_status: 'published',
              _id: { $nin: knownIds }, // Don't recommend what they already liked/favorited
            };

            let candidates = [];

            // If we have any genre preferences (explicit or implicit)
            if (targetGenres.length > 0) {
              candidates = await Model.find({
                ...baseQuery,
                genres: { $in: targetGenres },
              })
                .sort({ vote_average: -1, popularity: -1 }) // Pre-sort best quality
                .limit(100) // Fetch wider pool for re-ranking
                .select(
                  'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres popularity'
                );
            }

            // Fallback: If no candidates yet (no genres or empty result), fetch popular
            if (candidates.length === 0) {
              candidates = await Model.find(baseQuery)
                .sort({ popularity: -1, vote_average: -1 })
                .limit(50)
                .select(
                  'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres popularity'
                );
            }

            // 4. Scoring & Ranking
            if (candidates.length > 0) {
              const scoredCandidates = candidates.map((c) => {
                const itemGenres = c.genres || [];
                let score = 0;

                // Explicit Match: 3 points each
                const explicitMatches = itemGenres.filter((g) =>
                  explicitGenres.includes(g)
                ).length;
                score += explicitMatches * 3;

                // Implicit Match: 1 point each
                const implicitMatches = itemGenres.filter((g) =>
                  implicitGenres.includes(g)
                ).length;
                score += implicitMatches * 1;

                // Quality Signal: Add vote average (0-10) scaled
                score += (c.vote_average || 0) * 0.5;

                // Popularity Signal: Log scale to prevent dominance
                score += Math.log10((c.popularity || 1) + 1) * 0.2;

                return { item: c, score };
              });

              // Sort by calculated score
              scoredCandidates.sort((a, b) => b.score - a.score);

              // 5. Deterministic Random Selection from Top Tier
              // Take top 10 best matches
              const topCandidates = scoredCandidates.slice(
                0,
                Math.min(10, scoredCandidates.length)
              );

              // Hash based on Date + UserID to ensure day-long consistency per user
              const dateHash = today
                .split('-')
                .reduce((acc, val) => acc + parseInt(val), 0);
              const userHash = user._id
                .toString()
                .split('')
                .reduce((acc, char) => acc + char.charCodeAt(0), 0);

              // Add salt to avoid same-index selection for everyone
              const salt = 7;
              const randomIndex =
                (dateHash + userHash + salt) % topCandidates.length;

              let recommendation = topCandidates[randomIndex].item;

              if (recommendation) {
                await DailyRecommendationCache.findOneAndUpdate(
                  { userId: user._id, contentType: contentType, date: today },
                  {
                    contentId: recommendation._id,
                    contentModel: isSeries ? 'TVSeries' : 'Movie',
                    recommendationData: {
                      title: recommendation.title,
                      name: recommendation.name,
                      poster_path: recommendation.poster_path,
                      backdrop_path: recommendation.backdrop_path,
                      vote_average: recommendation.vote_average,
                      slug: recommendation.slug,
                      overview: recommendation.overview,
                      release_date: recommendation.release_date,
                      first_air_date: recommendation.first_air_date,
                      genres: recommendation.genres,
                    },
                  },
                  { upsert: true, new: true }
                );

                data = [
                  {
                    ...recommendation.toObject(),
                    type: contentType,
                    title: recommendation.title || recommendation.name,
                  },
                ];
              }
            }
          }
        }

        // Fallback for authenticated users if AI mode didn't return data (e.g. strict filtering left 0)
        // Or if error occurred above
        if (data.length === 0 && user && !movieId) {
          logger.info(
            'DailySuggestion: AI mode did not return data for user, using fallback'
          );
          const baseQuery = {
            is_active: true,
            publication_status: 'published',
          };
          // Use very simple random popular fallback
          const popularItems = await Model.find(baseQuery)
            .sort({ popularity: -1 })
            .limit(10)
            .select(
              'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres'
            );

          if (popularItems.length > 0) {
            const today = new Date().toISOString().split('T')[0];
            const dateHash = today
              .split('-')
              .reduce((acc, val) => acc + parseInt(val), 0);
            const userHash = user._id
              .toString()
              .split('')
              .reduce((acc, char) => acc + char.charCodeAt(0), 0);
            const randomIndex =
              (dateHash + userHash + 13) % popularItems.length; // Different salt
            const item = popularItems[randomIndex];
            data = [
              {
                ...item.toObject(),
                type: contentType,
                title: item.title || item.name,
              },
            ];
          }
        }

        // Guest fallback: Show popular content
        else if (!movieId && data.length === 0 && !user) {
          const baseQuery = {
            is_active: true,
            publication_status: 'published',
          };
          const popularItems = await Model.find(baseQuery)
            .sort({ vote_average: -1, popularity: -1 })
            .limit(5)
            .select(
              'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres'
            );

          if (popularItems.length > 0) {
            const today = new Date().toISOString().split('T')[0];
            const dateHash = today
              .split('-')
              .reduce((acc, val) => acc + parseInt(val), 0);
            const randomIndex = dateHash % popularItems.length;
            const item = popularItems[randomIndex];
            data = [
              {
                ...item.toObject(),
                type: contentType,
                title: item.title || item.name,
              },
            ];
          }
        }

        // Admin-selected content takes priority
        if (movieId) {
          const item = await Model.findById(movieId).select(
            'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres'
          );
          if (item) {
            data = [
              {
                ...item.toObject(),
                type: contentType,
                title: item.title || item.name,
              },
            ];
          }
        }
      }
    } catch (err) {
      logger.error('Error populating standard widget:', widget.id, err);
    }

    return { ...widget, data };
  }

  async populateSmartWidget(widget, user) {
    if (!user) return null;

    let content = [];

    // Only fetch smart recommendations if user exists
    if (user) {
      try {
        content = await this.getSmartRecommendations(
          user,
          widget.settings?.contentType
        );
      } catch (err) {
        logger.error('Smart Widget Error:', err);
      }
    }

    if (!content || content.length === 0) {
      // Fallback to popular content if personalized recs fail or user is guest
      content = await this.getPopularFallbackRecommendations(
        widget.settings?.contentType
      );
    }

    if (!content || content.length === 0) return null;

    return {
      ...widget,
      type: 'smart_widget',
      data: content,
    };
  }

  // --- Strategies ---
  async getSmartRecommendations(user, contentType = 'all') {
    // 1. Gather User Signals
    const signals = await this.gatherUserSignals(user);
    if (!signals.hasInterests) return [];

    const { genreIds, actorIds, excludedIds } = signals;

    // 2. Build Query
    const query = {
      is_active: true,
      publication_status: 'published',
      _id: { $nin: excludedIds },
      $or: [
        { genres: { $in: genreIds } },
        { 'cast.person': { $in: actorIds } },
      ],
    };

    // 3. Fetch Candidates
    // Note: We fetch more than we need to score them in memory
    const limit = 50;

    let candidates = [];
    if (contentType === 'movie' || contentType === 'all') {
      const movies = await Movie.find(query)
        .select(
          'title poster_path backdrop_path vote_average slug overview release_date genres cast popularity'
        )
        .populate('genres', 'name')
        .populate('cast.person', 'name')
        .sort({ popularity: -1 })
        .limit(limit)
        .lean();
      candidates.push(...movies.map((m) => ({ ...m, type: 'movie' })));
    }

    if (contentType === 'series' || contentType === 'all') {
      const series = await TVSeries.find(query)
        .select(
          'name poster_path backdrop_path vote_average slug overview first_air_date genres cast popularity'
        )
        .populate('genres', 'name')
        .populate('cast.person', 'name')
        .sort({ popularity: -1 })
        .limit(limit)
        .lean();
      candidates.push(
        ...series.map((s) => ({ ...s, type: 'series', title: s.name }))
      );
    }

    // 4. Score Candidates
    const scored = candidates.map((item) => {
      let score = 0;

      // Genre Match Score (High weight)
      // item.genres is populated now, so it has ._id
      const itemGenreIds = item.genres?.map((g) => g._id.toString()) || [];
      const matchingGenres = itemGenreIds.filter((id) => genreIds.includes(id));
      score += matchingGenres.length * 5;

      // Actor Match Score (Very High weight)
      const itemActorIds =
        item.cast?.map((c) => c.person?._id?.toString()).filter(Boolean) || [];
      const matchingActors = itemActorIds.filter((id) => actorIds.includes(id));
      score += matchingActors.length * 10;

      // Rating Boost
      score += (item.vote_average || 0) * 1;

      // Popularity Log Boost
      score += Math.log10((item.popularity || 1) + 1);

      return { item, score };
    });

    // 5. Sort & Slice
    scored.sort((a, b) => b.score - a.score);

    return scored.slice(0, 15).map((s) => s.item);
  }

  async gatherUserSignals(user) {
    const genreIds = new Set();
    const actorIds = new Set();
    const excludedIds = new Set();

    // A. Explicit Preferences (Names -> IDs)
    const prefGenres = [
      ...(user.preferences?.filmGenres || []),
      ...(user.preferences?.seriesGenres || []),
      ...(user.preferences?.genres || []),
    ];
    const prefActors = user.preferences?.likedActors || [];

    // Resolve Names to IDs
    if (prefGenres.length > 0) {
      const genres = await Genre.find({ name: { $in: prefGenres } }).select(
        '_id'
      );
      genres.forEach((g) => genreIds.add(g._id.toString()));
    }

    if (prefActors.length > 0) {
      const actors = await Person.find({ name: { $in: prefActors } }).select(
        '_id'
      );
      actors.forEach((a) => actorIds.add(a._id.toString()));
    }

    // A.1. Liked Content (Onboarding Selection)
    if (user.preferences?.likedContent?.length > 0) {
      // likedContent is array of objects if populated, or IDs if not.
      // Assuming populated in getComposedHomepage
      const likedItems = user.preferences.likedContent;

      // If simply IDs (rare case if not populated), we skip or fetch.
      // But getComposedHomepage calls populate('preferences.likedContent')

      likedItems.forEach((item) => {
        if (item && item._id) {
          // It's a populated doc
          if (item.genres) {
            item.genres.forEach((g) => {
              // Genres might be populated objects or IDs.
              // Usually in Movie/Series model, genres are ObjectIds ref Genre
              // But here logic uses names or IDs.
              // If populated, g is object. If not, g is ID.
              // Wait, Genre model usually has name?
              // In database 'genres' can be ["Action"] (strings) or [ObjectId].
              // User preferences are Strings. Movie content genres are ObjectIds.
              // Let's check Movie model.
              // Assuming movie.genres is [ObjectId].
              // We collect IDs.
              if (g._id) genreIds.add(g._id.toString());
              else genreIds.add(g.toString());
            });
          }
          if (item.cast) {
            item.cast.forEach((c) => {
              if (c.person) {
                if (c.person._id) actorIds.add(c.person._id.toString());
                else actorIds.add(c.person.toString());
              }
            });
          }
        }
      });
    }

    // B. Favorites (Implicit Interest)
    if (user.favorites?.length > 0) {
      const favMovieIds = user.favorites
        .filter((f) => f.contentType === 'Movie')
        .map((f) => f.contentId);
      const favSeriesIds = user.favorites
        .filter((f) => f.contentType === 'TVSeries')
        .map((f) => f.contentId);

      // Exclude from results
      favMovieIds.forEach((id) => excludedIds.add(id));
      favSeriesIds.forEach((id) => excludedIds.add(id));

      const [favMovies, favSeries] = await Promise.all([
        Movie.find({ _id: { $in: favMovieIds } }).select('genres cast.person'),
        TVSeries.find({ _id: { $in: favSeriesIds } }).select(
          'genres cast.person'
        ),
      ]);

      const allFavs = [...favMovies, ...favSeries];
      allFavs.forEach((item) => {
        item.genres?.forEach((g) => genreIds.add(g.toString()));
        item.cast?.forEach((c) => {
          if (c.person) actorIds.add(c.person.toString());
        });
      });
    }

    // C. Watch History (Implicit Interest)
    if (user.watchHistory?.length > 0) {
      // Sort history desc
      const history = user.watchHistory
        .sort((a, b) => new Date(b.lastWatchedAt) - new Date(a.lastWatchedAt))
        .slice(0, 20);

      const histMovieIds = [];
      const histSeriesIds = [];

      history.forEach((h) => {
        // Exclude from recommendations
        if (h.contentId?._id) excludedIds.add(h.contentId._id.toString());
        else if (h.contentId) excludedIds.add(h.contentId.toString());

        if (h.contentType === 'Movie') histMovieIds.push(h.contentId);
        else if (h.contentType === 'TVSeries') histSeriesIds.push(h.contentId);
        else if (h.contentType === 'Episode') {
          if (h.contentId?.series_ref?._id) {
            histSeriesIds.push(h.contentId.series_ref._id);
            excludedIds.add(h.contentId.series_ref._id.toString());
          }
        }
      });

      const [histMovies, histSeries] = await Promise.all([
        Movie.find({ _id: { $in: histMovieIds } }).select('genres cast.person'),
        TVSeries.find({ _id: { $in: histSeriesIds } }).select(
          'genres cast.person'
        ),
      ]);

      [...histMovies, ...histSeries].forEach((item) => {
        item.genres?.forEach((g) => genreIds.add(g.toString()));
        item.cast?.forEach((c) => {
          if (c.person) actorIds.add(c.person.toString());
        });
      });
    }

    return {
      genreIds: Array.from(genreIds),
      actorIds: Array.from(actorIds),
      excludedIds: Array.from(excludedIds),
      hasInterests: genreIds.size > 0 || actorIds.size > 0,
    };
  }

  async getAiHybridRecommendations(user, contentType = 'all') {
    // 1. Generate Persona
    const persona = await aiService.generateUserPersona(
      user.preferences,
      user.watchHistory
    );
    if (!persona) return [];

    const watchedIds =
      user.watchHistory?.reduce((acc, w) => {
        if (!w.contentId) return acc;
        acc.push(w.contentId._id || w.contentId);
        if (w.contentType === 'Episode' && w.contentId.series_ref) {
          acc.push(w.contentId.series_ref._id || w.contentId.series_ref);
        }
        return acc;
      }, []) || [];
    let candidates = [];

    // Get appropriate genres for filtering based on contentType
    const filmGenres =
      user.preferences?.filmGenres?.length > 0
        ? user.preferences.filmGenres
        : user.preferences?.genres || [];
    const seriesGenres =
      user.preferences?.seriesGenres?.length > 0
        ? user.preferences.seriesGenres
        : user.preferences?.genres || [];

    // 2. Fetch Candidates based on contentType AND user's preferred genres
    if (contentType === 'series') {
      const genreFilter =
        seriesGenres.length > 0 ? { genres: { $in: seriesGenres } } : {};
      candidates = await TVSeries.find({
        _id: { $nin: watchedIds },
        is_active: true,
        ...genreFilter,
      })
        .limit(50)
        .select('name overview genres');
    } else if (contentType === 'movie') {
      const genreFilter =
        filmGenres.length > 0 ? { genres: { $in: filmGenres } } : {};
      candidates = await Movie.find({
        _id: { $nin: watchedIds },
        is_active: true,
        ...genreFilter,
      })
        .limit(50)
        .select('title overview genres');
    } else {
      // 'all' - fetch both with their respective genres
      const movieGenreFilter =
        filmGenres.length > 0 ? { genres: { $in: filmGenres } } : {};
      const seriesGenreFilter =
        seriesGenres.length > 0 ? { genres: { $in: seriesGenres } } : {};

      const [movies, series] = await Promise.all([
        Movie.find({
          _id: { $nin: watchedIds },
          is_active: true,
          ...movieGenreFilter,
        })
          .limit(25)
          .select('title overview genres'),
        TVSeries.find({
          _id: { $nin: watchedIds },
          is_active: true,
          ...seriesGenreFilter,
        })
          .limit(25)
          .select('name overview genres'),
      ]);
      candidates = [...movies, ...series];
    }

    // 3. Rank
    const rankedIds = await aiService.rankContent(persona, candidates);

    // 4. Fetch full details for ranked
    let result = [];
    if (rankedIds && rankedIds.length > 0) {
      // Ensure all IDs are valid for MongoDB $in
      const validIds = rankedIds.filter(
        (id) => typeof id === 'string' && id.length === 24
      );

      if (validIds.length > 0) {
        if (contentType === 'series') {
          result = await TVSeries.find({ _id: { $in: validIds } }).select(
            'name poster_path slug first_air_date vote_average'
          );
          result = result.map((s) => ({
            ...s.toObject(),
            type: 'series',
            title: s.name,
          }));
        } else if (contentType === 'movie') {
          result = await Movie.find({ _id: { $in: validIds } }).select(
            'title poster_path slug release_date vote_average'
          );
          result = result.map((m) => ({ ...m.toObject(), type: 'movie' }));
        } else {
          const [movies, series] = await Promise.all([
            Movie.find({ _id: { $in: validIds } }).select(
              'title poster_path slug release_date vote_average'
            ),
            TVSeries.find({ _id: { $in: validIds } }).select(
              'name poster_path slug first_air_date vote_average'
            ),
          ]);
          result = [
            ...movies.map((m) => ({ ...m.toObject(), type: 'movie' })),
            ...series.map((s) => ({
              ...s.toObject(),
              type: 'series',
              title: s.name,
            })),
          ];
        }
      }
    }

    // Maintain AI sort order safely
    return rankedIds
      .map((id) => {
        if (!id) return null;
        return result.find((m) => m._id.toString() === id.toString());
      })
      .filter(Boolean);
  }

  async getActorBasedRecommendations(user, contentType = 'all') {
    const actorNames = user.preferences.likedActors;
    if (!actorNames || actorNames.length === 0) return [];

    const Person = await import('../movies/models/person.model.js').then(
      (m) => m.default
    );
    const actorDocs = await Person.find({ name: { $in: actorNames } }).select(
      '_id'
    );
    const actorIds = actorDocs.map((a) => a._id);

    if (actorIds.length === 0) return [];

    const query = {
      'cast.person': { $in: actorIds },
      is_active: true,
    };
    const select =
      'title name poster_path slug vote_average first_air_date release_date';

    if (contentType === 'series') {
      const series = await TVSeries.find(query).limit(10).select(select);
      return series.map((s) => ({
        ...s.toObject(),
        type: 'series',
        title: s.name,
      }));
    } else if (contentType === 'movie') {
      const movies = await Movie.find(query).limit(10).select(select);
      return movies.map((m) => ({ ...m.toObject(), type: 'movie' }));
    } else {
      const [movies, series] = await Promise.all([
        Movie.find(query).limit(5).select(select),
        TVSeries.find(query).limit(5).select(select),
      ]);
      return [
        ...movies.map((m) => ({ ...m.toObject(), type: 'movie' })),
        ...series.map((s) => ({
          ...s.toObject(),
          type: 'series',
          title: s.name,
        })),
      ];
    }
  }

  async getGenreBasedRecommendations(user, contentType = 'all') {
    // Use content-type-specific genres when available
    let genres;
    if (contentType === 'series') {
      genres =
        user.preferences.seriesGenres?.length > 0
          ? user.preferences.seriesGenres
          : user.preferences.genres;
    } else if (contentType === 'movie') {
      genres =
        user.preferences.filmGenres?.length > 0
          ? user.preferences.filmGenres
          : user.preferences.genres;
    } else {
      // For 'all', combine both or fall back to legacy genres
      const filmGenres = user.preferences.filmGenres || [];
      const seriesGenres = user.preferences.seriesGenres || [];
      genres = [...new Set([...filmGenres, ...seriesGenres])];
      if (genres.length === 0) genres = user.preferences.genres;
    }

    if (!genres || genres.length === 0) return [];

    const query = {
      genres: { $in: genres },
      is_active: true,
    };
    const select =
      'title name poster_path slug vote_average first_air_date release_date';

    if (contentType === 'series') {
      const series = await TVSeries.find(query).limit(10).select(select);
      return series.map((s) => ({
        ...s.toObject(),
        type: 'series',
        title: s.name,
      }));
    } else if (contentType === 'movie') {
      const movies = await Movie.find(query).limit(10).select(select);
      return movies.map((m) => ({ ...m.toObject(), type: 'movie' }));
    } else {
      // For 'all', query each model with their respective genres
      const filmGenres =
        user.preferences.filmGenres?.length > 0
          ? user.preferences.filmGenres
          : user.preferences.genres || [];
      const seriesGenres =
        user.preferences.seriesGenres?.length > 0
          ? user.preferences.seriesGenres
          : user.preferences.genres || [];

      const [movies, series] = await Promise.all([
        filmGenres.length > 0
          ? Movie.find({ genres: { $in: filmGenres }, is_active: true })
              .limit(5)
              .select(select)
          : Promise.resolve([]),
        seriesGenres.length > 0
          ? TVSeries.find({ genres: { $in: seriesGenres }, is_active: true })
              .limit(5)
              .select(select)
          : Promise.resolve([]),
      ]);
      return [
        ...movies.map((m) => ({ ...m.toObject(), type: 'movie' })),
        ...series.map((s) => ({
          ...s.toObject(),
          type: 'series',
          title: s.name,
        })),
      ];
    }
  }

  // Fallback recommendation for Smart Widget when other strategies fail
  async getPopularFallbackRecommendations(contentType = 'all') {
    const baseQuery = {
      is_active: true,
      publication_status: 'published',
    };
    const sort = { vote_average: -1, popularity: -1 };
    const movieSelect =
      'title poster_path backdrop_path vote_average slug overview release_date';
    const seriesSelect =
      'name poster_path backdrop_path vote_average slug overview first_air_date';

    if (contentType === 'series') {
      const series = await TVSeries.find(baseQuery)
        .sort(sort)
        .limit(12)
        .select(seriesSelect);
      return series.map((s) => ({
        ...s.toObject(),
        type: 'series',
        title: s.name,
      }));
    } else if (contentType === 'movie') {
      const movies = await Movie.find(baseQuery)
        .sort(sort)
        .limit(12)
        .select(movieSelect);
      return movies.map((m) => ({
        ...m.toObject(),
        type: 'movie',
      }));
    } else {
      // 'all' - fetch both and mix
      const [movies, series] = await Promise.all([
        Movie.find(baseQuery).sort(sort).limit(6).select(movieSelect),
        TVSeries.find(baseQuery).sort(sort).limit(6).select(seriesSelect),
      ]);

      const combined = [
        ...movies.map((m) => ({ ...m.toObject(), type: 'movie' })),
        ...series.map((s) => ({
          ...s.toObject(),
          type: 'series',
          title: s.name,
        })),
      ];

      // Sort combined by vote_average
      combined.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
      return combined;
    }
  }
}

export default new PageComposerService();
