'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { getMySubscription } from '@/lib/api';

interface Subscription {
  plan: string;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
}

/**
 * Hook to fetch and manage user subscription data.
 * This fetches fresh subscription data from the API instead of relying on
 * the session token, which may be stale after subscription changes.
 */
export function useSubscription() {
  const { data: session } = useSession();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSubscription = useCallback(async () => {
    if (!session?.user?.accessToken) {
      setSubscription(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const res = await getMySubscription(session.user.accessToken);
      if (res.success && res.data) {
        setSubscription(res.data);
        setError(null);
      } else {
        // Default to Free if no subscription data
        setSubscription({ plan: 'Free', isActive: true });
      }
    } catch (err: any) {
      console.error('Failed to fetch subscription:', err);
      // If error, default to Free plan
      setSubscription({ plan: 'Free', isActive: true });
      setError(err.message || 'Failed to fetch subscription');
    } finally {
      setLoading(false);
    }
  }, [session?.user?.accessToken]);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  // Refetch subscription (useful after payment or subscription changes)
  const refetch = useCallback(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  // Get the user's plan, defaulting to 'Free'
  const userPlan = subscription?.plan || 'Free';

  return {
    subscription,
    userPlan,
    loading,
    error,
    refetch,
    isAuthenticated: !!session,
  };
}

export default useSubscription;
