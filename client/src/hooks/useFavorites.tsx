'use client';

import {
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
} from 'react';
import {
  getMyFavorites,
  addToFavorites as addToFavApi,
  removeFromFavorites as removeFromFavApi,
} from '@/lib/api';
import { useSession } from 'next-auth/react';
import { toast } from 'react-hot-toast';
import axios from 'axios';

interface FavoriteContextType {
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string, type: 'Movie' | 'TVSeries') => Promise<void>;
  loading: boolean;
}

const FavoriteContext = createContext<FavoriteContextType | null>(null);

export const FavoriteProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { data: session } = useSession();
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch Favorites on Mount or Session Change
  const fetchFavorites = useCallback(async () => {
    if (!session || !session.user?.accessToken) {
      setFavorites([]);
      return;
    }
    try {
      setLoading(true);
      const res = await getMyFavorites(session.user.accessToken);
      if (res.success) {
        // We only store IDs for quick lookup
        const ids = res.data.map(
          (item: any) =>
            item.contentId?._id?.toString() || item.contentId?.toString()
        );
        setFavorites(ids);
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        console.warn('Favorites fetch 401 - Session might be stale');
        setFavorites([]);
      } else {
        console.error('Failed to fetch favorites', err);
      }
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  const isFavorite = useCallback(
    (id: string) => {
      return favorites.includes(id);
    },
    [favorites]
  );

  const toggleFavorite = async (id: string, type: 'Movie' | 'TVSeries') => {
    if (!session) {
      alert('لطفا ابتدا وارد حساب کاربری خود شوید.');
      return;
    }

    const optimisticFavorites = [...favorites];
    const isFav = favorites.includes(id);

    // Optimistic Update
    if (isFav) {
      setFavorites((prev) => prev.filter((fid) => fid !== id));
    } else {
      setFavorites((prev) => [...prev, id]);
    }

    try {
      if (isFav) {
        await removeFromFavApi(id, session.user.accessToken);
        toast.success('از لیست علاقه‌مندی‌ها حذف شد');
      } else {
        await addToFavApi(id, type, session.user.accessToken);
        toast.success('به لیست علاقه‌مندی‌ها اضافه شد');
      }
    } catch (err) {
      // Revert if error
      console.error(err);
      toast.error('عملیات با خطا مواجه شد');
      setFavorites(optimisticFavorites);
    }
  };

  return (
    <FavoriteContext.Provider
      value={{ favorites, isFavorite, toggleFavorite, loading }}
    >
      {children}
    </FavoriteContext.Provider>
  );
};

export const useFavorites = () => {
  const context = useContext(FavoriteContext);
  if (!context) {
    throw new Error('useFavorites must be used within a FavoriteProvider');
  }
  return context;
};
