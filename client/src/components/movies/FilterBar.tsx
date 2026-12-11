"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { FaFilter, FaSortAmountDown, FaUndo } from "react-icons/fa";
import { useEffect, useState } from "react";
import { getGenres, getAvailableYears } from "@/lib/api";

interface Genre {
  _id: string;
  name: string;
  slug: string;
}

export default function FilterBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [genres, setGenres] = useState<Genre[]>([]);
  const [years, setYears] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  const type = pathname.includes("/series") ? "series" : "movie";

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [genresRes, yearsRes] = await Promise.all([
          getGenres(),
          getAvailableYears(type),
        ]);

        if (genresRes.success && genresRes.data) {
          setGenres(genresRes.data);
        }

        if (yearsRes.success && yearsRes.data) {
          setYears(yearsRes.data);
        }
      } catch (error) {
        console.error("Failed to fetch filter data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [type]);

  const handleFilterChange = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`?${params.toString()}`);
  };

  const handleReset = () => {
    router.push(window.location.pathname);
  };

  // Check if any filters are applied
  const hasActiveFilters =
    searchParams.get("genre") ||
    searchParams.get("year") ||
    (searchParams.get("sort") && searchParams.get("sort") !== "latest");

  return (
    <div className="bg-[#191919] p-4 rounded-lg flex flex-wrap items-center justify-between gap-4 border border-gray-800">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 text-gray-400">
          <FaFilter />
          <span className="font-bold">فیلترها:</span>
        </div>

        <select
          value={searchParams.get("genre") || ""}
          onChange={(e) => handleFilterChange("genre", e.target.value)}
          className="bg-[#222] text-white border border-gray-700 rounded px-3 py-2 outline-none focus:border-[var(--primary)]"
          disabled={loading}
        >
          <option value="">همه ژانرها</option>
          {genres.map((genre) => (
            <option key={genre._id} value={genre._id}>
              {genre.name}
            </option>
          ))}
        </select>

        <select
          value={searchParams.get("year") || ""}
          onChange={(e) => handleFilterChange("year", e.target.value)}
          className="bg-[#222] text-white border border-gray-700 rounded px-3 py-2 outline-none focus:border-[var(--primary)]"
          disabled={loading}
        >
          <option value="">همه سال‌ها</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-gray-400">
          <FaSortAmountDown />
          <span className="font-bold">مرتب‌سازی:</span>
        </div>
        <select
          value={searchParams.get("sort") || "latest"}
          onChange={(e) => handleFilterChange("sort", e.target.value)}
          className="bg-[#222] text-white border border-gray-700 rounded px-3 py-2 outline-none focus:border-[var(--primary)]"
        >
          <option value="latest">جدیدترین</option>
          <option value="release_date">تاریخ انتشار</option>
          <option value="popularity">محبوب‌ترین</option>
          <option value="vote_average">امتیاز IMDB</option>
          <option value="oldest">قدیمی‌ترین</option>
        </select>

        {hasActiveFilters && (
          <button
            onClick={handleReset}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2 rounded transition-colors"
            title="پاک کردن فیلترها"
          >
            <FaUndo />
            <span>پاک کردن فیلترها</span>
          </button>
        )}
      </div>
    </div>
  );
}
