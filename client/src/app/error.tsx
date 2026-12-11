'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { FaSync, FaExclamationTriangle, FaHeadset } from 'react-icons/fa';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('System Error:', error);
  }, [error]);

  return (
    <div className='min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6 relative overflow-hidden'>
      {/* Background Cinematic Atmosphere */}
      <div className='absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#e50914]/5 rounded-full blur-[160px] pointer-events-none animate-pulse' />

      <div className='max-w-xl w-full text-center relative z-10'>
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className='w-28 h-28 bg-[#e50914]/10 border border-[#e50914]/30 text-[#e50914] rounded-[2rem] flex items-center justify-center mx-auto mb-10 shadow-[0_0_50px_rgba(229,9,20,0.1)]'
        >
          <FaExclamationTriangle size={48} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h1 className='text-4xl md:text-5xl font-black text-white mb-6 tracking-tight'>
            مشکلی پیش آمده است
          </h1>
          <p className='text-gray-400 text-lg mb-10 leading-relaxed'>
            ارتباط با سرور با اختلال مواجه شده یا خطایی در پردازش درخواست شما رخ
            داده است. جای نگرانی نیست، سیستم در حال بررسی است.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className='flex flex-col sm:flex-row items-center justify-center gap-4'
        >
          <button
            onClick={() => reset()}
            className='w-full sm:w-auto bg-[#e50914] text-white px-10 py-4 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-red-700 transition-all hover:scale-105 active:scale-95 shadow-xl shadow-red-600/30'
          >
            <FaSync size={20} />
            تلاش مجدد
          </button>

          <Link
            href='/'
            className='w-full sm:w-auto bg-white/5 backdrop-blur-md border border-white/10 text-white px-10 py-4 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-white/10 transition-all hover:scale-105 active:scale-95'
          >
            بازگشت به خانه
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className='mt-16 pt-8 border-t border-white/5 space-y-4'
        >
          <div className='flex items-center justify-center gap-4 text-sm text-gray-500'>
            <div className='flex items-center gap-2 hover:text-white transition-colors cursor-pointer'>
              <FaHeadset />
              <span>تماس با پشتیبانی</span>
            </div>
            <div className='w-1 h-1 bg-gray-700 rounded-full' />
            <div className='hover:text-white transition-colors cursor-pointer'>
              گزارش باگ
            </div>
          </div>

          {error.digest && (
            <div className='text-[10px] font-mono text-gray-600 uppercase tracking-widest'>
              Reference: {error.digest}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
