import Person from './models/person.model.js';
import Movie from './models/movie.model.js';
import TVSeries from './models/tvSeries.model.js';
import AppError from '../../common/utils/AppError.js';

// --- Create Person (Manual) ---
export const createPerson = async (req, res, next) => {
  try {
    if (!req.body.tmdb_id) delete req.body.tmdb_id;
    const newPerson = await Person.create(req.body);

    res.status(201).json({
      success: true,
      data: newPerson,
    });
  } catch (error) {
    next(error);
  }
};

// --- Get All Persons ---
export const getAllPersons = async (req, res, next) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { original_name: { $regex: search, $options: 'i' } },
      ];
    }

    if (req.query.department) {
      query.known_for_department = req.query.department;
    }

    const persons = await Person.find(query)
      .sort({ popularity: -1 })
      .skip((page - 1) * limit)
      .limit(limit * 1);

    const count = await Person.countDocuments(query);

    res.status(200).json({
      success: true,
      count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      data: persons,
    });
  } catch (error) {
    next(error);
  }
};

// --- Get Single Person ---
export const getPerson = async (req, res, next) => {
  try {
    const person = await Person.findById(req.params.id);

    if (!person) {
      return next(new AppError('Person not found', 404));
    }

    // Fetch Movies where person is in cast or crew
    const movies = await Movie.find({
      $or: [{ 'cast.person': person._id }, { 'crew.person': person._id }],
      is_active: true,
      publication_status: 'published',
    }).select('title poster_path slug vote_average release_date type');

    // Fetch Series where person is in cast or crew
    const series = await TVSeries.find({
      $or: [{ 'cast.person': person._id }, { 'crew.person': person._id }],
      is_active: true,
      publication_status: 'published',
    }).select('name poster_path slug vote_average first_air_date type');

    res.status(200).json({
      success: true,
      data: {
        ...person.toObject(),
        credits: {
          movies,
          series,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// --- Update Person ---
export const updatePerson = async (req, res, next) => {
  try {
    const person = await Person.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!person) {
      return next(new AppError('Person not found', 404));
    }

    res.status(200).json({
      success: true,
      data: person,
    });
  } catch (error) {
    next(error);
  }
};

// --- Delete Person ---
export const deletePerson = async (req, res, next) => {
  try {
    const person = await Person.findByIdAndDelete(req.params.id);

    if (!person) {
      return next(new AppError('Person not found', 404));
    }

    res.status(204).json({
      success: true,
      data: null,
    });
  } catch (error) {
    next(error);
  }
};
