'use client';

import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import {
  FaSearch,
  FaEnvelope,
  FaUser,
  FaSignOutAlt,
  FaBars,
  FaTimes,
  FaList,
  FaFilm,
  FaGamepad,
} from 'react-icons/fa';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Subscription } from '@/types';
import axios from 'axios';

import clsx from 'clsx';
import SearchModal from '@/components/shared/SearchModal';
import Image from 'next/image';

// Subscription display cache: survives route changes (module scope) and
// reloads (sessionStorage) for 5 minutes, keyed by user id so an account
// switch never shows the previous user's plan. Refetch only on auth/user
// change or after the TTL — not on pathname change or window focus.
const SUB_CACHE_TTL_MS = 5 * 60 * 1000;
const SUB_CACHE_KEY = 'irflix-header-subscription';
let subCache: { userId: string; subscription: Subscription; ts: number } | null =
  null;

function readSubCache(userId: string): Subscription | null {
  const fresh = (entry: typeof subCache) =>
    entry && entry.userId === userId && Date.now() - entry.ts < SUB_CACHE_TTL_MS
      ? entry.subscription
      : null;
  const fromMemory = fresh(subCache);
  if (fromMemory) return fromMemory;
  try {
    const raw = sessionStorage.getItem(SUB_CACHE_KEY);
    if (raw) {
      subCache = JSON.parse(raw);
      return fresh(subCache);
    }
  } catch {
    // sessionStorage unavailable/corrupt — fall through to a fetch.
  }
  return null;
}

function writeSubCache(userId: string, subscription: Subscription) {
  subCache = { userId, subscription, ts: Date.now() };
  try {
    sessionStorage.setItem(SUB_CACHE_KEY, JSON.stringify(subCache));
  } catch {
    // Non-fatal: module cache still applies.
  }
}

function clearSubCache() {
  subCache = null;
  try {
    sessionStorage.removeItem(SUB_CACHE_KEY);
  } catch {
    // ignore
  }
}

