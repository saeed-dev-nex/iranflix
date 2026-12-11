'use client';

import { motion } from 'framer-motion';

export default function Loading() {
  return (
    <div className='fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#0a0a0a] overflow-hidden'>
      {/* Dynamic Background */}
      <div className='absolute inset-0 z-0'>
        <div className='absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-red-600/5 rounded-full blur-[120px]' />
        <div className='absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/5 rounded-full blur-[120px]' />
      </div>

      <div className='relative z-10 flex flex-col items-center'>
        {/* Animated Brand Logo / Loader */}
        <div className='relative w-32 h-32 mb-8'>
          {/* Outer Ring */}
          <motion.div
            className='absolute inset-0 border-2 border-white/10 rounded-full'
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />

          {/* Spinning Gradient Ring */}
          <motion.div
            className='absolute inset-0 border-t-2 border-r-2 border-[#e50914] rounded-full'
            animate={{ rotate: 360 }}
            transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
          />

          {/* Inner Pulsing Dot */}
          <div className='absolute inset-0 flex items-center justify-center'>
            <motion.div
              className='w-12 h-1 bg-[#e50914] rounded-full shadow-[0_0_15px_rgba(229,9,20,0.8)]'
              animate={{
                scale: [1, 1.5, 1],
                opacity: [0.5, 1, 0.5],
              }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
          </div>
        </div>

        {/* Text Animation */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className='flex flex-col items-center gap-2'
        >
          <span className='text-white text-2xl font-black tracking-[0.2em] uppercase bg-gradient-to-r from-white to-gray-500 bg-clip-text text-transparent'>
            IRFLIX
          </span>
          <div className='flex items-center gap-2'>
            <div className='flex gap-1'>
              <motion.div
                className='w-1 h-1 bg-red-500 rounded-full'
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 1, repeat: Infinity, delay: 0 }}
              />
              <motion.div
                className='w-1 h-1 bg-red-500 rounded-full'
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 1, repeat: Infinity, delay: 0.2 }}
              />
              <motion.div
                className='w-1 h-1 bg-red-500 rounded-full'
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 1, repeat: Infinity, delay: 0.4 }}
              />
            </div>
            <span className='text-gray-500 text-sm font-medium'>
              در حال آماده‌سازی محتوا
            </span>
          </div>
        </motion.div>
      </div>

      {/* Screen Shine Effect */}
      <motion.div
        className='absolute inset-0 pointer-events-none'
        animate={{
          background: [
            'linear-gradient(110deg, transparent 0%, transparent 40%, rgba(255,255,255,0.03) 50%, transparent 60%, transparent 100%)',
            'linear-gradient(110deg, transparent 100%, transparent 100%, rgba(255,255,255,0.03) 100%, transparent 100%, transparent 100%)',
          ],
          backgroundPosition: ['-100% 0', '200% 0'],
        }}
        transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
      />
    </div>
  );
}
