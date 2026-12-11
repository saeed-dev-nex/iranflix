'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FaUser, FaEnvelope, FaLock, FaGoogle } from 'react-icons/fa';
import api from '@/lib/axios';
import { signIn } from 'next-auth/react';
import { useUIStore } from '@/store/uiStore';
import Cookies from 'js-cookie';

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const params = useSearchParams();

  useEffect(() => {
    const ref = params.get('ref');
    if (ref) {
      Cookies.set('referral_code', ref, { expires: 1 }); // 1 day
    }
  }, [params]);

  const { showAlert } = useUIStore();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Get referral code from URL or Cookie
      const referralCode = params.get('ref') || Cookies.get('referral_code');

      const res = await api.post('/auth/register', {
        username,
        email,
        password,
        referralCode,
      });
      if (res.data.success) {
        showAlert(
          'ثبت نام موفق',
          'ثبت نام شما با موفقیت انجام شد. لطفا ایمیل خود را تایید کنید.',
          'success',
          () => router.push(`/verify-email?email=${encodeURIComponent(email)}`)
        );
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.message || err.message || 'ثبت نام ناموفق بود';
      setError(msg);
      showAlert('خطا در ثبت نام', msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    signIn('google', { callbackUrl: '/' });
  };

  return (
    <div
      className='min-h-screen flex items-center justify-center bg-cover bg-center'
      style={{
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.6)), url('/assets/images/register-bg.jpg')`,
      }}
    >
      <div className='bg-black/80 p-8 rounded-lg w-full max-w-md border border-gray-800'>
        <h2 className='text-3xl font-bold text-white mb-6 text-center'>
          ثبت نام در Irflix
        </h2>

        {error && (
          <div className='bg-red-600/20 text-red-500 p-3 rounded mb-4 text-sm'>
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className='space-y-4'>
          <div>
            <label className='block text-gray-400 mb-1 text-sm'>
              نام کاربری
            </label>
            <div className='relative'>
              <FaUser className='absolute right-3 top-3 text-gray-500' />
              <input
                type='text'
                dir='ltr'
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition'
                placeholder='username'
                required
              />
            </div>
          </div>

          <div>
            <label className='block text-gray-400 mb-1 text-sm'>ایمیل</label>
            <div className='relative'>
              <FaEnvelope className='absolute right-3 top-3 text-gray-500' />
              <input
                type='email'
                dir='ltr'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition'
                placeholder='example@mail.com'
                required
              />
            </div>
          </div>

          <div>
            <label className='block text-gray-400 mb-1 text-sm'>رمز عبور</label>
            <div className='relative'>
              <FaLock className='absolute right-3 top-3 text-gray-500' />
              <input
                type='password'
                dir='ltr'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition'
                placeholder='******'
                required
              />
            </div>
          </div>

          <button
            type='submit'
            disabled={loading}
            className='w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300'
          >
            {loading ? 'لطفا صبر کنید...' : 'ثبت نام'}
          </button>
        </form>

        <div className='mt-4'>
          <button
            onClick={handleGoogleLogin}
            className='w-full flex items-center justify-center gap-2 bg-white text-black font-bold py-2 rounded hover:bg-gray-200 transition duration-300'
          >
            <FaGoogle />
            ثبت نام با گوگل
          </button>
        </div>

        <div className='mt-4 text-center text-sm text-gray-400'>
          <Link href='/login' className='hover:text-white transition'>
            قبلاً ثبت نام کرده‌اید؟ وارد شوید
          </Link>
        </div>
      </div>
    </div>
  );
}