export default function Header() {
  const { data: session, status } = useSession();
  const [isScrolled, setIsScrolled] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Handle click outside profile menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setShowProfileMenu(false);
      }
    };

    if (showProfileMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    } else {
      document.removeEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileMenu]);

  // Sync local state with session on mount/change — unless a fresher
  // cached fetch exists (the cache effect below applies that instead).
  useEffect(() => {
    if (session?.user?.id && readSubCache(session.user.id)) return;
    if (session?.user?.subscription) {
      setSubscription(session.user.subscription as Subscription);
      if (session.user.subscription.endDate) {
        const diff =
          new Date(session.user.subscription.endDate).getTime() - Date.now();
        const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
        setDaysRemaining(days > 0 ? days : 0);
      }
    }
  }, [session]);

  const applySubscription = useCallback((sub: Subscription | null) => {
    setSubscription(sub);
    if (sub?.endDate) {
      const diff = new Date(sub.endDate).getTime() - Date.now();
      const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
      setDaysRemaining(days > 0 ? days : 0);
    } else {
      setDaysRemaining(null);
    }
  }, []);

  const userId = session?.user?.id;
  const accessToken = session?.user?.accessToken;

  useEffect(() => {
    if (status !== 'authenticated' || !userId || !accessToken) {
      if (status === 'unauthenticated') {
        clearSubCache();
        applySubscription(null);
      }
      return;
    }

    const cached = readSubCache(userId);
    if (cached) {
      applySubscription(cached);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { getMySubscription } = await import('@/lib/api');
        const res = await getMySubscription(accessToken);
        if (cancelled) return;
        if (res.success && res.data) {
          writeSubCache(userId, res.data);
          applySubscription(res.data);
        }
      } catch (error: unknown) {
        if (cancelled) return;
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          // Token rejected: session is stale — clear state and sign out
          // instead of leaving a logged-in header behind.
          clearSubCache();
          applySubscription(null);
          void signOut({ redirect: false });
        }
        // Other errors: keep whatever the session already provided.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, userId, accessToken, applySubscription]);

  const getPlanColor = (plan: string) => {
    if (plan === 'Diamond') return 'text-purple-500 border-purple-500';
    if (plan === 'Gold') return 'text-yellow-500 border-yellow-500';
    if (plan === 'Silver') return 'text-cyan-400 border-cyan-400';
    return 'text-gray-400 border-gray-400';
  };

  const subPlan =
    subscription?.plan?.toLowerCase() === 'diamond'
      ? 'الماس 💎'
      : subscription?.plan?.toLowerCase() === 'gold'
        ? 'طلایی 🟡'
        : subscription?.plan?.toLowerCase() === 'silver'
          ? 'نقره ای 🟣'
          : 'رایگان 🟢';

  return (
    <>
      <header
        className={clsx(
          'fixed top-0 w-full z-50 transition-all duration-300 px-6 md:px-12 lg:px-24 py-3',
          isScrolled
            ? 'bg-gradient-to-r from-emerald-600 via-green-600 to-emerald-700 shadow-2xl'
            : 'bg-gradient-to-r from-emerald-600/95 via-green-600/95 to-emerald-700/95',
        )}
      >
        <div className='flex items-center justify-between max-w-[1800px] mx-auto'>
          {/* Logo & Brand */}
          <div className='flex items-center gap-3'>
            <div className='bg-white p-2 rounded-lg shadow-lg'>
              <FaFilm className='text-emerald-600 text-2xl' />
            </div>
            <Link
              href='/'
              className='text-2xl md:text-3xl font-black text-white tracking-tight hover:scale-105 transition-transform'
            >
              IRFLIX
            </Link>
          </div>

          {/* Main Navigation */}
          <nav className='hidden lg:flex items-center gap-1'>
            <Link
              href='/'
              className='text-white hover:bg-white/20 px-5 py-2 rounded-lg transition-all font-semibold text-sm uppercase tracking-wide'
            >
              خانه
            </Link>
            <Link
              href='/movies'
              className='text-white/90 hover:text-white hover:bg-white/20 px-5 py-2 rounded-lg transition-all font-medium text-sm uppercase tracking-wide'
            >
              فیلم‌ها
            </Link>
            <Link
              href='/series'
              className='text-white/90 hover:text-white hover:bg-white/20 px-5 py-2 rounded-lg transition-all font-medium text-sm uppercase tracking-wide'
            >
              سریال‌ها
            </Link>
            <Link
              href='/collections'
              className='text-white/90 hover:text-white hover:bg-white/20 px-5 py-2 rounded-lg transition-all font-medium text-sm uppercase tracking-wide'
            >
              کالکشن‌ها
            </Link>
            <Link
              href='/genres'
              className='text-white/90 hover:text-white hover:bg-white/20 px-5 py-2 rounded-lg transition-all font-medium text-sm uppercase tracking-wide'
            >
              ژانرها
            </Link>
            <Link
              href='/blog'
              className='text-white/90 hover:text-white hover:bg-white/20 px-5 py-2 rounded-lg transition-all font-medium text-sm uppercase tracking-wide'
            >
              وبلاگ
            </Link>
            <Link
              href='/pricing'
              className='text-white/90 hover:text-white hover:bg-white/20 px-5 py-2 rounded-lg transition-all font-medium text-sm uppercase tracking-wide'
            >
              اشتراک
            </Link>
          </nav>

          {/* Right Side Icons & User */}
          <div className='flex items-center gap-3 md:gap-4'>
            <button
              onClick={() => setIsSearchOpen(true)}
              className='text-white hover:bg-white/20 p-2.5 rounded-full transition-all'
              aria-label='جستجو'
            >
              <FaSearch size={18} />
            </button>

            <button
              className='hidden md:block text-white hover:bg-white/20 p-2.5 rounded-full transition-all relative'
              aria-label='Newsletter'
            >
              <FaEnvelope size={18} />
              <span className='absolute -top-1 -right-1 w-2 h-2 bg-orange-500 rounded-full'></span>
            </button>

            {session ? (
              <div className='relative' ref={profileMenuRef}>
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className='flex items-center gap-2 bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full transition-all border border-white/20'
                >
                  <Image
                    src={
                      session.user.avatar ||
                      `https://ui-avatars.com/api/?name=${session.user.username}&background=random`
                    }
                    alt='Profile'
                    width={28}
                    height={28}
                    className='rounded-full object-cover'
                  />
                  <span className='hidden md:block text-white font-semibold text-sm'>
                    {session.user.username}
                  </span>
                  {subscription && subscription.plan !== 'Free' && (
                    <span className='hidden lg:block text-[10px] bg-yellow-400 text-gray-900 px-2 py-0.5 rounded-full font-bold'>
                      {subscription.plan}
                    </span>
                  )}
                </button>

                {showProfileMenu && (
                  <div className='absolute left-0 mt-3 w-72 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl overflow-hidden z-50 animate-fadeIn'>
                    <div className='p-5 border-b border-gray-800 bg-gradient-to-br from-gray-800 to-gray-900'>
                      <div className='flex items-center gap-3 mb-3'>
                        <Image
                          src={
                            session.user.avatar ||
                            `https://ui-avatars.com/api/?name=${session.user.username}&background=random`
                          }
                          alt='Profile'
                          width={48}
                          height={48}
                          className='rounded-full object-cover border-2 border-emerald-500'
                        />
                        <div>
                          <div className='font-bold text-white text-base'>
                            {session.user.name || session.user.username}
                          </div>
                          <div className='text-xs text-gray-400 truncate max-w-[180px]'>
                            {session.user.email}
                          </div>
                        </div>
                      </div>

                      {subscription && (
                        <div className='bg-gray-800/50 rounded-lg p-3 mt-2'>
                          <div className='flex justify-between items-center mb-2'>
                            <span className='text-xs text-gray-400'>
                              اشتراک فعلی
                            </span>
                            <span
                              className={`text-xs font-bold ${getPlanColor(
                                subscription.plan,
                              )}`}
                            >
                              {subscription.plan}
                            </span>
                          </div>
                          {daysRemaining !== null && (
                            <div className='space-y-1'>
                              <div className='flex justify-between text-[10px] text-gray-500'>
                                <span>زمان باقیمانده</span>
                                <span>{daysRemaining} روز</span>
                              </div>
                              <div className='w-full bg-gray-700 h-1.5 rounded-full overflow-hidden'>
                                <div
                                  className='bg-gradient-to-r from-emerald-500 to-green-500 h-1.5 rounded-full transition-all'
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.max(0, (daysRemaining / 30) * 100),
                                    )}%`,
                                  }}
                                ></div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className='py-2'>
                      <Link
                        href='/profile'
                        className='px-5 py-2.5 hover:bg-gray-800 transition flex items-center gap-3 text-sm text-gray-300 hover:text-white group'
                      >
                        <FaUser
                          size={14}
                          className='text-gray-500 group-hover:text-emerald-500 transition'
                        />
                        پروفایل کاربری
                      </Link>
                      <Link
                        href='/library'
                        className='px-5 py-2.5 hover:bg-gray-800 transition flex items-center gap-3 text-sm text-gray-300 hover:text-white group'
                      >
                        <FaList
                          size={14}
                          className='text-gray-500 group-hover:text-emerald-500 transition'
                        />
                        کتابخانه من
                      </Link>
                      <Link
                        href='/pricing'
                        className='px-5 py-2.5 hover:bg-gray-800 transition flex items-center gap-3 text-sm text-yellow-500 hover:text-yellow-400 group'
                      >
                        <span className='text-lg'>★</span>
                        ارتقای اشتراک
                      </Link>
                      <Link
                        href='/requests'
                        className='px-5 py-2.5 hover:bg-gray-800 transition flex items-center gap-3 text-sm text-gray-300 hover:text-white group'
                      >
                        <FaFilm
                          size={14}
                          className='text-gray-500 group-hover:text-emerald-500 transition'
                        />
                        درخواست فیلم/سریال
                      </Link>
                    </div>

                    <div className='border-t border-gray-800 py-2'>
                      <button
                        onClick={() => signOut()}
                        className='w-full text-right px-5 py-2.5 text-red-500 hover:bg-red-500/10 transition flex items-center gap-3 text-sm font-medium group'
                      >
                        <FaSignOutAlt className='group-hover:translate-x-1 transition-transform' />
                        خروج از حساب
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href='/login'
                className='bg-white text-emerald-700 hover:bg-gray-100 px-5 py-2 rounded-full text-sm font-bold transition-all shadow-lg hover:shadow-xl'
              >
                ورود / ثبت نام
              </Link>
            )}

            {/* Mobile Menu Button */}
            <button
              className='lg:hidden text-white bg-white/15 hover:bg-white/25 p-2.5 rounded-full transition-all'
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <FaTimes size={20} /> : <FaBars size={20} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <div
        className={`fixed inset-0 bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 z-40 transform transition-transform duration-300 lg:hidden ${
          isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{ top: '64px' }}
      >
        <nav className='flex flex-col gap-3 p-6'>
          <Link
            href='/'
            onClick={() => setIsMobileMenuOpen(false)}
            className='text-white hover:bg-white/10 p-4 rounded-lg transition font-semibold'
          >
            خانه
          </Link>
          <Link
            href='/movies'
            onClick={() => setIsMobileMenuOpen(false)}
            className='text-white hover:bg-white/10 p-4 rounded-lg transition font-semibold'
          >
            فیلم‌ها
          </Link>
          <Link
            href='/series'
            onClick={() => setIsMobileMenuOpen(false)}
            className='text-white hover:bg-white/10 p-4 rounded-lg transition font-semibold'
          >
            سریال‌ها
          </Link>
          <Link
            href='/collections'
            onClick={() => setIsMobileMenuOpen(false)}
            className='text-white hover:bg-white/10 p-4 rounded-lg transition font-semibold'
          >
            کالکشن‌ها
          </Link>
          <Link
            href='/genres'
            onClick={() => setIsMobileMenuOpen(false)}
            className='text-white hover:bg-white/10 p-4 rounded-lg transition font-semibold'
          >
            ژانرها
          </Link>
          <Link
            href='/persons'
            onClick={() => setIsMobileMenuOpen(false)}
            className='text-white hover:bg-white/10 p-4 rounded-lg transition font-semibold'
          >
            بازیگران
          </Link>
          <Link
            href='/blog'
            onClick={() => setIsMobileMenuOpen(false)}
            className='text-white hover:bg-white/10 p-4 rounded-lg transition font-semibold'
          >
            وبلاگ
          </Link>
          <Link
            href='/requests'
            onClick={() => setIsMobileMenuOpen(false)}
            className='text-white hover:bg-white/10 p-4 rounded-lg transition font-semibold'
          >
            درخواست‌ها
          </Link>
        </nav>
      </div>

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />
    </>
  );
}
