import PageLayout from '../models/PageLayout.js';
import Movie from '../../movies/models/movie.model.js';
import Person from '../../movies/models/person.model.js';
import Genre from '../../genres/genre.model.js';
import tmdbService from '../../movies/tmdb.service.js';
import Collection from '../../collections/collection.model.js';
import recommendationService from '../../../common/services/recommendation.service.js';
import logger from '../../../common/utils/logger.js';

const populateWidgetData = async (widget, user) => {
  try {
    if (!widget) throw new Error('Widget is null or undefined');
    const { type, settings } = widget;
    let data = [];

    // --- 1. HeroSlider & MovieRow (Movies/Series) ---
    if (type === 'HeroSlider' || type === 'MovieRow') {
      const query = { is_active: true, publication_status: 'published' };
      const limit = parseInt(settings.limit) || 10;
      let sort = { createdAt: -1 };

      // A. Manual Selection Mode
      if (settings.mode === 'manual' && settings.selectedItems?.length > 0) {
        const selectedIds = settings.selectedItems.map((item) => item._id);

        const [movies, series] = await Promise.all([
          Movie.find({ _id: { $in: selectedIds } }).select(
            'title poster_path backdrop_path vote_average slug overview release_date'
          ),
          import('../../movies/models/tvSeries.model.js').then((m) =>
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
      // B. Filter Mode (Automatic)
      else {
        // Sort Logic
        if (settings.sortBy === 'popularity') sort = { popularity: -1 };
        else if (settings.sortBy === 'vote_average')
          sort = { vote_average: -1 };
        else if (settings.sortBy === 'release_date')
          sort = { release_date: -1 }; // Handle series field diff below
        else if (settings.sortBy === 'oldest') sort = { createdAt: 1 };

        // Filter Logic
        if (settings.source === 'genre' && settings.genreId) {
          query.genres = settings.genreId;
        }
        if (settings.year) {
          // const year = parseInt(settings.year);
          // const startDate = new Date(`${year}-01-01`);
          // const endDate = new Date(`${year}-12-31`);
        }
        if (settings.minRating) {
          query.vote_average = { $gte: parseFloat(settings.minRating) };
        }
        if (settings.country) {
          query['production_countries.name'] = settings.country;
        }

        // Fetching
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
              .populate('genres', 'name')
              .select(
                'title poster_path backdrop_path vote_average slug overview release_date'
              ),
            import('../../movies/models/tvSeries.model.js').then((m) =>
              m.default
                .find(seriesQuery)
                .sort(
                  settings.sortBy === 'release_date'
                    ? { first_air_date: -1 }
                    : sort
                )
                .limit(limit)
                .populate('genres', 'name')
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

          // Sort combined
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
            ? await import('../../movies/models/tvSeries.model.js').then(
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

    // --- 2. Banner ---
    else if (type === 'Banner') {
      data = []; // Data is in settings
    }

    // --- 3. ActorList ---
    else if (type === 'ActorList') {
      const limit = parseInt(settings.limit) || 10;
      data = await Person.find({}).sort({ popularity: -1 }).limit(limit);
    }

    // --- 4. DailySuggestion ---
    else if (type === 'DailySuggestion') {
      let movieId = settings.movieId;
      const contentType = settings.contentType || 'movie'; // Required setting: 'movie' or 'series'
      const isSeries = contentType === 'series';
      const Model = isSeries
        ? await import('../../movies/models/tvSeries.model.js').then(
            (m) => m.default
          )
        : Movie;

      // Fallback: If no movieId but we have selectedMovie (from TMDB search), try to find by tmdb_id
      if (!movieId && settings.selectedMovie?.id) {
        const tmdbId = settings.selectedMovie.id;
        const found = await Model.findOne({ tmdb_id: tmdbId });
        if (found) {
          movieId = found._id;
        } else {
          try {
            logger.info(
              `Auto-importing ${contentType} ${tmdbId} for DailySuggestion...`
            );
            const imported = isSeries
              ? await tmdbService.getSeriesData(tmdbId)
              : await tmdbService.getMovieData(tmdbId);

            await Model.create(imported);
            movieId = imported._id;
            logger.info(
              `Successfully imported ${imported.title || imported.name}`
            );
          } catch (err) {
            logger.error(
              'Failed to auto-import movie for DailySuggestion:',
              err
            );
          }
        }
      }

      // ===== AI MODE: If admin didn't select content, generate AI recommendation =====
      if (!movieId && settings.aiMode !== false && user) {
        // Import the cache model
        const DailyRecommendationCache = await import(
          '../../pages/dailyRecommendationCache.model.js'
        ).then((m) => m.default);

        // Get today's date in YYYY-MM-DD format
        const today = new Date().toISOString().split('T')[0];

        // Check if we have a cached recommendation for this user/date/contentType
        let cached = await DailyRecommendationCache.findOne({
          userId: user._id,
          contentType: contentType,
          date: today,
        });

        if (cached) {
          // Use cached recommendation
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
          // Generate a new recommendation based on user's preferences
          const userGenres =
            contentType === 'series'
              ? user.preferences?.seriesGenres?.length > 0
                ? user.preferences.seriesGenres
                : user.preferences?.genres || []
              : user.preferences?.filmGenres?.length > 0
              ? user.preferences.filmGenres
              : user.preferences?.genres || [];

          let recommendation = null;
          const baseQuery = {
            is_active: true,
            publication_status: 'published',
          };

          if (userGenres.length > 0) {
            // Try to find content matching user's genres
            // Prioritize by genre overlap, then by vote_average, then random
            const candidates = await Model.find({
              ...baseQuery,
              genres: { $in: userGenres },
            })
              .sort({ vote_average: -1, popularity: -1 })
              .limit(20)
              .select(
                'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres'
              );

            if (candidates.length > 0) {
              // Score candidates by genre overlap
              const scoredCandidates = candidates.map((c) => {
                const itemGenres = c.genres || [];
                const overlap = itemGenres.filter((g) =>
                  userGenres.includes(g)
                ).length;
                return { item: c, score: overlap };
              });

              // Sort by score descending, then pick randomly from top 5
              scoredCandidates.sort((a, b) => b.score - a.score);
              const topCandidates = scoredCandidates.slice(
                0,
                Math.min(5, scoredCandidates.length)
              );

              // Use date as seed for deterministic random selection
              const dateHash = today
                .split('-')
                .reduce((acc, val) => acc + parseInt(val), 0);
              const userHash = user._id
                .toString()
                .split('')
                .reduce((acc, char) => acc + char.charCodeAt(0), 0);
              const randomIndex = (dateHash + userHash) % topCandidates.length;

              recommendation = topCandidates[randomIndex].item;
            }
          }

          // Fallback: If no genre matches, pick a popular item
          if (!recommendation) {
            const popularItems = await Model.find(baseQuery)
              .sort({ vote_average: -1, popularity: -1 })
              .limit(10)
              .select(
                'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres'
              );

            if (popularItems.length > 0) {
              // Deterministic random selection based on date and user
              const dateHash = today
                .split('-')
                .reduce((acc, val) => acc + parseInt(val), 0);
              const userHash = user._id
                .toString()
                .split('')
                .reduce((acc, char) => acc + char.charCodeAt(0), 0);
              const randomIndex = (dateHash + userHash) % popularItems.length;
              recommendation = popularItems[randomIndex];
            }
          }

          if (recommendation) {
            // Cache the recommendation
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
      // ===== END AI MODE =====

      // ===== GUEST FALLBACK: Show popular content for non-logged-in users =====
      if (!movieId && data.length === 0 && !user) {
        const baseQuery = { is_active: true, publication_status: 'published' };
        const popularItems = await Model.find(baseQuery)
          .sort({ vote_average: -1, popularity: -1 })
          .limit(5)
          .select(
            'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres'
          );

        if (popularItems.length > 0) {
          // Use today's date for deterministic selection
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
      // ===== END GUEST FALLBACK =====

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

    // --- 5. SpecialContent ---
    else if (type === 'SpecialContent') {
      // A. Manual Mode
      if (settings.mode === 'manual' && settings.selectedItems?.length > 0) {
        const selectedIds = settings.selectedItems.map((item) => item._id);
        const [movies, series] = await Promise.all([
          Movie.find({ _id: { $in: selectedIds } }).select(
            'title poster_path slug vote_average release_date'
          ),
          import('../../movies/models/tvSeries.model.js').then((m) =>
            m.default
              .find({ _id: { $in: selectedIds } })
              .select('name poster_path slug vote_average first_air_date')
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
        data = settings.selectedItems
          .map((item) => allItems.find((i) => i._id.toString() === item._id))
          .filter(Boolean);
      }
      // B. Filter Mode
      else if (settings.mode !== 'manual') {
        const limit = parseInt(settings.limit) || 10;
        const query = { is_active: true, publication_status: 'published' };
        let sort = { createdAt: -1 };

        if (settings.source === 'genre' && settings.genreId) {
          query.genres = settings.genreId;
        }

        const [movies, series] = await Promise.all([
          Movie.find(query)
            .sort(sort)
            .limit(limit)
            .select('title poster_path slug vote_average release_date'),
          import('../../movies/models/tvSeries.model.js').then((m) =>
            m.default
              .find(query)
              .sort(sort)
              .limit(limit)
              .select('name poster_path slug vote_average first_air_date')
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

        combined.sort(
          (a, b) =>
            new Date(b.release_date || b.first_air_date || 0) -
            new Date(a.release_date || a.first_air_date || 0)
        );
        data = combined.slice(0, limit);
      }
    }

    // --- 6. CollectionWidget ---
    else if (type === 'CollectionWidget') {
      const { collectionId } = settings;
      if (collectionId) {
        const collection = await Collection.findById(collectionId)
          .populate({
            path: 'items.contentId',
            select:
              'title name poster_path backdrop_path vote_average slug overview release_date first_air_date genres',
          })
          .lean();

        if (collection) {
          const items = collection.items
            .map((item) => {
              if (!item.contentId) return null;
              return {
                ...item.contentId,
                type: item.contentType === 'Movie' ? 'movie' : 'series',
                title: item.contentId.title || item.contentId.name,
              };
            })
            .filter(Boolean);

          data = {
            ...collection,
            items,
          };
        }
      }
    }

    // --- 7. Smart Widget (AI) ---
    else if (type === 'smart_widget') {
      // Smart widgets are populated dynamically at request time
      const contentType = settings.contentType || 'all';
      if (user) {
        data = await recommendationService.getRecommendationsForUser(
          user._id,
          12,
          contentType
        );
      } else {
        // Guest: Show popular or empty
        data = await recommendationService.getPopularContent(12, contentType);
      }
    }

    return { ...widget.toObject(), data };
  } catch (error) {
    logger.error(`Error populating widget ${widget?.id}:`, error);
    const safeWidget =
      widget && typeof widget.toObject === 'function'
        ? widget.toObject()
        : widget || {};
    return { ...safeWidget, data: [], error: 'Failed to load data' };
  }
};

export const getLayout = async (req, res) => {
  try {
    const layout = await PageLayout.findOne({ name: 'homepage' });

    if (!layout) {
      return res.json({ name: 'homepage', widgets: [] });
    }

    // Populate data for each widget
    const populatedWidgets = await Promise.all(
      layout.widgets
        .sort((a, b) => a.order - b.order)
        .map((widget) => populateWidgetData(widget, req.user))
    );

    res.json({ ...layout.toObject(), widgets: populatedWidgets });
  } catch (error) {
    logger.error('Error fetching layout:', error);
    try {
      const fs = await import('fs');
      fs.writeFileSync(
        'error_log.txt',
        `Date: ${new Date().toISOString()}\nError: ${error.stack || error}\n\n`,
        { flag: 'a' }
      );
    } catch (fsError) {
      logger.error('Failed to write error log:', fsError);
    }
    res.status(500).json({ message: 'Server error', error: error.toString() });
  }
};

export const saveLayout = async (req, res) => {
  try {
    const { widgets } = req.body;

    if (!Array.isArray(widgets)) {
      return res.status(400).json({ message: 'Invalid widgets data' });
    }

    let layout = await PageLayout.findOne({ name: 'homepage' });

    if (layout) {
      layout.widgets = widgets;
    } else {
      layout = new PageLayout({
        name: 'homepage',
        widgets,
      });
    }

    await layout.save();
    res.json(layout);
  } catch (error) {
    logger.error('Error saving layout:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
