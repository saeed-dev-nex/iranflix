'use client';

import { useState, useEffect } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FaGoogle, FaEnvelope, FaLock, FaMobileAlt } from 'react-icons/fa';
import api from '@/lib/axios';
import { useUIStore } from '@/store/uiStore';
import {
  captureReferralCode,
  faErrorMessage,
  isValidEmail,
  isValidIranianMobile,
  normalizeDigits,
  safeCallbackUrl,
} from '../_shared';

export default function LoginPage() {
  const router = useRouter();
  const [isOtp, setIsOtp] = useState(false);
  // OTP identifier: email, or Iranian mobile (code arrives in the Bale bot).
  const [otpVia, setOtpVia] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const params = useSearchParams();

  // M1: post-login destination, validated as a same-origin relative path.
  const callbackUrl = safeCallbackUrl(params.get('callbackUrl'));

  useEffect(() => {
    if (params.get('error') === 'GoogleAuthFailed') {
      setError(
        'ورود با گوگل ناموفق بود. لطفا دوباره تلاش کنید یا با ایمیل وارد شوید.'
      );
    }
    captureReferralCode(params.get('ref'));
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

  const otpViaPhone = isOtp && otpVia === 'phone';

  const requestOtp = () =>
    otpViaPhone
      ? api.post('/auth/request-otp', { phoneNumber, channel: 'bale' })
      : api.post('/auth/request-otp', { email });

  const otpSentMessage = otpViaPhone
    ? 'کد تایید در ربات بله برای شما ارسال شد.'
    : 'کد تایید به ایمیل شما ارسال شد.';

  const handleResendOtp = async () => {
    try {
      setLoading(true);
      await requestOtp();
      setTimer(60);
      setCanResend(false);
      showAlert('کد تایید ارسال شد', otpSentMessage, 'success');
    } catch (err: unknown) {
      setError(faErrorMessage(err, 'خطا در ارسال مجدد کد تایید.'));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (otpViaPhone) {
      if (!isValidIranianMobile(phoneNumber)) {
        setError('لطفا شماره موبایل معتبر وارد کنید (مثال: 09123456789).');
        return;
      }
    } else if (!isValidEmail(email)) {
      setError('لطفا یک ایمیل معتبر وارد کنید.');
      return;
    }
    if (!isOtp && !password) {
      setError('لطفا رمز عبور را وارد کنید.');
      return;
    }
    if (isOtp && otpSent && !/^\d{4,8}$/.test(otp)) {
      setError('کد تایید باید فقط شامل رقم باشد.');
      return;
    }

    setLoading(true);

    try {
      if (isOtp) {
        if (!otpSent) {
          // Request OTP
          await requestOtp();
          setOtpSent(true);
          setTimer(60);
          setCanResend(false);
          showAlert('کد تایید ارسال شد', otpSentMessage, 'success');
          setLoading(false);
          return;
        }
        // Verify OTP (next-auth forwards phoneNumber to /auth/verify-otp)
        const res = await signIn('credentials', {
          redirect: false,
          ...(otpViaPhone ? { phoneNumber } : { email }),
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
      router.push(callbackUrl);
    } catch (err: unknown) {
      // Inline error only — the same failure is not also shown in a modal.
      setError(
        faErrorMessage(
          err,
          isOtp
            ? 'کد تایید نادرست یا منقضی شده است.'
            : 'ورود ناموفق بود. ایمیل یا رمز عبور را بررسی کنید.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    signIn('google', { callbackUrl });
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

        <form onSubmit={handleLogin} noValidate className='space-y-4'>
          {isOtp && (
            <div className='flex rounded border border-gray-700 overflow-hidden'>
              {(
                [
                  { value: 'email', label: 'ایمیل' },
                  { value: 'phone', label: 'شماره موبایل (بله)' },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type='button'
                  disabled={loading}
                  onClick={() => {
                    setOtpVia(option.value);
                    setOtpSent(false);
                    setOtp('');
                    setError('');
                  }}
                  className={`flex-1 py-2 text-sm transition disabled:opacity-50 ${
                    otpVia === option.value
                      ? 'bg-[var(--primary)] text-white font-bold'
                      : 'bg-[#141414] text-gray-400 hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {otpViaPhone ? (
            <div>
              <label className='block text-gray-400 mb-1 text-sm'>
                شماره موبایل
              </label>
              <div className='relative'>
                <FaMobileAlt className='absolute right-3 top-3 text-gray-500' />
                <input
                  type='tel'
                  name='phoneNumber'
                  autoComplete='tel'
                  inputMode='numeric'
                  maxLength={11}
                  dir='ltr'
                  value={phoneNumber}
                  onChange={(e) =>
                    setPhoneNumber(
                      normalizeDigits(e.target.value).replace(/\D/g, '')
                    )
                  }
                  disabled={loading || otpSent}
                  className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50'
                  placeholder='09123456789'
                  required
                />
              </div>
              <p className='text-xs text-gray-500 mt-2'>
                کد تایید در ربات بله ارسال می‌شود؛ برای این روش باید قبلاً در
                پروفایل، بله را به حساب خود متصل کرده باشید.
              </p>
            </div>
          ) : (
            <div>
              <label className='block text-gray-400 mb-1 text-sm'>ایمیل</label>
              <div className='relative'>
                <FaEnvelope className='absolute right-3 top-3 text-gray-500' />
                <input
                  type='email'
                  name='email'
                  autoComplete='email'
                  dir='ltr'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading || (isOtp && otpSent)}
                  className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50'
                  placeholder='example@mail.com'
                  required
                />
              </div>
            </div>
          )}

          {!isOtp && (
            <div>
              <label className='block text-gray-400 mb-1 text-sm'>
                رمز عبور
              </label>
              <div className='relative'>
                <FaLock className='absolute right-3 top-3 text-gray-500' />
                <input
                  type='password'
                  name='password'
                  autoComplete='current-password'
                  dir='ltr'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50'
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
                  name='otp'
                  autoComplete='one-time-code'
                  inputMode='numeric'
                  pattern='[0-9]*'
                  maxLength={8}
                  dir='ltr'
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, ''))
                  }
                  disabled={loading}
                  className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50'
                  placeholder='123456'
                  required
                />
              </div>
              <div className='mt-2 text-xs flex justify-between items-center text-gray-400'>
                {canResend ? (
                  <button
                    type='button'
                    onClick={handleResendOtp}
                    disabled={loading}
                    className='text-[var(--primary)] hover:text-white transition disabled:opacity-50'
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
            className='w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300 disabled:opacity-50'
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
            disabled={loading}
            onClick={() => {
              setIsOtp(!isOtp);
              setOtpSent(false);
              setOtp('');
              setError('');
            }}
            className='hover:text-white transition disabled:opacity-50'
          >
            {isOtp ? 'ورود با رمز عبور' : 'ورود با کد تایید'}
          </button>
          <Link href='/forgot-password' className='hover:text-white transition'>
            فراموشی رمز عبور؟
          </Link>
        </div>

        <div className='mt-2 text-center text-sm text-gray-400'>
          <Link
            href={
              callbackUrl === '/'
                ? '/register'
                : `/register?callbackUrl=${encodeURIComponent(callbackUrl)}`
            }
            className='hover:text-white transition'
          >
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
            type='button'
            onClick={handleGoogleLogin}
            disabled={loading}
            className='mt-4 w-full flex items-center justify-center gap-2 bg-white text-black font-bold py-2 rounded hover:bg-gray-200 transition duration-300 disabled:opacity-50'
          >
            <FaGoogle className='text-red-600' />
            ورود با گوگل
          </button>
        </div>
      </div>
    </div>
  );
}
