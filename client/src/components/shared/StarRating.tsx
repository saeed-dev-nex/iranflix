'use client';

import React, { useState, useEffect } from 'react';
import { FaStar } from 'react-icons/fa';
import { useSession } from 'next-auth/react';
import { toast } from 'react-hot-toast';
import api from '@/lib/axios';

interface StarRatingProps {
  contentId: string;
  contentType: 'Movie' | 'tvSeries';
  initialRating?: number;
  onRatingUpdate?: (newRating: number, newCount?: number) => void;
  readOnly?: boolean;
}

const StarRating: React.FC<StarRatingProps> = ({
  contentId,
  contentType,
  initialRating = 0,
  onRatingUpdate,
  readOnly = false,
}) => {
  const { data: session } = useSession();
  const [rating, setRating] = useState(initialRating);
  const [hover, setHover] = useState(0);
  const [loading, setLoading] = useState(false);
  const [userRating, setUserRating] = useState(0);

  useEffect(() => {
    if (session?.user && !readOnly) {
      fetchUserRating();
    }
  }, [session, contentId]);

  const fetchUserRating = async () => {
    try {
      // @ts-ignore
      const token = session?.user?.accessToken;
      if (!token) return;

      const { data } = await api.get(`/ratings/user`, {
        params: { contentId, contentType },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success && data.rating) {
        setUserRating(data.rating);
        setRating(data.rating);
      }
    } catch (err) {
      console.error('Error fetching user rating', err);
    }
  };

  const submitRating = async (value: number) => {
    if (!session) {
      toast.error('لطفا برای ثبت امتیاز وارد شوید');
      return;
    }

    setLoading(true);
    try {
      // @ts-ignore
      const token = session?.user?.accessToken;

      const { data } = await api.post(
        '/ratings',
        {
          contentId,
          contentType,
          rating: value,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (data.success) {
        setRating(value);
        setUserRating(value);
        toast.success('امتیاز شما ثبت شد');
        if (onRatingUpdate) onRatingUpdate(data.avg, data.count);
      } else {
        toast.error('خطا در ثبت امتیاز');
      }
    } catch (err) {
      toast.error('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='flex flex-col items-center gap-2 bg-white/5 p-4 rounded-xl border border-white/10'>
      <h3 className='text-white font-medium mb-1'>
        {readOnly ? 'امتیاز کاربران' : 'امتیاز شما'}
      </h3>
      <div className='flex gap-1' dir='ltr'>
        {[...Array(5)].map((_, index) => {
          const ratingValue = index + 1;

          return (
            <label key={index} className='cursor-pointer'>
              <input
                type='radio'
                name='rating'
                className='hidden'
                value={ratingValue}
                onClick={() =>
                  !readOnly && !loading && submitRating(ratingValue)
                }
              />
              <FaStar
                className='transition-colors duration-200'
                size={24}
                color={ratingValue <= (hover || rating) ? '#ffc107' : '#4b5563'}
                onMouseEnter={() => !readOnly && setHover(ratingValue)}
                onMouseLeave={() => !readOnly && setHover(0)}
              />
            </label>
          );
        })}
      </div>
      {userRating > 0 && !readOnly && (
        <span className='text-xs text-gray-400'>
          امتیاز ثبت شده: {userRating}
        </span>
      )}
      {loading && <span className='text-xs text-gray-400'>در حال ثبت...</span>}
    </div>
  );
};

export default StarRating;
