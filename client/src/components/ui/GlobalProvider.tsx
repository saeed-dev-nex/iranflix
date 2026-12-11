'use client';

import { useSession, signOut } from 'next-auth/react';
import { useEffect } from 'react';
import { FavoriteProvider } from '@/hooks/useFavorites';
import { Toaster } from 'react-hot-toast';
import GlobalLoader from './GlobalLoader';
import AlertModal from './AlertModal';

export default function GlobalProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();

  useEffect(() => {
    // @ts-ignore
    if (session?.error === 'TokenExpired') {
      signOut({ callbackUrl: '/login' });
    }
  }, [session]);

  if (status === 'loading') {
    return (
      <div className='fixed inset-0 z-[9999] flex items-center justify-center bg-black'>
        <div className='flex flex-col items-center gap-4'>
          <div className='relative w-16 h-16'>
            <div className='absolute inset-0 border-4 border-[var(--primary)] rounded-full border-t-transparent animate-spin' />
            <div
              className='absolute inset-2 border-4 border-white rounded-full border-b-transparent animate-spin'
              style={{ animationDuration: '1.5s' }}
            />
          </div>
          <p className='text-white font-medium'>لطفا صبر کنید...</p>
        </div>
      </div>
    );
  }

  return (
    <FavoriteProvider>
      {children}
      <GlobalLoader />
      <AlertModal />
      <Toaster
        position='bottom-left'
        toastOptions={{
          style: {
            background: '#333',
            color: '#fff',
          },
        }}
      />
    </FavoriteProvider>
  );
}
