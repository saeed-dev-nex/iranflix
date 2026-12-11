'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import PageRenderer from './PageRenderer';
import { getWidgets } from '@/lib/api';

interface Widget {
  id?: string;
  type: string;
  title?: string;
  data?: unknown;
  settings?: Record<string, unknown>;
}

interface HomePageClientProps {
  initialWidgets: Widget[];
}

/**
 * HomePageClient Component
 *
 * This component handles client-side widget fetching for authenticated users.
 * Smart Widget (AI recommendations) requires authentication to display personalized content.
 * Initial widgets are passed from server-side rendering for fast initial load,
 * then re-fetched with auth token for personalized content.
 */
const HomePageClient: React.FC<HomePageClientProps> = ({ initialWidgets }) => {
  const { data: session, status } = useSession();
  const [widgets, setWidgets] = useState<Widget[]>(initialWidgets);
  const [hasFetchedWithAuth, setHasFetchedWithAuth] = useState(false);

  useEffect(() => {
    // Re-fetch widgets with auth token when user is authenticated
    const fetchAuthenticatedWidgets = async () => {
      if (
        status === 'authenticated' &&
        session?.user?.accessToken &&
        !hasFetchedWithAuth
      ) {
        try {
          const response = await getWidgets(session.user.accessToken);
          if (response?.success && response.data) {
            setWidgets(response.data);
          }
          setHasFetchedWithAuth(true);
        } catch (error) {
          console.error('Error fetching authenticated widgets:', error);
        }
      }
    };

    fetchAuthenticatedWidgets();
  }, [status, session, hasFetchedWithAuth]);

  return <PageRenderer layout={widgets || []} />;
};

export default HomePageClient;
