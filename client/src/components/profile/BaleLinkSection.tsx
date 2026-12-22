'use client';

import { useCallback, useEffect, useState } from 'react';
import { FaMobileAlt, FaSyncAlt, FaUnlink } from 'react-icons/fa';
import {
  BaleLinkStatus,
  createBaleLinkToken,
  getMe,
  unlinkBale,
} from '@/lib/api';
import BaleLinkModal from '@/components/bale/BaleLinkModal';

/** Prefer the backend's Persian message; never surface raw English errors. */
function faMessage(err: unknown, fallback: string): string {
  const candidate = (err as { response?: { data?: { message?: unknown } } })
    ?.response?.data?.message;
  if (typeof candidate === 'string' && /[\u0600-\u06ff]/.test(candidate)) {
    return candidate;
  }
  return fallback;
}

/**
 * «اتصال به بله» — link the account to the Bale bot so login OTP codes can
 * arrive there instead of email. Status comes from GET /auth/me; connecting
 * opens a one-time bot deep link, unlinking needs an inline confirmation.
 */
export default function BaleLinkSection({ token }: { token?: string }) {
  const [status, setStatus] = useState<BaleLinkStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [deepLink, setDeepLink] = useState('');
  const [expiresInMinutes, setExpiresInMinutes] = useState(15);
  const [confirmingUnlink, setConfirmingUnlink] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await getMe(token);
      if (res.success) setStatus(res.data);
    } catch (err) {
      setMessage({
        text: faMessage(
          err,
          'وضعیت اتصال به بله در دسترس نیست. کمی بعد دوباره بررسی کنید.'
        ),
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleConnect = async () => {
    setBusy(true);
    setMessage({ text: '', type: '' });
    try {
      const res = await createBaleLinkToken(token);
      if (res.success && res.data?.deepLink) {
        setDeepLink(res.data.deepLink);
        setExpiresInMinutes(res.data.expiresInMinutes || 15);
        setModalOpen(true);
        setMessage({
          text: 'کد QR اتصال نمایش داده شد. آن را اسکن کنید یا ربات را باز کنید، استارت بزنید و شماره تماس خود را به اشتراک بگذارید، سپس وضعیت را بررسی کنید.',
          type: 'info',
        });
      } else {
        setMessage({
          text: 'اتصال به بله در حال حاضر فعال نیست.',
          type: 'error',
        });
      }
    } catch (err) {
      // Unconfigured backend (no bot token) lands here too — stay graceful.
      setMessage({
        text: faMessage(err, 'اتصال به بله در حال حاضر فعال نیست.'),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUnlink = async () => {
    setBusy(true);
    setMessage({ text: '', type: '' });
    try {
      await unlinkBale(token);
      setConfirmingUnlink(false);
      setDeepLink('');
      setMessage({ text: 'اتصال بله قطع شد.', type: 'success' });
      await refresh();
    } catch (err) {
      setMessage({
        text: faMessage(err, 'قطع اتصال بله ناموفق بود. دوباره تلاش کنید.'),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const linked = Boolean(status?.baleLinked);

  return (
    <div className='mt-10 border-t border-gray-800 pt-8'>
      <h3 className='text-xl font-bold text-white mb-2 flex items-center gap-2'>
        <FaMobileAlt className='text-[var(--primary)]' /> اتصال به بله
      </h3>
      <p className='text-gray-400 text-sm mb-4'>
        با اتصال بله، کد تایید ورود با شماره موبایل در ربات بله برای شما
        ارسال می‌شود.
      </p>

      {message.text && (
        <div
          className={`p-3 rounded mb-4 text-sm ${
            message.type === 'success'
              ? 'bg-green-500/20 text-green-500'
              : message.type === 'error'
              ? 'bg-red-500/20 text-red-500'
              : 'bg-blue-500/20 text-blue-400'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className='bg-[#222] p-4 rounded border border-gray-700 space-y-4'>
        {loading && !status ? (
          <p className='text-gray-400 text-sm'>در حال بررسی وضعیت اتصال...</p>
        ) : (
          <div className='flex flex-wrap items-center gap-3 text-sm'>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold border ${
                linked
                  ? 'bg-green-500/20 text-green-500 border-green-500/50'
                  : 'bg-gray-500/20 text-gray-400 border-gray-500/50'
              }`}
            >
              {linked ? 'متصل است' : 'متصل نیست'}
            </span>
            {status?.phoneNumber && (
              <span className='text-gray-300' dir='ltr'>
                {status.phoneNumber}
              </span>
            )}
            {status?.phoneVerified && (
              <span className='text-green-500 text-xs'>شماره تایید شده</span>
            )}
          </div>
        )}

        {deepLink && !linked && (
          <p className='text-gray-400 text-sm'>
            کد QR و راهنمای اتصال در پنجره نمایش داده شد؛{' '}
            <button
              type='button'
              onClick={() => setModalOpen(true)}
              className='text-[var(--primary)] hover:text-white underline'
            >
              نمایش دوباره کد QR
            </button>{' '}
            — این لینک {expiresInMinutes} دقیقه اعتبار دارد.
          </p>
        )}

        <div className='flex flex-wrap items-center gap-3'>
          {!linked && (
            <button
              type='button'
              onClick={handleConnect}
              disabled={busy || loading}
              className='bg-[var(--primary)] hover:bg-red-700 text-white font-bold px-5 py-2 rounded transition disabled:opacity-50'
            >
              {busy ? 'لطفا صبر کنید...' : 'اتصال به بله'}
            </button>
          )}

          <button
            type='button'
            onClick={refresh}
            disabled={busy || loading}
            className='flex items-center gap-2 text-gray-300 border border-gray-600 px-4 py-2 rounded hover:bg-gray-800 transition disabled:opacity-50'
          >
            <FaSyncAlt className={loading ? 'animate-spin' : ''} /> بررسی
            وضعیت
          </button>

          {linked &&
            (confirmingUnlink ? (
              <span className='flex flex-wrap items-center gap-2 text-sm text-gray-300'>
                اتصال بله قطع شود؟
                <button
                  type='button'
                  onClick={handleUnlink}
                  disabled={busy}
                  className='bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2 rounded transition disabled:opacity-50'
                >
                  {busy ? 'لطفا صبر کنید...' : 'بله، قطع اتصال'}
                </button>
                <button
                  type='button'
                  onClick={() => setConfirmingUnlink(false)}
                  disabled={busy}
                  className='text-gray-400 hover:text-white px-2 py-2 transition disabled:opacity-50'
                >
                  انصراف
                </button>
              </span>
            ) : (
              <button
                type='button'
                onClick={() => setConfirmingUnlink(true)}
                disabled={busy}
                className='flex items-center gap-2 text-red-500 border border-red-900 px-4 py-2 rounded hover:bg-red-900/20 transition disabled:opacity-50'
              >
                <FaUnlink /> قطع اتصال
              </button>
            ))}
        </div>
      </div>

      <BaleLinkModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        deepLink={deepLink || null}
        expiresInMinutes={expiresInMinutes}
        title='اتصال به بله'
        finalStepText='اتصال کامل می‌شود و از این پس کدهای تایید ورود در همین گفتگوی بله برایتان ارسال می‌شوند.'
      />
    </div>
  );
}
