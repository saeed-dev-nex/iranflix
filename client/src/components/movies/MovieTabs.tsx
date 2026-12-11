'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Cast, Movie } from '@/types';
import CastList from './CastList';

interface MovieTabsProps {
  movie: Movie;
}

export default function MovieTabs({
  movie,
  extraCast = [],
}: MovieTabsProps & { extraCast?: Cast[] }) {
  const [activeTab, setActiveTab] = useState<'cast' | 'crew' | 'companies'>(
    'cast'
  );

  // Merge main cast with extra cast (season recurring/guests)
  const combinedCast = [
    ...(movie.cast || []),
    ...extraCast.filter(
      (extra) =>
        !movie.cast?.some((main) => main.person._id === extra.person._id)
    ),
  ];

  return (
    <div className='px-4 md:px-16 py-8'>
      {/* Tab Headers */}
      <div className='flex border-b border-gray-800 mb-8 overflow-x-auto'>
        <button
          onClick={() => setActiveTab('cast')}
          className={`pb-4 px-6 text-lg font-bold transition whitespace-nowrap ${
            activeTab === 'cast'
              ? 'text-[var(--primary)] border-b-2 border-[var(--primary)]'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          بازیگران
        </button>
        <button
          onClick={() => setActiveTab('crew')}
          className={`pb-4 px-6 text-lg font-bold transition whitespace-nowrap ${
            activeTab === 'crew'
              ? 'text-[var(--primary)] border-b-2 border-[var(--primary)]'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          عوامل سازنده
        </button>
        <button
          onClick={() => setActiveTab('companies')}
          className={`pb-4 px-6 text-lg font-bold transition whitespace-nowrap ${
            activeTab === 'companies'
              ? 'text-[var(--primary)] border-b-2 border-[var(--primary)]'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          کمپانی‌های سازنده
        </button>
      </div>

      {/* Tab Content */}
      <div className='min-h-[300px]'>
        {activeTab === 'cast' && (
          <div>
            {movie.cast && movie.cast.length > 0 ? (
              <CastList cast={movie.cast} showTitle={false} />
            ) : (
              <p className='text-gray-500'>اطلاعات بازیگران ثبت نشده است.</p>
            )}
          </div>
        )}

        {activeTab === 'crew' && (
          <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8'>
            {/* Display Series Creators */}
            {(movie as any).created_by &&
              (movie as any).created_by.length > 0 && (
                <>
                  {(movie as any).created_by.map(
                    (creator: any, index: number) => (
                      <Link
                        href={`/persons/${creator.person._id}`}
                        key={creator.person._id + 'creator' + index}
                        className='flex items-center gap-4 bg-[#191919] p-4 rounded-lg border border-gray-800 hover:border-[var(--primary)] transition'
                      >
                        <div className='w-16 h-16 rounded-full overflow-hidden bg-gray-800 flex-shrink-0'>
                          <img
                            src={
                              creator.person.profile_path?.startsWith('http')
                                ? creator.person.profile_path
                                : creator.person.profile_path
                                ? `https://image.tmdb.org/t/p/w185${creator.person.profile_path}`
                                : '/assets/images/placeholder-user.jpg'
                            }
                            alt={creator.person.name}
                            className='w-full h-full object-cover'
                          />
                        </div>
                        <div>
                          <h4 className='text-white font-bold group-hover:text-[var(--primary)] transition'>
                            {creator.person.name}
                          </h4>
                          <p className='text-[var(--primary)] text-sm'>
                            سازنده
                          </p>
                          <p className='text-gray-500 text-xs'>Creator</p>
                        </div>
                      </Link>
                    )
                  )}
                </>
              )}

            {/* Display Movie Crew */}
            {movie.crew && movie.crew.length > 0
              ? movie.crew.map((member, index) => (
                  <Link
                    href={`/persons/${member.person._id}`}
                    key={member.person._id + index}
                    className='flex items-center gap-4 bg-[#191919] p-4 rounded-lg border border-gray-800 hover:border-[var(--primary)] transition'
                  >
                    <div className='w-16 h-16 rounded-full overflow-hidden bg-gray-800 flex-shrink-0'>
                      <img
                        src={
                          member.person.profile_path?.startsWith('http')
                            ? member.person.profile_path
                            : member.person.profile_path
                            ? `https://image.tmdb.org/t/p/w185${member.person.profile_path}`
                            : '/assets/images/placeholder-user.jpg'
                        }
                        alt={member.person.name}
                        className='w-full h-full object-cover'
                      />
                    </div>
                    <div>
                      <h4 className='text-white font-bold group-hover:text-[var(--primary)] transition'>
                        {member.person.name}
                      </h4>
                      <p className='text-[var(--primary)] text-sm'>
                        {member.job === 'Director'
                          ? 'کارگردان'
                          : member.job === 'Writer' ||
                            member.job === 'Screenplay'
                          ? 'نویسنده'
                          : member.job === 'Producer'
                          ? 'تهیه‌کننده'
                          : member.job === 'Original Music Composer'
                          ? 'آهنگساز'
                          : member.job === 'Director of Photography'
                          ? 'مدیر فیلمبرداری'
                          : member.job === 'Editor'
                          ? 'تدوین‌گر'
                          : member.job}
                      </p>
                      <p className='text-gray-500 text-xs'>
                        {member.department}
                      </p>
                    </div>
                  </Link>
                ))
              : // Show empty message only if BOTH crew and created_by are empty
                !(
                  (movie as any).created_by &&
                  (movie as any).created_by.length > 0
                ) && (
                  <p className='text-gray-500'>اطلاعات عوامل ثبت نشده است.</p>
                )}
          </div>
        )}

        {activeTab === 'companies' && (
          <div className='grid grid-cols-2 md:grid-cols-4 gap-8'>
            {movie.production_companies &&
            movie.production_companies.length > 0 ? (
              movie.production_companies.map((company) => (
                <div
                  key={company._id}
                  className='bg-white p-6 rounded-lg flex items-center justify-center h-32'
                >
                  {company.logo_path ? (
                    <img
                      src={
                        company.logo_path.startsWith('http')
                          ? company.logo_path
                          : `https://image.tmdb.org/t/p/w185${company.logo_path}`
                      }
                      alt={company.name}
                      className='max-w-full max-h-full object-contain'
                    />
                  ) : (
                    <span className='text-black font-bold text-center'>
                      {company.name}
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p className='text-gray-500'>اطلاعات کمپانی‌ها ثبت نشده است.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
