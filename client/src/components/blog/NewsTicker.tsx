"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export interface NewsTickerItem {
  title: string;
  id?: string;
}

export default function NewsTicker({ items }: { items: NewsTickerItem[] }) {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (items.length === 0) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % items.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [items.length]);

  if (items.length === 0) return null;

  return (
    <div className="bg-[#f5c518] text-black py-2 px-4 text-sm font-bold flex items-center gap-4 overflow-hidden">
      <span className="bg-black text-[#f5c518] px-2 py-1 rounded text-xs uppercase tracking-wider shrink-0">
        خبر فوری
      </span>
      <div className="flex-1 relative h-6 overflow-hidden" aria-live="polite">
        {items.map((item, index) => {
          const isCurrent = index === currentIndex;
          return (
            <div
              key={item.id || index}
              aria-hidden={!isCurrent}
              className={`absolute top-0 right-0 w-full transition-transform duration-500 ease-in-out ${
                isCurrent
                  ? "translate-y-0 opacity-100"
                  : "translate-y-full opacity-0 pointer-events-none"
              }`}
            >
              {item.id ? (
                <Link
                  href={`/blog/${item.id}`}
                  tabIndex={isCurrent ? 0 : -1}
                  className="hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  {item.title}
                </Link>
              ) : (
                <span>{item.title}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
