import Link from 'next/link';
import { FaLock, FaCrown } from 'react-icons/fa';

interface AccessDeniedMessageProps {
  requiredLevel: string;
  userPlan?: string;
}

export default function AccessDeniedMessage({
  requiredLevel,
  userPlan = 'Free',
}: AccessDeniedMessageProps) {
  return (
    <div className='min-h-[60vh] flex flex-col items-center justify-center text-center px-4'>
      <div className='bg-[#191919] p-8 md:p-12 rounded-2xl border border-gray-800 max-w-lg w-full shadow-2xl relative overflow-hidden'>
        {/* Glow Effect */}
        <div className='absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-[var(--primary)] blur-[100px] opacity-20'></div>

        <div className='relative z-10 flex flex-col items-center'>
          <div className='bg-gray-800/50 p-6 rounded-full mb-6 text-yellow-500 border border-yellow-500/20'>
            <FaLock size={48} />
          </div>

          <h2 className='text-2xl md:text-3xl font-bold text-white mb-4'>
            محتوای ویژه
          </h2>

          <p className='text-gray-400 mb-8 leading-relaxed'>
            این محتوا مخصوص مشترکین{' '}
            <span className='text-white font-bold mx-1'>{requiredLevel}</span>{' '}
            است.
            <br />
            اشتراک شما:{' '}
            <span className='text-[var(--primary)] font-bold'>{userPlan}</span>
          </p>

          <Link
            href='/pricing'
            className='group relative w-full bg-gradient-to-r from-[var(--primary)] to-red-600 text-white font-bold py-4 rounded-xl transition hover:shadow-[0_0_20px_rgba(220,38,38,0.5)] overflow-hidden'
          >
            <div className='absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition duration-500'></div>
            <span className='relative flex items-center justify-center gap-2'>
              <FaCrown className='text-yellow-300' />
              ارتقای اشتراک و تماشا
            </span>
          </Link>

          <Link
            href='/'
            className='mt-6 text-gray-500 hover:text-white text-sm transition'
          >
            بازگشت به خانه
          </Link>
        </div>
      </div>
    </div>
  );
}
