import { getPerson } from "@/lib/api";
import MovieGrid from "@/components/movies/MovieGrid";
import { FaBirthdayCake, FaMapMarkerAlt, FaStar } from "react-icons/fa";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PersonPageProps {
  params: Promise<{ id: string }>;
}

export default async function PersonPage({ params }: PersonPageProps) {
  const { id } = await params;
  const response = await getPerson(id);
  const person = response?.data;

  if (!person) {
    return (
      <div className="min-h-screen flex items-center justify-center text-white">
        بازیگر یافت نشد.
      </div>
    );
  }

  const { credits } = person;
  const movies = credits?.movies || [];
  const series = credits?.series || [];
  const allCredits = [...movies, ...series].sort((a, b) => {
    const dateA = new Date(a.release_date || a.first_air_date || 0).getTime();
    const dateB = new Date(b.release_date || b.first_air_date || 0).getTime();
    return dateB - dateA;
  });

  return (
    <div className="bg-[#141414] min-h-screen">
      {/* Hero Section */}
      <div className="relative w-full bg-[#191919] py-12 px-4 md:px-16">
        <div className="flex flex-col md:flex-row gap-8 items-start max-w-7xl mx-auto">
          {/* Profile Image */}
          <div className="w-full md:w-1/4 flex-shrink-0">
            <div className="aspect-[2/3] rounded-lg overflow-hidden shadow-2xl">
              <img
                src={
                  person.profile_path
                    ? person.profile_path.startsWith("http")
                      ? person.profile_path
                      : `https://image.tmdb.org/t/p/w500${person.profile_path}`
                    : "/assets/images/placeholder-user.jpg"
                }
                alt={person.name}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Info */}
          <div className="flex-1 text-white">
            <h1 className="text-4xl font-bold mb-4">{person.name}</h1>

            <div className="flex flex-wrap gap-6 mb-6 text-gray-300">
              {person.birthday && (
                <div className="flex items-center gap-2">
                  <FaBirthdayCake className="text-[var(--primary)]" />
                  <span>
                    {new Date(person.birthday).toLocaleDateString("fa-IR")}
                  </span>
                </div>
              )}
              {person.place_of_birth && (
                <div className="flex items-center gap-2">
                  <FaMapMarkerAlt className="text-[var(--primary)]" />
                  <span>{person.place_of_birth}</span>
                </div>
              )}
              {person.popularity && (
                <div className="flex items-center gap-2">
                  <FaStar className="text-yellow-500" />
                  <span>محبوبیت: {person.popularity.toFixed(0)}</span>
                </div>
              )}
            </div>

            {person.biography && (
              <div className="mb-8">
                <h3 className="text-xl font-bold mb-2 border-r-4 border-[var(--primary)] pr-3">
                  بیوگرافی
                </h3>
                <p className="text-gray-400 leading-relaxed whitespace-pre-line">
                  {person.biography}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filmography */}
      <div className="px-4 md:px-16 py-12 max-w-7xl mx-auto">
        <h2 className="text-2xl font-bold text-white mb-8 border-r-4 border-[var(--primary)] pr-4">
          آثار ({allCredits.length})
        </h2>
        <MovieGrid movies={allCredits} />
      </div>
    </div>
  );
}
