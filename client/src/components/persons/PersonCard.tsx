"use client";

import Link from "next/link";

interface PersonCardProps {
  person: {
    _id: string;
    name: string;
    profile_path?: string;
    known_for_department?: string;
  };
}

export default function PersonCard({ person }: PersonCardProps) {
  return (
    <Link
      href={`/persons/${person._id}`}
      className="group block relative overflow-hidden rounded-lg"
    >
      <div className="aspect-[2/3] bg-gray-800 relative">
        <img
          src={
            person.profile_path
              ? person.profile_path.startsWith("http")
                ? person.profile_path
                : `https://image.tmdb.org/t/p/w500${person.profile_path}`
              : "/assets/images/placeholder-user.jpg"
          }
          alt={person.name}
          className="w-full h-full object-cover transition duration-300 group-hover:scale-110 group-hover:opacity-80"
        />
      </div>
      <div className="mt-2 text-center">
        <h3 className="text-white font-medium truncate group-hover:text-[var(--primary)] transition">
          {person.name}
        </h3>
        {person.known_for_department && (
          <p className="text-gray-500 text-xs mt-1">
            {person.known_for_department}
          </p>
        )}
      </div>
    </Link>
  );
}
