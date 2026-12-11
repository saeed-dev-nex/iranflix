"use client";

import { useState, useEffect } from "react";
import { FaTimes } from "react-icons/fa";
import { createPortal } from "react-dom";

interface TrailerModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoSource?: string;
  title: string;
}

export default function TrailerModal({
  isOpen,
  onClose,
  videoSource,
  title,
}: TrailerModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!isOpen || !mounted) return null;

  // Extract YouTube ID if possible
  const getYoutubeId = (url: string) => {
    const regExp =
      /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  };

  const youtubeId = videoSource ? getYoutubeId(videoSource) : null;

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
      <div className="relative w-full max-w-5xl aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-gray-800">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 text-white hover:text-[var(--primary)] bg-black/50 p-2 rounded-full transition"
        >
          <FaTimes size={24} />
        </button>

        {youtubeId ? (
          <iframe
            className="w-full h-full"
            src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1`}
            title={`${title} Trailer`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          ></iframe>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white">
            <p>لینک تریلر معتبر نیست یا یافت نشد.</p>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
