"use client";

import { useState, useRef, useCallback } from "react";
import PersonCard from "./PersonCard";
import { getPersons } from "@/lib/api";

interface InfinitePersonGridProps {
  initialPersons: any[];
  search?: string;
}

export default function InfinitePersonGrid({
  initialPersons,
  search,
}: InfinitePersonGridProps) {
  const [persons, setPersons] = useState<any[]>(initialPersons);
  const [page, setPage] = useState(2);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const observer = useRef<IntersectionObserver | null>(null);

  const lastElementRef = useCallback(
    (node: HTMLDivElement) => {
      if (loading) return;
      if (observer.current) observer.current.disconnect();
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          loadMorePersons();
        }
      });
      if (node) observer.current.observe(node);
    },
    [loading, hasMore]
  );

  const loadMorePersons = async () => {
    setLoading(true);
    try {
      const res = await getPersons(page, 20, search);

      if (res.data && res.data.length > 0) {
        setPersons((prev) => {
          const newPersons = res.data.filter(
            (p: any) => !prev.some((prevP) => prevP._id === p._id)
          );
          return [...prev, ...newPersons];
        });
        setPage((prev) => prev + 1);
        if (res.data.length < 20) setHasMore(false);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error("Error loading more persons:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {persons.length === 0 ? (
        <div className="text-center text-gray-400 py-12">موردی یافت نشد.</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {persons.map((person) => (
            <PersonCard key={person._id} person={person} />
          ))}
        </div>
      )}
      {loading && (
        <div className="text-center text-white py-4">در حال بارگذاری...</div>
      )}
      <div ref={lastElementRef} className="h-10" />
    </div>
  );
}
