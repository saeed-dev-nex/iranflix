'use client';

import { useState, useEffect, useRef } from 'react';
import { FaSearch, FaTimes, FaFilm, FaTv, FaUser } from 'react-icons/fa';
import { getMovies, getPersons, getGenres, getAvailableYears } from '@/lib/api';
import Link from 'next/link';
import type { Movie, Person } from '@/types';
import Image from 'next/image';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<
    'all' | 'movie' | 'series' | 'person'
  >('all');
  const [results, setResults] = useState<{
    movies: any[];
    series: any[];
    persons: any[];
  }>({ movies: [], series: [], persons: [] });
  const [loading, setLoading] = useState(false);
  const [genres, setGenres] = useState<any[]>([]);
  const [years, setYears] = useState<number[]>([]);

  // Filters
  const [selectedGenre, setSelectedGenre] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setTimeout(() => inputRef.current?.focus(), 100);
      fetchFilters();
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const fetchFilters = async () => {
    try {
      const [genresRes, yearsRes] = await Promise.all([
        getGenres(),
        getAvailableYears('movie'), // Fetch movie years as a baseline
      ]);
      if (genresRes.success) setGenres(genresRes.data);
      if (yearsRes.success) setYears(yearsRes.data);
    } catch {
      // Filters are optional; search still works without them.
    }
  };

  // Race guard: each search gets a sequence number; a slow earlier
  // response resolving after a newer one is ignored instead of
  // overwriting the current results. (lib/api takes no AbortSignal, so
  // this is the cancellation equivalent at the UI layer.)
  const searchSeqRef = useRef(0);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (query.trim().length >= 2) {
        void performSearch();
      } else {
        searchSeqRef.current += 1; // invalidate any in-flight search
        setResults({ movies: [], series: [], persons: [] });
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, activeTab, selectedGenre, selectedYear]);

  const performSearch = async () => {
    const seq = ++searchSeqRef.current;
    setLoading(true);
    try {
      const searchParams: any = { search: query, limit: 6 };
      if (selectedGenre) searchParams.genreId = selectedGenre;
      if (selectedYear) searchParams.year = selectedYear;

      // Movies / series / persons are independent — fetch in parallel.
      const [moviesData, seriesData, personsData] = await Promise.all([
        activeTab === 'all' || activeTab === 'movie'
          ? getMovies({ ...searchParams, type: 'movie' })
              .then((res) => res.data || [])
              .catch((): Movie[] => [])
          : Promise.resolve<Movie[]>([]),
        activeTab === 'all' || activeTab === 'series'
          ? getMovies({ ...searchParams, type: 'series' })
              .then((res) => res.data || [])
              .catch((): Movie[] => [])
          : Promise.resolve<Movie[]>([]),
        activeTab === 'all' || activeTab === 'person'
          ? // Persons don't usually have genre/year filters, so we only pass search
            getPersons(1, 6, query)
              .then((res) => res.data || [])
              .catch((): Person[] => [])
          : Promise.resolve<Person[]>([]),
      ]);

      if (seq !== searchSeqRef.current) return; // stale response
      setResults({
        movies: moviesData,
        series: seriesData,
        persons: personsData,
      });
    } catch {
      if (seq !== searchSeqRef.current) return;
      setResults({ movies: [], series: [], persons: [] });
    } finally {
      if (seq === searchSeqRef.current) setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className='fixed inset-0 z-[100] bg-[#141414] bg-opacity-95 backdrop-blur-sm overflow-y-auto'>
      <div className='container mx-auto px-4 py-8 min-h-screen flex flex-col'>
        {/* Header: Close Button */}
        <div className='flex justify-end mb-8'>
          <button
            onClick={onClose}
            className='text-gray-400 hover:text-white transition p-2'
          >
            <FaTimes size={32} />
          </button>
        </div>

        {/* Search Input */}
        <div className='relative mb-8'>
          <input
            ref={inputRef}
            type='text'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='جستجو در فیلم‌ها، سریال‌ها و بازیگران...'
            className='w-full bg-transparent border-b-2 border-gray-700 text-3xl md:text-5xl font-bold text-white py-4 px-2 focus:outline-none focus:border-[var(--primary)] placeholder-gray-600 text-center'
          />
          {loading && (
            <div className='absolute left-4 top-1/2 transform -translate-y-1/2'>
              <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)]'></div>
            </div>
          )}
        </div>

        {/* Filters */}
        <div className='flex flex-wrap items-center justify-center gap-4 mb-12'>
          {/* Type Tabs */}
          <div className='flex bg-[#191919] rounded-lg p-1'>
            {[
              { id: 'all', label: 'همه' },
              { id: 'movie', label: 'فیلم' },
              { id: 'series', label: 'سریال' },
              { id: 'person', label: 'هنرمندان' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Genre & Year Filters (Only for movies/series) */}
          {activeTab !== 'person' && (
            <>
              <select
                value={selectedGenre}
                onChange={(e) => setSelectedGenre(e.target.value)}
                className='bg-[#191919] text-white border border-gray-700 rounded px-4 py-2 outline-none focus:border-[var(--primary)]'
              >
                <option value=''>همه ژانرها</option>
                {genres.map((g) => (
                  <option key={g._id} value={g._id}>
                    {g.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className='bg-[#191919] text-white border border-gray-700 rounded px-4 py-2 outline-none focus:border-[var(--primary)]'
              >
                <option value=''>همه سال‌ها</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        {/* Results */}
        <div className='flex-1 space-y-12'>
          {/* Movies Section */}
          {(activeTab === 'all' || activeTab === 'movie') &&
            results.movies.length > 0 && (
              <section>
                <h3 className='text-xl font-bold text-white mb-6 flex items-center gap-2 border-r-4 border-[var(--primary)] pr-3'>
                  <FaFilm /> فیلم‌ها
                </h3>
                <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4'>
                  {results.movies.map((movie) => (
                    <Link
                      key={movie._id}
                      href={`/movies/${movie.slug}`}
                      onClick={onClose}
                      className='group block relative rounded-lg overflow-hidden bg-[#191919]'
                    >
                      <div className='aspect-[2/3] relative'>
                        <Image
                          src={
                            movie.poster_path?.startsWith('http')
                              ? movie.poster_path
                              : movie.poster_path
                              ? `https://image.tmdb.org/t/p/w342${movie.poster_path}`
                              : '/assets/images/placeholder.jpg'
                          }
                          alt={movie.title}
                          fill
                          unoptimized
                          className='object-cover transition duration-300 group-hover:scale-110 group-hover:opacity-50'
                        />
                      </div>
                      <div className='p-3'>
                        <h4 className='text-white text-sm font-medium truncate group-hover:text-[var(--primary)] transition'>
                          {movie.title}
                        </h4>
                        <p className='text-gray-500 text-xs mt-1'>
                          {movie.release_date
                            ? new Date(movie.release_date).getFullYear()
                            : 'N/A'}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

          {/* Series Section */}
          {(activeTab === 'all' || activeTab === 'series') &&
            results.series.length > 0 && (
              <section>
                <h3 className='text-xl font-bold text-white mb-6 flex items-center gap-2 border-r-4 border-[var(--primary)] pr-3'>
                  <FaTv /> سریال‌ها
                </h3>
                <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4'>
                  {results.series.map((series) => (
                    <Link
                      key={series._id}
                      href={`/series/${series.slug}`}
                      onClick={onClose}
                      className='group block relative rounded-lg overflow-hidden bg-[#191919]'
                    >
                      <div className='aspect-[2/3] relative'>
                        <Image
                          src={
                            series.poster_path?.startsWith('http')
                              ? series.poster_path
                              : series.poster_path
                              ? `https://image.tmdb.org/t/p/w342${series.poster_path}`
                              : '/assets/images/placeholder.jpg'
                          }
                          alt={series.name}
                          fill
                          unoptimized
                          className='object-cover transition duration-300 group-hover:scale-110 group-hover:opacity-50'
                        />
                      </div>
                      <div className='p-3'>
                        <h4 className='text-white text-sm font-medium truncate group-hover:text-[var(--primary)] transition'>
                          {series.name}
                        </h4>
                        <p className='text-gray-500 text-xs mt-1'>
                          {series.first_air_date
                            ? new Date(series.first_air_date).getFullYear()
                            : 'N/A'}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

          {/* Persons Section */}
          {(activeTab === 'all' || activeTab === 'person') &&
            results.persons.length > 0 && (
              <section>
                <h3 className='text-xl font-bold text-white mb-6 flex items-center gap-2 border-r-4 border-[var(--primary)] pr-3'>
                  <FaUser /> هنرمندان
                </h3>
                <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4'>
                  {results.persons.map((person) => (
                    <Link
                      key={person._id}
                      href={`/persons/${person._id}`}
                      onClick={onClose}
                      className='group block relative rounded-lg overflow-hidden bg-[#191919] text-center p-4'
                    >
                      <div className='w-24 h-24 mx-auto rounded-full overflow-hidden mb-3 border-2 border-gray-700 group-hover:border-[var(--primary)] transition'>
                        <Image
                          src={
                            person.profile_path?.startsWith('http')
                              ? person.profile_path
                              : person.profile_path
                              ? `https://image.tmdb.org/t/p/w185${person.profile_path}`
                              : '/assets/images/placeholder-user.jpg'
                          }
                          alt={person.name}
                          width={96}
                          height={96}
                          className='w-full h-full object-cover'
                        />
                      </div>
                      <h4 className='text-white text-sm font-medium truncate group-hover:text-[var(--primary)] transition'>
                        {person.name}
                      </h4>
                    </Link>
                  ))}
                </div>
              </section>
            )}

          {/* No Results */}
          {!loading &&
            query.trim().length >= 2 &&
            results.movies.length === 0 &&
            results.series.length === 0 &&
            results.persons.length === 0 && (
              <div className='text-center text-gray-400 text-lg mt-12'>
                موردی یافت نشد.
              </div>
            )}

          {!loading && query.trim().length < 2 && query.length > 0 && (
            <div className='text-center text-gray-400 text-lg mt-12'>
              برای جستجو حداقل ۲ حرف وارد کنید...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
