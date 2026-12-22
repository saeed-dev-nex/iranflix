'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FaUser, FaEnvelope, FaLock, FaGoogle } from 'react-icons/fa';
import api from '@/lib/axios';
import { signIn } from 'next-auth/react';
import { useUIStore } from '@/store/uiStore';
import { storeBaleDeepLink } from '@/components/bale/BaleLinkModal';
import {
  captureReferralCode,
  faErrorMessage,
  getReferralCode,
  isValidEmail,
  MIN_PASSWORD_LENGTH,
  passwordStrength,
  safeCallbackUrl,
  USERNAME_PATTERN,
} from '../_shared';

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const params = useSearchParams();

  const callbackUrl = safeCallbackUrl(params.get('callbackUrl'));

  useEffect(() => {
    captureReferralCode(params.get('ref'));
  }, [params]);

  const { showAlert } = useUIStore();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!USERNAME_PATTERN.test(username)) {
      setError(
        'نام کاربری باید ۳ تا ۳۰ کاراکتر و شامل حروف انگلیسی، رقم، نقطه، خط تیره یا زیرخط باشد و با حرف یا رقم شروع شود.'
      );
      return;
    }
    if (!isValidEmail(email)) {
      setError('لطفا یک ایمیل معتبر وارد کنید.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError('رمز عبور باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (password !== confirmPassword) {
      setError('رمز عبور و تکرار آن مطابقت ندارند.');
      return;
    }

    setLoading(true);

    try {
      // Validated referral code from the URL param or the captured cookie.
      const referralCode = getReferralCode(params.get('ref'));

      const res = await api.post('/auth/register', {
        username,
        email,
        password,
        referralCode,
      });
      if (res.data.success) {
        // Verification page QR modal («تأیید از طریق بله»).
        if (res.data.baleDeepLink) {
          storeBaleDeepLink(
            email,
            res.data.baleDeepLink,
            res.data.baleLinkExpiresInMinutes
          );
        }
        showAlert(
          'ثبت نام موفق',
          'ثبت نام شما با موفقیت انجام شد. لطفا ایمیل خود را تایید کنید.',
          'success',
          () => router.push(`/verify-email?email=${encodeURIComponent(email)}`)
        );
      }
    } catch (err: unknown) {
      // Inline error only, not duplicated in a modal.
      setError(faErrorMessage(err, 'ثبت نام ناموفق بود. دوباره تلاش کنید.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    signIn('google', { callbackUrl });
  };

  const strength = passwordStrength(password);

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

        <form onSubmit={handleRegister} noValidate className='space-y-4'>
          <div>
            <label className='block text-gray-400 mb-1 text-sm'>
              نام کاربری
            </label>
            <div className='relative'>
              <FaUser className='absolute right-3 top-3 text-gray-500' />
              <input
                type='text'
                name='username'
                autoComplete='username'
                minLength={3}
                maxLength={30}
                dir='ltr'
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50'
                placeholder='username'
                required
              />
            </div>
          </div>

          <p className='text-xs text-gray-500 -mt-2'>
            نام کاربری: ۳ تا ۳۰ کاراکتر، حروف انگلیسی، رقم، نقطه، خط تیره یا
            زیرخط.
          </p>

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
                disabled={loading}
                className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50'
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
                name='password'
                autoComplete='new-password'
                minLength={MIN_PASSWORD_LENGTH}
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

          <p className='text-xs text-gray-500 -mt-2'>
            رمز عبور باید حداقل ۸ کاراکتر باشد؛ ترکیب حروف بزرگ و کوچک، رقم و
            نماد آن را قوی‌تر می‌کند.
            {password && (
              <span className='text-gray-300'>
                {' '}
                قدرت رمز عبور: {strength.label}
              </span>
            )}
          </p>

          <div>
            <label className='block text-gray-400 mb-1 text-sm'>
              تکرار رمز عبور
            </label>
            <div className='relative'>
              <FaLock className='absolute right-3 top-3 text-gray-500' />
              <input
                type='password'
                name='confirmPassword'
                autoComplete='new-password'
                minLength={MIN_PASSWORD_LENGTH}
                dir='ltr'
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
                className='w-full bg-[#141414] border border-gray-700 rounded p-2 pr-10 text-white text-left focus:border-[var(--primary)] outline-none transition disabled:opacity-50'
                placeholder='******'
                required
              />
            </div>
          </div>

          <p className='text-xs text-gray-500'>
            کد تایید به ایمیل شما ارسال می‌شود. در صفحه تایید همچنین
            می‌توانید با دکمه «تأیید از طریق بله» و اسکن کد QR، کد فعال‌سازی
            را در ربات بله دریافت کنید.
          </p>

          <button
            type='submit'
            disabled={loading}
            className='w-full bg-[var(--primary)] hover:bg-red-700 text-white font-bold py-2 rounded transition duration-300 disabled:opacity-50'
          >
            {loading ? 'لطفا صبر کنید...' : 'ثبت نام'}
          </button>
        </form>

        <div className='mt-4'>
          <button
            type='button'
            onClick={handleGoogleLogin}
            disabled={loading}
            className='w-full flex items-center justify-center gap-2 bg-white text-black font-bold py-2 rounded hover:bg-gray-200 transition duration-300 disabled:opacity-50'
          >
            <FaGoogle />
            ثبت نام با گوگل
          </button>
        </div>

        <div className='mt-4 text-center text-sm text-gray-400'>
          <Link
            href={
              callbackUrl === '/'
                ? '/login'
                : `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
            }
            className='hover:text-white transition'
          >
            قبلاً ثبت نام کرده‌اید؟ وارد شوید
          </Link>
        </div>
      </div>
    </div>
  );
}
