import User from '../auth/user.model.js';
import Movie from '../movies/models/movie.model.js';
import Person from '../movies/models/person.model.js';
import { escapeRegex } from '../../common/utils/security.js';
import logger from '../../common/utils/logger.js';

export const getOnboardingOptions = async (req, res) => {
  try {
    // 1. Genres (Static + Common)
    const movieGenres = [
      'Action',
      'Adventure',
      'Animation',
      'Comedy',
      'Crime',
      'Documentary',
      'Drama',
      'Family',
      'Fantasy',
      'History',
      'Horror',
      'Music',
      'Mystery',
      'Romance',
      'Science Fiction',
      'TV Movie',
      'Thriller',
      'War',
      'Western',
    ];

    const seriesGenres = [
      'Action & Adventure',
      'Animation',
      'Comedy',
      'Crime',
      'Documentary',
      'Drama',
      'Family',
      'Kids',
      'Mystery',
      'News',
      'Reality',
      'Sci-Fi & Fantasy',
      'Soap',
      'Talk',
      'War & Politics',
      'Western',
    ];

    // 2. Popular Actors (Fetch from Person collection)
    // We assume Persons are populated with popularity. If not, strictly limiting might return obscure ones.
    // For safety in dev environment where popularity might be missing, we can sort by _id or just take recent.
    let popularActors = await Person.find({ profile_path: { $ne: null } })
      .sort({ popularity: -1 })
      .limit(20)
      .select('name profile_path');

    if (popularActors.length === 0) {
      // Fallback if DB is empty of Persons
      popularActors = [];
    }

    const fallbackActors = [
      {
        name: 'Leonardo DiCaprio',
        profile_path: '/wo2hJpn04vbtmh0B9utCFdsQhxM.jpg',
      },
      {
        name: 'Robert De Niro',
        profile_path: '/cT8htcckIuyI1Lqwt1CvDtQFkZ.jpg',
      },
      {
        name: 'Denzel Washington',
        profile_path: '/cEU2Vrdo83gF5qLwC5B2fb0AfHs.jpg',
      },
      { name: 'Tom Cruise', profile_path: '/8qBylBsQf4llkGrWR3qAsOtOU8O.jpg' },
      { name: 'Brad Pitt', profile_path: '/cckcYc2v0yh1tc9QjrelptcOBko.jpg' },
      {
        name: 'Scarlett Johansson',
        profile_path: '/6NsMbJXRlDGCipx88m1zAoisqP1.jpg',
      },
    ];

    // 3. Popular Movies & Series
    // REMOVED 'type: movie' query because 'type' is virtual and not in DB.
    // REMOVED 'is_active: true' just for safety in case dev data is not active,
    // BUT keeping it is better practice. If no movies show, user needs to activate them or added_by needs to default to active.
    // Let's keep is_active: true but be aware.
    const popularMovies = await Movie.find({ is_active: true })
      .sort({ popularity: -1, vote_count: -1 })
      .limit(10)
      .select('title poster_path'); // type is virtual, will be added in map

    // Dynamic import for TVSeries
    const TVSeriesModule = await import('../movies/models/tvSeries.model.js');
    const TVSeries = TVSeriesModule.default;

    const popularSeries = await TVSeries.find({ is_active: true })
      .sort({ popularity: -1, vote_count: -1 })
      .limit(10)
      .select('name poster_path');

    const movies = popularMovies.map((m) => ({
      ...m.toObject(),
      title: m.title,
      type: 'Movie',
    }));

    const series = popularSeries.map((s) => ({
      ...s.toObject(),
      title: s.name,
      type: 'TVSeries',
    }));

    // Combine popular and fallback for actors
    // Normalize structure
    const mappedPopular = popularActors.map((a) => ({
      name: a.name,
      profile_path: a.profile_path,
    }));

    // Merge unique
    const allActorsMap = new Map();
    [...mappedPopular, ...fallbackActors].forEach((a) => {
      if (!allActorsMap.has(a.name)) allActorsMap.set(a.name, a);
    });
    const uniqueActors = Array.from(allActorsMap.values());

    res.json({
      success: true,
      data: {
        movieGenres,
        seriesGenres,
        actors: uniqueActors.slice(0, 20),
        movies,
        series,
      },
    });
  } catch (err) {
    logger.error('Onboarding error', err);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
};

export const searchActors = async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) return res.json({ success: true, data: [] });

    // Search in Person collection directly
    const actors = await Person.find({
      name: { $regex: escapeRegex(String(query).slice(0, 100)), $options: 'i' },
      profile_path: { $ne: null },
    })
      .limit(10)
      .select('name profile_path');

    res.json({ success: true, data: actors });
  } catch (err) {
    logger.error('Actor search error', err);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
};

export const savePreferences = async (req, res) => {
  try {
    const userId = req.user.id;
    const { genres, filmGenres, seriesGenres, likedActors, likedContent } =
      req.body;

    // Support both new separate genres and legacy combined genres
    const movieGenres = filmGenres || [];
    const seriesGenresList = seriesGenres || [];

    // For backward compatibility, if 'genres' is provided (old format), use it
    // Otherwise require at least 3 from either category
    const totalGenres =
      movieGenres.length + seriesGenresList.length + (genres?.length || 0);

    // Validation
    if (totalGenres < 3 || !likedContent || likedContent.length < 3) {
      return res.status(400).json({
        success: false,
        message:
          'Please select at least 3 genres and 3 movies/series you like.',
      });
    }

    const user = await User.findById(userId);
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: 'User not found' });

    user.preferences = {
      // Store legacy combined genres for backward compatibility
      genres: genres || [...movieGenres, ...seriesGenresList],
      // Store separate genres
      filmGenres: movieGenres,
      seriesGenres: seriesGenresList,
      likedActors: likedActors || [],
      likedContent: likedContent || [],
    };
    user.isOnboarded = true;

    await user.save();

    res.json({ success: true, message: 'Preferences saved', user });
  } catch (error) {
    logger.error('Save Preferences Error:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};
