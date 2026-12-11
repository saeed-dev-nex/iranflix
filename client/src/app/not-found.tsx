'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { FaHome, FaSearch, FaArrowRight } from 'react-icons/fa';

export default function NotFound() {
  return (
    <div className='min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6 overflow-hidden relative'>
      {/* Background Cinematic Elements */}
      <div className='absolute top-1/4 left-1/4 w-96 h-96 bg-red-600/10 rounded-full blur-[120px] animate-pulse' />
      <div className='absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-[120px] animate-pulse delay-700' />

      <div className='max-w-2xl w-full text-center relative z-10'>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <h1 className='text-[150px] md:text-[200px] font-black leading-none tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-white/10'>
            404
          </h1>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.8 }}
          className='-mt-4 md:-mt-8'
        >
          <h2 className='text-2xl md:text-4xl font-bold text-white mb-4'>
            مسیر را گم کرده‌اید؟
          </h2>
          <p className='text-gray-400 text-lg mb-10 max-w-md mx-auto'>
            متأسفانه صفحه‌ای که به دنبال آن هستید وجود ندارد یا به بخش دیگری
            منتقل شده است.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.6 }}
          className='flex flex-wrap items-center justify-center gap-4'
        >
          <Link
            href='/'
            className='bg-[#e50914] text-white px-8 py-4 rounded-xl font-bold flex items-center gap-3 hover:bg-red-700 transition-all hover:scale-105 active:scale-95 shadow-lg shadow-red-600/20'
          >
            <FaHome size={20} />
            برگشت به خانه
          </Link>

          <button
            onClick={() => window.history.back()}
            className='bg-white/5 backdrop-blur-md border border-white/10 text-white px-8 py-4 rounded-xl font-bold flex items-center gap-3 hover:bg-white/10 transition-all hover:scale-105 active:scale-95'
          >
            صفحه قبلی
            <FaArrowRight size={18} className='rotate-180' />
          </button>
        </motion.div>

        {/* Floating movie icons decoration */}
        <div className='absolute -top-20 -left-20 pointer-events-none opacity-20'>
          <div className='w-40 h-56 border-2 border-white/20 rounded-2xl rotate-12' />
        </div>
        <div className='absolute -bottom-20 -right-20 pointer-events-none opacity-10'>
          <div className='w-40 h-56 bg-white/20 rounded-2xl -rotate-12' />
        </div>
      </div>

      {/* Grid Pattern */}
      <div className="absolute inset-0 z-0 bg-[url('https://www.transparenttextures.com/patterns/black-linen.png')] opacity-30 pointer-events-none" />
    </div>
  );
}
