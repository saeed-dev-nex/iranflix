"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getGenres } from "@/lib/api";
import { Genre } from "@/types";

export default function GenresPage() {
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchGenres = async () => {
      try {
        const response = await getGenres();
        if (response.success) {
          setGenres(response.data);
        }
      } catch (error) {
        console.error("Error fetching genres:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchGenres();
  }, []);

  if (loading) {
    return (
      <div className="text-white text-center py-20">در حال بارگذاری...</div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-white mb-8 border-r-4 border-[var(--primary)] pr-4">
        ژانرها
      </h1>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {genres.map((genre) => (
          <Link
            key={genre._id}
            href={`/genres/${genre.slug}`}
            className="block transition group hover:scale-105"
          >
            <div className="relative aspect-[2/3] w-full flex items-center justify-center">
              {genre.image ? (
                <img
                  src={genre.image}
                  alt={genre.name}
                  className="w-full h-full object-contain p-2"
                />
              ) : (
                <div className="w-full h-full bg-gray-800 rounded-lg flex items-center justify-center">
                  <span className="text-white">{genre.name}</span>
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
