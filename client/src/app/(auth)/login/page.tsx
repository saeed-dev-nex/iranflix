'use client';

import { useState, useEffect } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FaGoogle, FaEnvelope, FaLock, FaMobileAlt } from 'react-icons/fa';
import api from '@/lib/axios';
import { useUIStore } from '@/store/uiStore';

export default function LoginPage() {
  const router = useRouter();
  const [isOtp, setIsOtp] = useState(false);
  const [email, setEmail] = useState('');
  const params = useSearchParams();

  useEffect(() => {
    if (params.get('error') === 'GoogleAuthFailed') {
      setError(
        'ورود با گوگل ناموفق بود. لطفا دوباره تلاش کنید یا با ایمیل وارد شوید.'
      );
    }
    const ref = params.get('ref');
    if (ref) {
      document.cookie = `referral_code=${ref}; path=/; max-age=86400`; // 1 day
    }
  }, [params]);
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const { showAlert } = useUIStore();
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (otpSent && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else if (timer === 0) {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [otpSent, timer]);

  const handleResendOtp = async () => {
    try {
      setLoading(true);
      await api.post('/auth/request-otp', { email });
      setTimer(60);
      setCanResend(false);
      showAlert(
        'کد تایید ارسال شد',
        'کد تایید جدید به ایمیل شما ارسال شد.',
        'success'
      );
    } catch (err: any) {
      showAlert('خطا', err.message || 'خطا در ارسال مجدد کد', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isOtp) {
        if (!otpSent) {
          // Request OTP
          await api.post('/auth/request-otp', { email });
          setOtpSent(true);
          setTimer(60);
          setCanResend(false);
          showAlert(
            'کد تایید ارسال شد',
            'کد تایید به ایمیل شما ارسال شد.',
            'success'
          );
          setLoading(false);
          return;
        }
        // Verify OTP
        const res = await signIn('credentials', {
          redirect: false,
          email,
          otp,
          type: 'otp',
        });
        if (res?.error) throw new Error(res.error);
      } else {
        // Email/Password Login
        const res = await signIn('credentials', {
          redirect: false,
          email,
          password,
          type: 'login',
        });
        if (res?.error) throw new Error(res.error);
      }
      router.push('/');
    } catch (err: any) {
      const msg = err.message || 'ورود ناموفق بود';
      setError(msg); // Keep inline error for fallback
      showAlert('خطا در ورود', msg, 'error');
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
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.6)), url('/assets/images/login-bg.jpg')`,
      }}
    >
      <div className='bg-black/80 p-8 rounded-lg w-full max-w-md border border-gray-800'>
        <h2 className='text-3xl font-bold text-white mb-6 text-center'>
          ورود به حساب کاربری
        </h2>

        {error && (
          <div className='bg-red-600/20 text-red-500 p-3 rounded mb-4 text-sm'>
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className='space-y-4'>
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

          {!isOtp && (
            <div>
              <label className='block text-gray-400 mb-1 text-sm'>
                رمز عبور
              </label>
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
          )}

          {isOtp && otpSent && (
            <div>
              <label className='block text-gray-400 mb-1 text-sm'>
                کد تایید
              </label>
              <div className='relative'>
                <FaMobileAlt className='absolute right-3 top-3 text-gray-500' />
                <input
                  type='text'
                  dir='ltr'
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition'
                  placeholder='123456'
                  required
                />
              </div>
              <div className='mt-2 text-xs flex justify-between items-center text-gray-400'>
                {canResend ? (
                  <button
                    type='button'
                    onClick={handleResendOtp}
                    className='text-[var(--primary)] hover:text-white transition'
                  >
                    ارسال مجدد کد
                  </button>
                ) : (
                  <span>
                    ارسال مجدد تا {Math.floor(timer / 60)}:
                    {(timer % 60).toString().padStart(2, '0')} دیگر
                  </span>
                )}
              </div>
            </div>
          )}

          <button
            type='submit'
            disabled={loading}
            className='w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300'
          >
            {loading
              ? 'لطفا صبر کنید...'
              : isOtp
              ? otpSent
                ? 'ورود'
                : 'ارسال کد تایید'
              : 'ورود'}
          </button>
        </form>

        <div className='mt-4 flex items-center justify-between text-sm text-gray-400'>
          <button
            type='button'
            onClick={() => {
              setIsOtp(!isOtp);
              setOtpSent(false);
              setError('');
            }}
            className='hover:text-white transition'
          >
            {isOtp ? 'ورود با رمز عبور' : 'ورود با کد تایید'}
          </button>
          <Link href='/forgot-password' className='hover:text-white transition'>
            فراموشی رمز عبور؟
          </Link>
        </div>

        <div className='mt-2 text-center text-sm text-gray-400'>
          <Link href='/register' className='hover:text-white transition'>
            ثبت نام نکرده‌اید؟
          </Link>
        </div>

        <div className='mt-6'>
          <div className='relative'>
            <div className='absolute inset-0 flex items-center'>
              <div className='w-full border-t border-gray-700'></div>
            </div>
            <div className='relative flex justify-center text-sm'>
              <span className='px-2 bg-black/80 text-gray-500'>یا</span>
            </div>
          </div>

          <button
            onClick={handleGoogleLogin}
            className='mt-4 w-full flex items-center justify-center gap-2 bg-white text-black font-bold py-2 rounded hover:bg-gray-200 transition duration-300'
          >
            <FaGoogle className='text-red-600' />
            ورود با گوگل
          </button>
        </div>
      </div>
    </div>
  );
}
