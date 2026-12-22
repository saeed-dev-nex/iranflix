'use client';

import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from '@mui/material';
import { QRCodeSVG } from 'qrcode.react';
import {
  FaCheckCircle,
  FaCopy,
  FaExternalLinkAlt,
  FaKey,
  FaMobileAlt,
  FaPlayCircle,
  FaQrcode,
  FaTimes,
} from 'react-icons/fa';

export interface BaleLinkModalProps {
  open: boolean;
  onClose: () => void;
  /** One-time bot deep link; null when it still has to be fetched. */
  deepLink: string | null;
  expiresInMinutes?: number | null;
  /**
   * Fetch a fresh deep link (pending account: proves the password).
   * Resolves with the link, or throws with a Persian message.
   */
  onRequestLink?: (password: string) => Promise<string>;
  /** Heading; defaults to the verification-page wording. */
  title?: string;
  /** Last step text differs between verification and profile linking. */
  finalStepText?: string;
}

const STEPS = [
  {
    icon: FaQrcode,
    text: 'کد QR را با دوربین گوشی اسکن کنید، یا روی دکمه «باز کردن ربات بله» بزنید.',
  },
  {
    icon: FaPlayCircle,
    text: 'در ربات بله دکمه «شروع» (Start) را بزنید تا حساب شما متصل شود.',
  },
  {
    icon: FaMobileAlt,
    text: 'با دکمه‌ای که ربات می‌فرستد، شماره موبایل خود را به اشتراک بگذارید تا تایید شود.',
  },
];

const storageKey = (email: string) =>
  `irflix:baleDeepLink:${email.trim().toLowerCase()}`;

/** Keep the register-response deep link for the verification page. */
export function storeBaleDeepLink(
  email: string,
  deepLink: string,
  expiresInMinutes?: number | null
) {
  try {
    sessionStorage.setItem(
      storageKey(email),
      JSON.stringify({
        deepLink,
        expiresAt: Date.now() + (expiresInMinutes || 15) * 60 * 1000,
      })
    );
  } catch {
    // sessionStorage unavailable: the password path in the modal covers it.
  }
}

/** Read a still-valid stored deep link for this email, if any. */
export function readBaleDeepLink(email: string): string | null {
  try {
    const raw = sessionStorage.getItem(storageKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      deepLink?: string;
      expiresAt?: number;
    };
    if (!parsed.deepLink || (parsed.expiresAt ?? 0) < Date.now()) {
      sessionStorage.removeItem(storageKey(email));
      return null;
    }
    return parsed.deepLink;
  } catch {
    return null;
  }
}

const faDigits = (value: string | number) =>
  String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/**
 * «تأیید از طریق بله» modal: QR code of the one-time bot deep link plus
 * a visual step guide. Used on the verification page (pending account)
 * and reused from the profile Bale section. When no deep link is at
 * hand yet (returning pending user), it first asks for the account
 * password and fetches one via onRequestLink.
 */
