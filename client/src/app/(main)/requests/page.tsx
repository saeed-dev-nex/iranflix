'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FaFilm,
  FaPlus,
  FaHistory,
  FaLink,
  FaCheckCircle,
  FaClock,
  FaTimesCircle,
  FaSpinner,
  FaTv,
  FaExclamationTriangle,
} from 'react-icons/fa';
import { createRequest, getMyRequests, getMySubscription } from '@/lib/api';
import { Subscription } from '@/types';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface UserRequest {
  _id: string;
  title: string;
  type: 'Movie' | 'Series';
  imdbLink?: string;
  status: 'pending' | 'in-progress' | 'done' | 'rejected';
  adminResponse?: string;
  createdAt: string;
}

const RequestPage = () => {
  const { data: session, status } = useSession();
  const [requests, setRequests] = useState<UserRequest[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'Movie' | 'Series'>('Movie');
  const [imdbLink, setImdbLink] = useState('');

  const userPlan = subscription?.plan || session?.user?.subscription?.plan;
  const isEligible =
    userPlan?.toLowerCase() === 'gold' || userPlan?.toLowerCase() === 'diamond';

  useEffect(() => {
    const init = async () => {
      if (status === 'authenticated') {
        await fetchSubscription();
      } else if (status === 'unauthenticated') {
        setIsLoading(false);
      }
    };
    init();
  }, [status]);

  useEffect(() => {
    if (isEligible) {
      fetchRequests();
    }
  }, [isEligible]);

  const fetchSubscription = async () => {
    if (session?.user?.accessToken) {
      try {
        const res = await getMySubscription(session.user.accessToken);
        if (res.success && res.data) {
          setSubscription(res.data);
        }
      } catch (error) {
        console.error('Failed to fetch subscription', error);
      } finally {
        if (!isEligible) setIsLoading(false);
      }
    }
  };

  const fetchRequests = async () => {
    try {
      setIsLoading(true);
      const res = await getMyRequests(session?.user?.accessToken);
      if (res.success) {
        setRequests(res.data);
      }
    } catch (error) {
      console.error('Failed to fetch requests', error);
      toast.error('خطا در دریافت لیست درخواست‌ها');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      return toast.error('لطفا نام فیلم یا سریال را وارد کنید');
    }

    try {
      setIsSubmitting(true);
      const res = await createRequest(
        { title, type, imdbLink },
        session?.user?.accessToken
      );
      if (res.success) {
        toast.success('درخواست شما با موفقیت ثبت شد');
        setTitle('');
        setImdbLink('');
        setShowForm(false);
        fetchRequests();
      }
    } catch (error) {
      console.error('Failed to submit request', error);
      toast.error('خطا در ثبت درخواست');
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusIcons = {
    pending: <FaClock className='text-yellow-500' />,
    'in-progress': <FaSpinner className='text-blue-500 animate-spin' />,
    done: <FaCheckCircle className='text-green-500' />,
    rejected: <FaTimesCircle className='text-red-500' />,
  };

  const statusText = {
    pending: 'در انتظار بررسی',
    'in-progress': 'در حال آماده‌سازی',
    done: 'تکمیل شده',
    rejected: 'رد شده',
  };

  if (status === 'loading' || isLoading) {
    return (
      <div className='min-h-screen flex items-center justify-center bg-[#0a0a0a]'>
        <FaSpinner size={40} className='text-[#e50914] animate-spin' />
      </div>
    );
  }

  if (!isEligible) {
    return (
      <div className='min-h-screen bg-[#0a0a0a] pt-32 px-6 flex flex-col items-center text-center'>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className='max-w-md bg-white/5 border border-white/10 p-10 rounded-3xl backdrop-blur-xl'
        >
          <div className='w-20 h-20 bg-yellow-500/10 text-yellow-500 rounded-2xl flex items-center justify-center mx-auto mb-6'>
            <FaExclamationTriangle size={40} />
          </div>
          <h1 className='text-2xl font-bold text-white mb-4'>دسترسی محدود</h1>
          <p className='text-gray-400 mb-8 leading-relaxed'>
            بخش درخواست فیلم و سریال تنها برای کاربرانی با اشتراک{' '}
            <span className='text-yellow-500 font-bold'>طلایی</span> یا{' '}
            <span className='text-[#00ffff] font-bold'>الماس</span> در دسترس
            است. با ارتقای اشتراک خود می‌توانید از این قابلیت استفاده کنید.
          </p>
          <Link
            href='/pricing'
            className='inline-flex bg-[#e50914] text-white px-8 py-3 rounded-xl font-bold hover:bg-red-700 transition-all hover:scale-105 active:scale-95'
          >
            مشاهده پلن‌های اشتراک
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-[#0a0a0a] pt-32 pb-20 px-4 md:px-8'>
      <div className='max-w-5xl mx-auto'>
        {/* Header Section */}
        <div className='flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12'>
          <div>
            <h1 className='text-3xl md:text-4xl font-black text-white mb-2'>
              درخواست فیلم و سریال
            </h1>
            <p className='text-gray-500'>
              فیلم یا سریالی که در سایت نیست را درخواست دهید تا برای شما قرار
              دهیم.
            </p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className='bg-[#e50914] text-white px-8 py-4 rounded-2xl font-bold flex items-center gap-3 hover:bg-red-700 transition-all shadow-lg shadow-red-600/20 active:scale-95'
          >
            <FaPlus />
            {showForm ? 'بستن فرم' : 'ثبت درخواست جدید'}
          </button>
        </div>

        {/* Form Section */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className='overflow-hidden mb-12'
            >
              <form
                onSubmit={handleSubmit}
                className='bg-white/5 border border-white/10 p-8 rounded-3xl backdrop-blur-md'
              >
                <div className='grid grid-cols-1 md:grid-cols-2 gap-6 mb-8'>
                  <div className='space-y-2'>
                    <label className='text-gray-400 text-sm font-medium mr-1'>
                      نام اثر (فارسی یا انگلیسی)
                    </label>
                    <div className='relative'>
                      <FaFilm className='absolute right-4 top-1/2 -translate-y-1/2 text-gray-500' />
                      <input
                        type='text'
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder='مثال: Inception'
                        className='w-full bg-[#0a0a0a] border border-white/10 rounded-xl py-4 pr-12 pl-4 text-white focus:border-[#e50914] outline-none transition-colors'
                      />
                    </div>
                  </div>
                  <div className='space-y-2'>
                    <label className='text-gray-400 text-sm font-medium mr-1'>
                      نوع اثر
                    </label>
                    <div className='flex gap-2'>
                      <button
                        type='button'
                        onClick={() => setType('Movie')}
                        className={`flex-1 py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all border ${
                          type === 'Movie'
                            ? 'bg-[#e50914] border-[#e50914] text-white'
                            : 'bg-[#0a0a0a] border-white/10 text-gray-500 hover:border-white/20'
                        }`}
                      >
                        <FaFilm />
                        فیلم سینمایی
                      </button>
                      <button
                        type='button'
                        onClick={() => setType('Series')}
                        className={`flex-1 py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all border ${
                          type === 'Series'
                            ? 'bg-[#e50914] border-[#e50914] text-white'
                            : 'bg-[#0a0a0a] border-white/10 text-gray-500 hover:border-white/20'
                        }`}
                      >
                        <FaTv />
                        سریال
                      </button>
                    </div>
                  </div>
                  <div className='md:col-span-2 space-y-2'>
                    <label className='text-gray-400 text-sm font-medium mr-1'>
                      لینک IMDb (اختیاری)
                    </label>
                    <div className='relative'>
                      <FaLink className='absolute right-4 top-1/2 -translate-y-1/2 text-gray-500' />
                      <input
                        type='url'
                        value={imdbLink}
                        onChange={(e) => setImdbLink(e.target.value)}
                        placeholder='https://www.imdb.com/title/...'
                        className='w-full bg-[#0a0a0a] border border-white/10 rounded-xl py-4 pr-12 pl-4 text-white focus:border-[#e50914] outline-none transition-colors'
                      />
                    </div>
                  </div>
                </div>
                <button
                  type='submit'
                  disabled={isSubmitting}
                  className='w-full bg-white text-black py-4 rounded-xl font-black hover:bg-gray-200 transition-all flex items-center justify-center gap-3 disabled:opacity-50'
                >
                  {isSubmitting ? (
                    <>
                      <FaSpinner className='animate-spin' /> در حال ارسال...
                    </>
                  ) : (
                    'ارسال نهایی درخواست'
                  )}
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Requests List Section */}
        <div className='space-y-6'>
          <div className='flex items-center gap-3 mb-4'>
            <FaHistory className='text-[#e50914]' />
            <h2 className='text-xl font-bold text-white'>
              تاریخچه درخواست‌های شما
            </h2>
          </div>

          {requests.length === 0 ? (
            <div className='bg-white/5 border border-white/10 border-dashed p-20 rounded-3xl text-center'>
              <div className='w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4'>
                <FaHistory className='text-gray-600' size={24} />
              </div>
              <p className='text-gray-500 font-medium'>
                هنوز هیچ درخواستی ثبت نکرده‌اید.
              </p>
            </div>
          ) : (
            <div className='grid grid-cols-1 gap-4'>
              {requests.map((req) => (
                <motion.div
                  key={req._id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className='bg-white/5 border border-white/10 p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 group hover:bg-white/10 transition-all'
                >
                  <div className='flex items-center gap-4'>
                    <div className='w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center text-gray-400 group-hover:text-[#e50914] transition-colors'>
                      {req.type === 'Movie' ? (
                        <FaFilm size={20} />
                      ) : (
                        <FaTv size={20} />
                      )}
                    </div>
                    <div>
                      <h3 className='text-lg font-bold text-white mb-1'>
                        {req.title}
                      </h3>
                      <div className='flex items-center gap-3 text-sm'>
                        <span className='text-gray-500'>
                          {new Date(req.createdAt).toLocaleDateString('fa-IR')}
                        </span>
                        <div className='w-1 h-1 bg-gray-700 rounded-full' />
                        <span className='text-gray-500'>
                          {req.type === 'Movie' ? 'سینمایی' : 'سریال'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className='flex flex-wrap items-center gap-4'>
                    {req.imdbLink && (
                      <a
                        href={req.imdbLink}
                        target='_blank'
                        rel='noreferrer'
                        className='p-3 bg-white/5 text-gray-500 hover:text-white hover:bg-white/10 rounded-lg transition-all'
                        title='مشاهده در IMDb'
                      >
                        <FaLink size={14} />
                      </a>
                    )}

                    <div
                      className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold bg-white/5 ${
                        req.status === 'done'
                          ? 'text-green-500 bg-green-500/10'
                          : req.status === 'rejected'
                          ? 'text-red-500 bg-red-500/10'
                          : req.status === 'in-progress'
                          ? 'text-blue-500 bg-blue-500/10'
                          : 'text-yellow-500 bg-yellow-500/10'
                      }`}
                    >
                      {statusIcons[req.status]}
                      {statusText[req.status]}
                    </div>
                  </div>

                  {req.adminResponse && (
                    <div className='w-full mt-4 p-4 bg-white/5 rounded-2xl border-r-4 border-[#e50914] flex flex-col gap-1'>
                      <span className='text-[10px] text-gray-500 uppercase font-black tracking-widest'>
                        پاسخ ادمین
                      </span>
                      <p className='text-sm text-gray-300 leading-relaxed font-medium'>
                        {req.adminResponse}
                      </p>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RequestPage;
