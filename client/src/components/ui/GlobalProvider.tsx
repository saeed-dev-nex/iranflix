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
    if (session?.error === 'TokenExpired') {
      signOut({ callbackUrl: '/login' });
    }
    // H8: backend Google exchange failed — end the half-authenticated
    // session and surface the error on the login page.
    if (session?.error === 'GoogleAuthFailed') {
      signOut({ callbackUrl: '/login?error=GoogleAuthFailed' });
    }
  }, [session]);

  // H6 (partial): never block the whole app (incl. public/SSR pages)
  // behind a session-loading spinner. Children render immediately;
  // session-dependent UI resolves on its own. `status` is intentionally
  // not used to gate rendering.
  void status;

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