export default function BaleLinkModal({
  open,
  onClose,
  deepLink,
  expiresInMinutes,
  onRequestLink,
  title = 'تأیید از طریق بله',
  finalStepText = 'کد فعال‌سازی در همان گفتگوی بله برایتان ارسال می‌شود؛ آن را در همین صفحه وارد کنید.',
}: BaleLinkModalProps) {
  const [link, setLink] = useState<string | null>(deepLink);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setLink(deepLink);
      setPassword('');
      setError('');
      setCopied(false);
    }
  }, [open, deepLink]);

  const handleRequestLink = async () => {
    if (!onRequestLink || busy) return;
    if (!password) {
      setError('برای دریافت لینک اتصال، رمز عبور حساب خود را وارد کنید.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      setLink(await onRequestLink(password));
      setPassword('');
    } catch (err) {
      setError(
        err instanceof Error && /[\u0600-\u06ff]/.test(err.message)
          ? err.message
          : 'دریافت لینک اتصال بله ناموفق بود. دوباره تلاش کنید.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('کپی لینک ممکن نشد؛ از دکمه باز کردن ربات استفاده کنید.');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth='sm'
      slotProps={{
        paper: {
          sx: {
            bgcolor: '#111',
            color: '#fff',
            border: '1px solid #333',
            borderRadius: 2,
          },
        },
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontWeight: 800,
        }}
      >
        <span className='flex items-center gap-2'>
          <FaMobileAlt className='text-[#e50914]' /> {title}
        </span>
        <IconButton
          onClick={onClose}
          aria-label='بستن'
          sx={{ color: '#9ca3af' }}
        >
          <FaTimes />
        </IconButton>
      </DialogTitle>

      <DialogContent>
        {error && (
          <div className='bg-red-600/20 text-red-500 p-3 rounded mb-4 text-sm'>
            {error}
          </div>
        )}

        {!link && onRequestLink ? (
          <Box>
            <Typography sx={{ color: '#9ca3af', mb: 2, fontSize: 14 }}>
              برای نمایش کد QR اتصال به ربات بله، رمز عبور حساب خود را وارد
              کنید. این کار برای امنیت حساب شماست تا شخص دیگری نتواند بله
              خودش را به حساب شما وصل کند.
            </Typography>
            <TextField
              type='password'
              label='رمز عبور'
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRequestLink();
              }}
              fullWidth
              autoComplete='current-password'
              sx={{
                mb: 2,
                '& .MuiOutlinedInput-root': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#9ca3af' },
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#4b5563',
                },
              }}
            />
            <Button
              variant='contained'
              fullWidth
              onClick={handleRequestLink}
              disabled={busy}
              sx={{
                bgcolor: '#e50914',
                fontWeight: 700,
                '&:hover': { bgcolor: '#b91c1c' },
              }}
            >
              {busy ? (
                <CircularProgress size={22} sx={{ color: '#fff' }} />
              ) : (
                'نمایش کد QR اتصال'
              )}
            </Button>
          </Box>
        ) : !link ? (
          <Typography sx={{ color: '#9ca3af', fontSize: 14 }}>
            اتصال به بله در حال حاضر فعال نیست. کد تایید را از ایمیل خود
            دریافت کنید.
          </Typography>
        ) : (
          <Box>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 1.5,
                mb: 3,
              }}
            >
              <Box
                sx={{
                  bgcolor: '#fff',
                  p: 2,
                  borderRadius: 2,
                  lineHeight: 0,
                }}
              >
                <QRCodeSVG value={link} size={208} marginSize={1} />
              </Box>
              {expiresInMinutes ? (
                <Typography sx={{ color: '#9ca3af', fontSize: 13 }}>
                  این لینک یک‌بارمصرف است و {faDigits(expiresInMinutes)} دقیقه
                  اعتبار دارد.
                </Typography>
              ) : null}
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center' }}>
                <Button
                  variant='contained'
                  href={link}
                  target='_blank'
                  rel='noopener noreferrer'
                  startIcon={<FaExternalLinkAlt />}
                  sx={{
                    bgcolor: '#e50914',
                    fontWeight: 700,
                    '&:hover': { bgcolor: '#b91c1c' },
                  }}
                >
                  باز کردن ربات بله
                </Button>
                <Button
                  variant='outlined'
                  onClick={handleCopy}
                  startIcon={copied ? <FaCheckCircle /> : <FaCopy />}
                  sx={{
                    color: '#e5e7eb',
                    borderColor: '#4b5563',
                    '&:hover': { borderColor: '#9ca3af' },
                  }}
                >
                  {copied ? 'کپی شد' : 'کپی لینک'}
                </Button>
              </Box>
            </Box>

            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>
              راهنمای گام‌به‌گام
            </Typography>
            <Box component='ol' sx={{ m: 0, p: 0, listStyle: 'none' }}>
              {[...STEPS, { icon: FaKey, text: finalStepText }].map(
                (step, index) => (
                  <Box
                    component='li'
                    key={index}
                    sx={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 1.5,
                      mb: 1.5,
                    }}
                  >
                    <Box
                      sx={{
                        flexShrink: 0,
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        bgcolor: 'rgba(229,9,20,0.15)',
                        border: '1px solid rgba(229,9,20,0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                      }}
                    >
                      <step.icon className='text-[#e50914]' />
                      <Box
                        component='span'
                        sx={{
                          position: 'absolute',
                          top: -6,
                          insetInlineStart: -6,
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          bgcolor: '#e50914',
                          color: '#fff',
                          fontSize: 11,
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {faDigits(index + 1)}
                      </Box>
                    </Box>
                    <Typography
                      sx={{ color: '#d1d5db', fontSize: 14, pt: 0.75 }}
                    >
                      {step.text}
                    </Typography>
                  </Box>
                )
              )}
            </Box>

            <Typography sx={{ color: '#9ca3af', fontSize: 13, mt: 2 }}>
              پس از دریافت کد در بله، این پنجره را ببندید و کد را در همین
              صفحه وارد کنید.
            </Typography>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
