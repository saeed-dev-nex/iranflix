"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export default function NewsTicker({ items }: { items: string[] }) {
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
      <div className="flex-1 relative h-6 overflow-hidden">
        {items.map((item, index) => (
          <div
            key={index}
            className={`absolute top-0 right-0 w-full transition-transform duration-500 ease-in-out ${
              index === currentIndex
                ? "translate-y-0 opacity-100"
                : "translate-y-full opacity-0"
            }`}
          >
            <Link href="#" className="hover:underline">
              {item}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
