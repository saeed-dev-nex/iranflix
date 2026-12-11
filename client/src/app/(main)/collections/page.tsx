'use client';

import React, { useEffect, useState } from 'react';
import { getCollections } from '@/lib/api';
import CollectionRow from '@/components/collections/CollectionRow';
import { motion } from 'framer-motion';

const CollectionsPage = () => {
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCollections = async () => {
      try {
        const response = await getCollections();
        // API returns { status: 'success', data: [...] }
        const data = (response as any).data || response;
        setCollections(data);
      } catch (error) {
        console.error('Failed to fetch collections:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCollections();
  }, []);

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        <div className='w-10 h-10 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin'></div>
      </div>
    );
  }

  return (
    <div className='min-h-screen pt-24 pb-12'>
      <div className='container mx-auto px-4 mb-8'>
        <h1 className='text-3xl md:text-4xl font-bold text-white mb-4'>
          کالکشن‌ها
        </h1>
        <p className='text-gray-400'>
          مجموعه‌ای از بهترین فیلم‌ها و سریال‌ها دست‌چین شده برای شما
        </p>
      </div>

      <div className='space-y-8'>
        {collections.map((collection, index) => (
          <motion.div
            key={collection._id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <CollectionRow collection={collection} />
          </motion.div>
        ))}

        {collections.length === 0 && (
          <div className='text-center text-gray-500 py-20'>
            هنوز کالکشنی اضافه نشده است.
          </div>
        )}
      </div>
    </div>
  );
};

export default CollectionsPage;
