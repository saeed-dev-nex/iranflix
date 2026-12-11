'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { getCollectionBySlug } from '@/lib/api';
import CollectionGrid from '@/components/collections/CollectionGrid';
import { motion } from 'framer-motion';

const ITEMS_PER_PAGE = 20;

const CollectionDetailsPage = () => {
  const { slug } = useParams();
  const [collection, setCollection] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [displayedItems, setDisplayedItems] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    if (!slug) return;

    const fetchCollection = async () => {
      try {
        const response = await getCollectionBySlug(slug as string);
        const data = (response as any).data || response;
        setCollection(data);

        // Initial load
        const initialItems = data.items.slice(0, ITEMS_PER_PAGE);
        setDisplayedItems(initialItems);
        if (data.items.length <= ITEMS_PER_PAGE) {
          setHasMore(false);
        }
      } catch (error) {
        console.error('Failed to fetch collection:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCollection();
  }, [slug]);

  const loadMore = useCallback(() => {
    if (!collection || !hasMore) return;

    const nextPage = page + 1;
    const startIndex = (nextPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const newItems = collection.items.slice(startIndex, endIndex);

    if (newItems.length > 0) {
      setDisplayedItems((prev) => [...prev, ...newItems]);
      setPage(nextPage);
    }

    if (endIndex >= collection.items.length) {
      setHasMore(false);
    }
  }, [collection, hasMore, page]);

  const lastItemRef = useCallback(
    (node: HTMLDivElement) => {
      if (loading) return;
      if (observer.current) observer.current.disconnect();

      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          loadMore();
        }
      });

      if (node) observer.current.observe(node);
    },
    [loading, hasMore, loadMore]
  );

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        <div className='w-10 h-10 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin'></div>
      </div>
    );
  }

  if (!collection) {
    return (
      <div className='min-h-screen flex items-center justify-center text-gray-400'>
        کالکشن مورد نظر یافت نشد.
      </div>
    );
  }

  return (
    <div className='min-h-screen pb-12'>
      {/* Hero Section */}
      <div className='relative w-full h-[40vh] md:h-[50vh] overflow-hidden mb-12'>
        <div className='absolute inset-0'>
          {collection.thumbnail ? (
            <img
              src={collection.thumbnail}
              alt={collection.name}
              className='w-full h-full object-cover'
            />
          ) : (
            <div
              className='w-full h-full'
              style={{
                background:
                  collection.background?.type === 'color'
                    ? collection.background.value
                    : collection.background?.type === 'gradient'
                    ? collection.background.value
                    : '#1a1a1a',
              }}
            />
          )}
          <div className='absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/60 to-transparent' />
        </div>

        <div className='absolute bottom-0 left-0 right-0 container mx-auto px-4 pb-12'>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className='text-4xl md:text-6xl font-bold text-white mb-4'
          >
            {collection.name}
          </motion.h1>
          {collection.description && (
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className='text-gray-300 text-lg max-w-2xl'
            >
              {collection.description}
            </motion.p>
          )}
        </div>
      </div>

      {/* Content Grid */}
      <div className='container mx-auto px-4'>
        <CollectionGrid items={displayedItems} showRank={collection.showRank} />

        {/* Loading Sentinel */}
        {hasMore && (
          <div ref={lastItemRef} className='py-8 flex justify-center'>
            <div className='w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin'></div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CollectionDetailsPage;
