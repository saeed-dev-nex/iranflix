'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect } from 'react';
import {
  FaUser,
  FaCrown,
  FaHistory,
  FaHeart,
  FaEdit,
  FaList,
  FaSignOutAlt,
  FaTimes,
  FaSlidersH,
} from 'react-icons/fa';
import PreferencesManager from '@/components/profile/PreferencesManager';
import MovieGrid from '@/components/movies/MovieGrid';
import {
  getMySubscription,
  getTransactionHistory,
  updateProfile,
  updatePassword,
  getMyFavorites,
  generateReferralLink,
  getReferralStats,
} from '@/lib/api';
import { Subscription, Transaction, Movie } from '@/types';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import Image from 'next/image';

export default function ProfilePage() {
  const { data: session, update: updateSession } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('info');
  const [origin, setOrigin] = useState('');
  const [referralStats, setReferralStats] = useState<any>(null);

  // Referral State
  const [inviteLink, setInviteLink] = useState('');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') setOrigin(window.location.origin);
  }, []);

  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [favorites, setFavorites] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);

  // Edit Form State
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [editMessage, setEditMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    if (session && session.user?.accessToken) {
      const fetchData = async () => {
        try {
          console.log('ProfilePage Session Token:', session.user.accessToken);
          const subData = await getMySubscription(session.user.accessToken);
          if (subData.success) setSubscription(subData.data);

          const histData = await getTransactionHistory(
            session.user.accessToken
          );
          if (histData.success) setHistory(histData.data);

          const favData = await getMyFavorites(session.user.accessToken);
          if (favData.success) {
            // Map backend structure to Movie[]
            // Backend returns: [{ contentId: MovieObject, contentType: '...', addedAt: ... }]
            const mapped = favData.data.map(
              (f: { contentId: Movie }) => f.contentId
            );
            setFavorites(mapped);
          }

          const statsData = await getReferralStats(session.user.accessToken);
          if (statsData.success) setReferralStats(statsData.data);

          // Init form
          const names = (session.user.name || '').split(' ');
          setEditForm((prev) => ({
            ...prev,
            firstName: names[0] || '',
            lastName: names.slice(1).join(' ') || '',
          }));
        } catch (err) {
          console.error('Failed to load profile data', err);
        } finally {
          setLoading(false);
        }
      };
      fetchData();
    }
  }, [session]);

  const handleLogout = () => {
    signOut({ callbackUrl: '/' });
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setEditMessage({ text: 'در حال بروزرسانی...', type: 'info' });

    try {
      // Update Info
      if (editForm.firstName || editForm.lastName) {
        const res = await updateProfile(
          {
            firstName: editForm.firstName,
            lastName: editForm.lastName,
          },
          session.user.accessToken
        );

        if (res.success) {
          await updateSession({
            ...session,
            user: {
              ...session.user,
              name: `${editForm.firstName} ${editForm.lastName}`.trim(),
            },
          });
        }
      }

      // Update Password
      if (editForm.currentPassword && editForm.newPassword) {
        await updatePassword(
          {
            currentPassword: editForm.currentPassword,
            newPassword: editForm.newPassword,
            confirmPassword: editForm.confirmPassword,
          },
          session.user.accessToken
        );
      }

      setEditMessage({
        text: 'پروفایل با موفقیت بروزرسانی شد.',
        type: 'success',
      });
      setTimeout(() => {
        setShowEditModal(false);
        setEditMessage({ text: '', type: '' });
        setEditForm((prev) => ({
          ...prev,
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        }));
      }, 1500);
    } catch (err) {
      setEditMessage({
        text:
          (err as any).response?.data?.message ||
          (err as Error).message ||
          'خطا در بروزرسانی پروفایل',
        type: 'error',
      });
    }
  };

  if (!session) {
    return <div className='text-white text-center py-20'>لطفا وارد شوید.</div>;
  }

  // Determine Border Color based on Plan
  const getBorderColor = () => {
    const plan = subscription?.plan;
    if (plan === 'Diamond')
      return 'border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.5)]';
    if (plan === 'Gold')
      return 'border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.5)]';
    if (plan === 'Silver')
      return 'border-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.3)]';
    return 'border-gray-600';
  };

  const getPlanIcon = () => {
    const plan = subscription?.plan;
    if (plan === 'Diamond')
      return (
        <FaCrown className='text-purple-500 text-xl absolute -top-2 -right-2 bg-[#191919] rounded-full p-1' />
      );
    if (plan === 'Gold')
      return (
        <FaCrown className='text-yellow-500 text-xl absolute -top-2 -right-2 bg-[#191919] rounded-full p-1' />
      );
    return null;
  };

  return (
    <div className='bg-[#141414] min-h-screen px-4 md:px-16 py-12'>
      <div className='flex flex-col md:flex-row gap-8'>
        {/* Sidebar */}
        <div className='w-full md:w-64 space-y-2'>
          <div className='bg-[#191919] p-6 rounded-lg border border-gray-800 text-center mb-6 relative'>
            <div className='relative inline-block mb-4'>
              <Image
                src={
                  session.user.avatar ||
                  `https://ui-avatars.com/api/?name=${
                    session.user.username || 'User'
                  }&background=random`
                }
                alt='Profile'
                width={96}
                height={96}
                unoptimized
                className={`rounded-full mx-auto border-4 ${getBorderColor()} transition-all duration-300`}
              />
              {getPlanIcon()}
            </div>

            <h3 className='text-white font-bold text-lg'>
              {session.user.name || session.user.username}
            </h3>
            <p className='text-gray-500 text-sm'>{session.user.email}</p>
            <div
              className={`mt-4 inline-block px-3 py-1 rounded-full text-xs font-bold border ${
                subscription?.plan === 'Diamond'
                  ? 'bg-purple-500/20 text-purple-500 border-purple-500/50'
                  : subscription?.plan === 'Gold'
                  ? 'bg-yellow-500/20 text-yellow-500 border-yellow-500/50'
                  : subscription?.plan === 'Silver'
                  ? 'bg-gray-400/20 text-gray-400 border-gray-400/50'
                  : 'bg-blue-500/20 text-blue-500 border-blue-500/50'
              }`}
            >
              {subscription ? `اشتراک ${subscription.plan}` : '...'}
            </div>
          </div>

          <button
            onClick={() => setActiveTab('info')}
            className={`w-full text-right px-4 py-3 rounded flex items-center gap-3 transition ${
              activeTab === 'info'
                ? 'bg-[var(--primary)] text-white'
                : 'text-gray-400 hover:bg-gray-800'
            }`}
          >
            <FaUser /> اطلاعات حساب
          </button>
          <button
            onClick={() => setActiveTab('favorites')}
            className={`w-full text-right px-4 py-3 rounded flex items-center gap-3 transition ${
              activeTab === 'favorites'
                ? 'bg-[var(--primary)] text-white'
                : 'text-gray-400 hover:bg-gray-800'
            }`}
          >
            <FaHeart /> علاقه‌مندی‌ها
          </button>
          <button
            onClick={() => setActiveTab('subscription')}
            className={`w-full text-right px-4 py-3 rounded flex items-center gap-3 transition ${
              activeTab === 'subscription'
                ? 'bg-[var(--primary)] text-white'
                : 'text-gray-400 hover:bg-gray-800'
            }`}
          >
            <FaCrown /> اشتراک من
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`w-full text-right px-4 py-3 rounded flex items-center gap-3 transition ${
              activeTab === 'history'
                ? 'bg-[var(--primary)] text-white'
                : 'text-gray-400 hover:bg-gray-800'
            }`}
          >
            <FaHistory /> تاریخچه تراکنش
          </button>

          <button
            onClick={() => setActiveTab('preferences')}
            className={`w-full text-right px-4 py-3 rounded flex items-center gap-3 transition ${
              activeTab === 'preferences'
                ? 'bg-[var(--primary)] text-white'
                : 'text-gray-400 hover:bg-gray-800'
            }`}
          >
            <FaSlidersH /> ترجیحات من
          </button>

          <button
            onClick={() => setActiveTab('invite')}
            className={`w-full text-right px-4 py-3 rounded flex items-center gap-3 transition ${
              activeTab === 'invite'
                ? 'bg-[var(--primary)] text-white'
                : 'text-gray-400 hover:bg-gray-800'
            }`}
          >
            <FaUser /> دعوت از دوستان
          </button>

          <button
            onClick={() => router.push('/library')}
            className='w-full text-right px-4 py-3 rounded flex items-center gap-3 transition text-gray-400 hover:bg-gray-800'
          >
            <FaList /> کتابخانه شخصی
          </button>

          <button
            onClick={handleLogout}
            className='w-full text-right px-4 py-3 rounded flex items-center gap-3 transition text-red-500 hover:bg-red-900/20 mt-8'
          >
            <FaSignOutAlt /> خروج
          </button>
        </div>

        {/* Content */}
        <div className='flex-1 bg-[#191919] p-8 rounded-lg border border-gray-800 min-h-[500px]'>
          {loading ? (
            <div className='text-white text-center'>در حال بارگذاری...</div>
          ) : (
            <>
              {activeTab === 'info' && (
                <div>
                  <div className='flex items-center justify-between mb-6'>
                    <h2 className='text-2xl font-bold text-white'>
                      اطلاعات حساب کاربری
                    </h2>
                    <button
                      onClick={() => setShowEditModal(true)}
                      className='text-[var(--primary)] flex items-center gap-2 hover:text-white transition'
                    >
                      <FaEdit /> ویرایش
                    </button>
                  </div>
                  <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
                    <div>
                      <label className='block text-gray-500 text-sm mb-1'>
                        نام کاربری
                      </label>
                      <div className='text-white bg-[#222] p-3 rounded border border-gray-700'>
                        {session.user.username}
                      </div>
                    </div>
                    <div>
                      <label className='block text-gray-500 text-sm mb-1'>
                        ایمیل
                      </label>
                      <div className='text-white bg-[#222] p-3 rounded border border-gray-700 dir-ltr text-left'>
                        {session.user.email}
                      </div>
                    </div>
                    <div>
                      <label className='block text-gray-500 text-sm mb-1'>
                        نام نمایشی
                      </label>
                      <div className='text-white bg-[#222] p-3 rounded border border-gray-700'>
                        {session.user.name || 'تعیین نشده'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'invite' && (
                <div>
                  <h2 className='text-2xl font-bold text-white mb-6'>
                    دعوت از دوستان
                  </h2>
                  <div className='bg-[#222] p-6 rounded-xl border border-gray-800 text-center'>
                    <p className='text-gray-300 mb-4'>
                      با لینک اختصاصی زیر دوستان خود را دعوت کنید و اشتراک
                      رایگان بگیرید!
                    </p>
                    <div className='grid grid-cols-2 gap-4 mb-6'>
                      <div className='bg-gray-800 p-4 rounded text-center'>
                        <h4 className='text-gray-400 text-sm mb-1'>
                          دعوت‌های این فصل
                        </h4>
                        <p className='text-2xl font-bold text-[var(--primary)]'>
                          {referralStats?.windowInvites || 0} / 10
                        </p>
                      </div>
                      <div className='bg-gray-800 p-4 rounded text-center'>
                        <h4 className='text-gray-400 text-sm mb-1'>
                          روزهای رایگان کسب‌شده
                        </h4>
                        <p className='text-2xl font-bold text-white'>
                          {referralStats?.earnedFreeDays || 0}
                        </p>
                      </div>
                    </div>
                    <div className='flex flex-col items-center justify-center gap-4 mb-6'>
                      {inviteLink ? (
                        <>
                          <div className='w-full bg-green-900/30 border border-green-500/50 p-4 rounded text-green-200 text-sm mb-2'>
                            لینک زیر یک‌بار مصرف است و پس از ثبت‌نام منقضی
                            می‌شود.
                          </div>
                          <div className='flex w-full items-center justify-center gap-2'>
                            <code className='bg-black/50 px-4 py-3 rounded text-[var(--primary)] font-mono text-lg border border-gray-700 select-all flex-1 text-center'>
                              {inviteLink}
                            </code>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(inviteLink);
                                alert('لینک کپی شد!');
                              }}
                              className='bg-white/10 hover:bg-white/20 text-white px-4 py-3 rounded transition'
                            >
                              کپی
                            </button>
                          </div>
                          <button
                            onClick={() => setInviteLink('')}
                            className='text-gray-400 text-sm hover:text-white underline mt-2'
                          >
                            ایجاد لینک جدید
                          </button>
                        </>
                      ) : (
                        <div className='text-center'>
                          {inviteError && (
                            <p className='text-red-400 mb-2'>{inviteError}</p>
                          )}
                          <button
                            onClick={async () => {
                              setInviteLoading(true);
                              setInviteError('');
                              try {
                                const res = await generateReferralLink(
                                  session?.user?.accessToken
                                );
                                if (res && res.success && res.data) {
                                  setInviteLink(res.data.url);
                                } else {
                                  setInviteError('خطا در تولید لینک');
                                }
                              } catch (err) {
                                setInviteError(
                                  (err as any)?.response?.data?.message ||
                                    (err as Error)?.message ||
                                    'خطا در ارتباط با سرور'
                                );
                              } finally {
                                setInviteLoading(false);
                              }
                            }}
                            disabled={inviteLoading}
                            className='bg-[var(--primary)] text-white px-6 py-3 rounded hover:bg-opacity-90 transition disabled:opacity-50'
                          >
                            {inviteLoading
                              ? 'در حال ساخت...'
                              : 'ساخت لینک دعوت جدید (یک‌بار مصرف)'}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className='bg-[#191919] p-4 rounded-lg text-right'>
                      <h4 className='text-white font-bold mb-2'>
                        شرایط و جوایز:
                      </h4>
                      <ul className='text-gray-400 text-sm space-y-2 list-disc list-inside'>
                        <li>
                          به ازای هر ثبت‌نام موفق دوستان شما،
                          <span className='text-white font-bold'>
                            {' '}
                            ۱ روز اشتراک نقره‌ای{' '}
                          </span>
                          دریافت می‌کنید.
                        </li>
                        <li>
                          اگر دوست شما اشتراک خریداری کند،
                          <span className='text-[var(--primary)] font-bold'>
                            {' '}
                            ۲ روز اشتراک نقره‌ای{' '}
                          </span>
                          دیگر هدیه می‌گیرید (مجموعاً ۳ روز).
                        </li>
                        <li>
                          لینک‌های دعوت{' '}
                          <span className='text-red-400'>یک‌بار مصرف</span>{' '}
                          هستند.
                        </li>
                        <li>
                          در صورت رسیدن به سقف (۱۰ کاربر در ۳ ماه)، امکان ساخت
                          لینک جدید تا دوره بعد وجود ندارد.
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'favorites' && (
                <div>
                  <h2 className='text-2xl font-bold text-white mb-6'>
                    لیست علاقه‌مندی‌ها
                  </h2>
                  {/* @ts-expect-error - Temporary mock mismatch bypass */}
                  <MovieGrid movies={favorites} />
                </div>
              )}

              {activeTab === 'preferences' && (
                <div>
                  <h2 className='text-2xl font-bold text-white mb-6'>
                    ترجیحات و علایق من
                  </h2>
                  <p className='text-gray-400 mb-6'>
                    با تنظیم ترجیحات خود، پیشنهادات هوشمند بهتری دریافت کنید.
                  </p>
                  <PreferencesManager token={session.user.accessToken} />
                </div>
              )}

              {activeTab === 'subscription' && subscription && (
                <div>
                  <h2 className='text-2xl font-bold text-white mb-6'>
                    وضعیت اشتراک
                  </h2>
                  <div
                    className={`p-6 rounded-lg text-white mb-6 ${
                      subscription.plan === 'Diamond'
                        ? 'bg-gradient-to-r from-purple-600 to-purple-800'
                        : subscription.plan === 'Gold'
                        ? 'bg-gradient-to-r from-yellow-600 to-yellow-800'
                        : subscription.plan === 'Silver'
                        ? 'bg-gradient-to-r from-gray-600 to-gray-800'
                        : 'bg-gradient-to-r from-blue-600 to-blue-800'
                    }`}
                  >
                    <div className='flex items-center justify-between mb-4'>
                      <span className='font-bold text-xl'>
                        پلن {subscription.plan}
                      </span>
                      <span className='bg-white/20 px-3 py-1 rounded text-sm'>
                        {subscription.isActive ? 'فعال' : 'غیرفعال'}
                      </span>
                    </div>
                    {subscription.startDate && (
                      <p className='mb-2'>
                        تاریخ شروع:{' '}
                        {new Date(subscription.startDate).toLocaleDateString(
                          'fa-IR'
                        )}
                      </p>
                    )}
                    {subscription.endDate && (
                      <p className='mb-4'>
                        تاریخ پایان:{' '}
                        {new Date(subscription.endDate).toLocaleDateString(
                          'fa-IR'
                        )}
                      </p>
                    )}

                    {/* Subscription Progress Bar */}
                    {subscription.isActive &&
                      subscription.startDate &&
                      subscription.endDate && (
                        <div className='mt-4'>
                          <div className='flex justify-between text-xs mb-1 opacity-80'>
                            <span>پیشرفت دوره</span>
                            <span>
                              {Math.ceil(
                                (new Date(subscription.endDate).getTime() -
                                  Date.now()) /
                                  (1000 * 60 * 60 * 24)
                              )}{' '}
                              روز باقی‌مانده
                            </span>
                          </div>
                          <div className='w-full bg-black/30 rounded-full h-2.5 overflow-hidden'>
                            <div
                              className='bg-white h-2.5 rounded-full transition-all duration-1000'
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    ((Date.now() -
                                      new Date(
                                        subscription.startDate
                                      ).getTime()) /
                                      (new Date(
                                        subscription.endDate
                                      ).getTime() -
                                        new Date(
                                          subscription.startDate
                                        ).getTime())) *
                                      100
                                  )
                                )}%`,
                              }}
                            ></div>
                          </div>
                        </div>
                      )}
                  </div>
                  <button
                    onClick={() => router.push('/pricing')}
                    className='bg-[var(--primary)] hover:bg-red-700 text-white px-6 py-2 rounded font-bold transition'
                  >
                    ارتقای طرح
                  </button>
                </div>
              )}

              {activeTab === 'history' && (
                <div>
                  <h2 className='text-2xl font-bold text-white mb-6'>
                    تاریخچه تراکنش‌ها
                  </h2>
                  <div className='overflow-x-auto'>
                    <table className='w-full text-white text-right'>
                      <thead>
                        <tr className='border-b border-gray-700'>
                          <th className='pb-4'>شناسه</th>
                          <th className='pb-4'>پلن</th>
                          <th className='pb-4'>مبلغ</th>
                          <th className='pb-4'>وضعیت</th>
                          <th className='pb-4'>تاریخ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((tx) => (
                          <tr
                            key={tx.transactionId}
                            className='border-b border-gray-800'
                          >
                            <td className='py-4 font-mono text-sm text-gray-400'>
                              {tx.refId}
                            </td>
                            <td className='py-4'>{tx.plan}</td>
                            <td className='py-4'>
                              {tx.amount.toLocaleString('fa-IR')} تومان
                            </td>
                            <td className='py-4'>
                              <span
                                className={
                                  tx.status === 'success'
                                    ? 'text-green-500'
                                    : 'text-red-500'
                                }
                              >
                                {tx.status === 'success' ? 'موفق' : 'ناموفق'}
                              </span>
                            </td>
                            <td className='py-4'>
                              {new Date(
                                tx.date || tx.createdAt!
                              ).toLocaleDateString('fa-IR')}
                            </td>
                          </tr>
                        ))}
                        {history.length === 0 && (
                          <tr>
                            <td
                              colSpan={5}
                              className='py-8 text-center text-gray-500'
                            >
                              هیچ تراکنشی یافت نشد.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {showEditModal && (
        <div className='fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4'>
          <div className='bg-[#191919] p-8 rounded-lg max-w-md w-full border border-gray-700 max-h-[90vh] overflow-y-auto'>
            <div className='flex justify-between items-center mb-6'>
              <h2 className='text-2xl font-bold text-white'>ویرایش پروفایل</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className='text-gray-400 hover:text-white'
              >
                <FaTimes />
              </button>
            </div>

            {editMessage.text && (
              <div
                className={`p-3 rounded mb-4 text-sm ${
                  editMessage.type === 'success'
                    ? 'bg-green-500/20 text-green-500'
                    : editMessage.type === 'error'
                    ? 'bg-red-500/20 text-red-500'
                    : 'bg-blue-500/20 text-blue-500'
                }`}
              >
                {editMessage.text}
              </div>
            )}

            <form onSubmit={handleUpdateProfile} className='space-y-4'>
              {/* Personal Info */}
              <div>
                <label className='block text-gray-400 text-sm mb-1'>نام</label>
                <input
                  type='text'
                  value={editForm.firstName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, firstName: e.target.value })
                  }
                  className='w-full bg-[#222] border border-gray-700 rounded p-2 text-white text-sm'
                />
              </div>
              <div>
                <label className='block text-gray-400 text-sm mb-1'>
                  نام خانوادگی
                </label>
                <input
                  type='text'
                  value={editForm.lastName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, lastName: e.target.value })
                  }
                  className='w-full bg-[#222] border border-gray-700 rounded p-2 text-white text-sm'
                />
              </div>

              <div className='border-t border-gray-800 my-4 pt-4'>
                <h3 className='text-white font-bold mb-3 text-sm'>
                  تغییر رمز عبور
                </h3>
                <div className='space-y-3'>
                  <div>
                    <label className='block text-gray-400 text-sm mb-1'>
                      رمز عبور فعلی
                    </label>
                    <input
                      type='password'
                      value={editForm.currentPassword}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          currentPassword: e.target.value,
                        })
                      }
                      className='w-full bg-[#222] border border-gray-700 rounded p-2 text-white text-sm'
                    />
                  </div>
                  <div>
                    <label className='block text-gray-400 text-sm mb-1'>
                      رمز عبور جدید
                    </label>
                    <input
                      type='password'
                      value={editForm.newPassword}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          newPassword: e.target.value,
                        })
                      }
                      className='w-full bg-[#222] border border-gray-700 rounded p-2 text-white text-sm'
                    />
                  </div>
                  <div>
                    <label className='block text-gray-400 text-sm mb-1'>
                      تکرار رمز عبور جدید
                    </label>
                    <input
                      type='password'
                      value={editForm.confirmPassword}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          confirmPassword: e.target.value,
                        })
                      }
                      className='w-full bg-[#222] border border-gray-700 rounded p-2 text-white text-sm'
                    />
                  </div>
                </div>
              </div>

              <button
                type='submit'
                className='w-full bg-[var(--primary)] hover:opacity-90 text-white font-bold py-3 rounded transition mt-4'
              >
                ذخیره تغییرات
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
