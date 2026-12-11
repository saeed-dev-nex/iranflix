'use client';

import React from 'react';
import {
  Box,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  Stack,
  Chip,
} from '@mui/material';
import {
  Play,
  LockKey,
  Crown,
  Warning,
  Subtitles,
} from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';

// Extended quality types to include 2K
export type StreamQuality = '480p' | '720p' | '1080p' | '2k' | '4k';

interface StreamLink {
  quality: StreamQuality;
  url: string;
  is_dubbed?: boolean;
}

interface QualitySelectorProps {
  open: boolean;
  streamLinks: StreamLink[];
  userPlan: string;
  onSelect: (quality: StreamQuality, isDubbed: boolean) => void;
  onClose: () => void;
  title?: string;
  isAuthenticated?: boolean;
  subtitles?: any[];
}

// Determine allowed qualities based on subscription plan
const getAllowedQualities = (plan: string): StreamQuality[] => {
  const p = plan.toLowerCase();
  // Diamond: All qualities including 2K and 4K
  if (p === 'diamond' || p === 'exclusive')
    return ['480p', '720p', '1080p', '2k', '4k'];
  // Gold: Up to 1080p
  if (p === 'gold' || p === 'special') return ['480p', '720p', '1080p'];
  // Silver: Up to 720p
  if (p === 'silver') return ['480p', '720p'];
  // Free: Only 480p
  return ['480p'];
};

// Quality metadata
const QUALITY_INFO: Record<
  StreamQuality,
  {
    label: string;
    desc: string;
    minPlan: string;
    bandwidth: string;
    color: string;
  }
> = {
  '480p': {
    label: 'SD - 480p',
    desc: 'کیفیت استاندارد',
    minPlan: 'Free',
    bandwidth: '~1.5 Mbps',
    color: '#888',
  },
  '720p': {
    label: 'HD - 720p',
    desc: 'کیفیت خوب',
    minPlan: 'Silver',
    bandwidth: '~3 Mbps',
    color: '#00cfde',
  },
  '1080p': {
    label: 'Full HD - 1080p',
    desc: 'کیفیت عالی',
    minPlan: 'Gold',
    bandwidth: '~5 Mbps',
    color: '#FF9F43',
  },
  '2k': {
    label: '2K - QHD',
    desc: 'کیفیت بسیار بالا',
    minPlan: 'Diamond',
    bandwidth: '~10 Mbps',
    color: '#A855F7',
  },
  '4k': {
    label: '4K - Ultra HD',
    desc: 'کیفیت فوق‌العاده',
    minPlan: 'Diamond',
    bandwidth: '~25 Mbps',
    color: '#D500F9',
  },
};

// Plan display names and colors
const PLAN_STYLES: Record<string, { name: string; color: string }> = {
  free: { name: 'رایگان', color: '#888' },
  silver: { name: 'نقره‌ای', color: '#00cfde' },
  gold: { name: 'طلایی', color: '#FF9F43' },
  diamond: { name: 'الماس', color: '#A855F7' },
};

const QualitySelector: React.FC<QualitySelectorProps> = ({
  open,
  streamLinks,
  userPlan,
  onSelect,
  onClose,
  title,
  isAuthenticated = true,
  subtitles = [],
}) => {
  const router = useRouter();
  const hasDubbed = streamLinks.some((l) => l.is_dubbed);
  const hasOriginal = streamLinks.some((l) => !l.is_dubbed);
  const [isDubbedTab, setIsDubbedTab] = React.useState(
    hasOriginal ? false : hasDubbed
  );

  const planKey = userPlan.toLowerCase();
  const currentPlanStyle = PLAN_STYLES[planKey] || PLAN_STYLES['free'];

  // Enhanced eligibility logic
  const checkLinkAccess = (quality: StreamQuality, isDubbed: boolean) => {
    const p = planKey;
    const isDiamond = p === 'diamond' || p === 'exclusive';
    const isGold = p === 'gold' || p === 'special';
    const isSilver = p === 'silver';

    if (isDubbed) {
      // Dubbed: Gold or Diamond only
      if (!isGold && !isDiamond) return false;
      // Gold Dubbed: 480p/720p
      if (isGold && (quality === '480p' || quality === '720p')) return true;
      // Diamond Dubbed: All
      if (isDiamond) return true;
      return false;
    }

    // Original: Standard logic
    if (isDiamond) return true;
    if (isGold) return ['480p', '720p', '1080p'].includes(quality);
    if (isSilver) return ['480p', '720p'].includes(quality);
    return quality === '480p';
  };

  // Get available links for current tab
  const filteredLinks = streamLinks.filter(
    (link) => !!link.is_dubbed === isDubbedTab
  );

  const availableQualities = filteredLinks.map((link) => link.quality);
  const allQualities: StreamQuality[] = ['480p', '720p', '1080p', '2k', '4k'];
  const displayQualities = allQualities.filter((q) =>
    availableQualities.includes(q)
  );

  const handleUpgrade = () => {
    onClose();
    router.push('/pricing');
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth='sm'
      fullWidth
      PaperProps={{
        sx: {
          background: 'linear-gradient(135deg, #1a1a1a 0%, #0a0a0a 100%)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 3,
          overflow: 'hidden',
        },
      }}
    >
      {/* Header */}
      <DialogTitle
        sx={{
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          pb: 2,
          background:
            'linear-gradient(90deg, rgba(229,9,20,0.1) 0%, transparent 100%)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: 2,
              background: 'linear-gradient(135deg, #e50914 0%, #b20710 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Play weight='fill' size={24} color='white' />
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant='h5' fontWeight='bold' color='white'>
              انتخاب کیفیت پخش
            </Typography>
            <Box
              sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 0.5 }}
            >
              {title && (
                <Typography variant='body2' color='text.secondary'>
                  {title}
                </Typography>
              )}
              {subtitles.length > 0 && (
                <>
                  <Box
                    sx={{
                      width: 4,
                      height: 4,
                      borderRadius: '50%',
                      bgcolor: 'rgba(255,255,255,0.2)',
                    }}
                  />
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.75,
                      bgcolor: 'rgba(229, 9, 20, 0.1)',
                      color: 'primary.main',
                      px: 1.5,
                      py: 0.5,
                      borderRadius: '12px',
                      border: '1px solid rgba(229, 9, 20, 0.2)',
                    }}
                  >
                    <Subtitles size={14} weight='fill' />
                    <Typography
                      variant='caption'
                      fontWeight='900'
                      sx={{ fontSize: '0.65rem', textTransform: 'uppercase' }}
                    >
                      {subtitles.length} زیرنویس در دسترس
                    </Typography>
                  </Box>
                </>
              )}
            </Box>
          </Box>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ pt: 3 }}>
        {/* Version Switcher (Dubbed / Original) */}
        {hasDubbed && hasOriginal && (
          <Box
            sx={{
              mb: 3,
              p: 0.5,
              bgcolor: 'rgba(255,255,255,0.05)',
              borderRadius: 3,
              display: 'flex',
              gap: 1,
            }}
          >
            <Button
              fullWidth
              variant={!isDubbedTab ? 'contained' : 'text'}
              onClick={() => setIsDubbedTab(false)}
              sx={{
                borderRadius: 2.5,
                py: 1.5,
                fontWeight: 'bold',
                bgcolor: !isDubbedTab ? 'rgba(255,255,255,0.1)' : 'transparent',
                color: !isDubbedTab ? 'white' : 'text.secondary',
                '&:hover': {
                  bgcolor: !isDubbedTab
                    ? 'rgba(255,255,255,0.15)'
                    : 'rgba(255,255,255,0.08)',
                },
              }}
            >
              نسخه اصلی
            </Button>
            <Button
              fullWidth
              variant={isDubbedTab ? 'contained' : 'text'}
              onClick={() => setIsDubbedTab(true)}
              sx={{
                borderRadius: 2.5,
                py: 1.5,
                fontWeight: 'bold',
                bgcolor: isDubbedTab ? 'rgba(255,255,255,0.1)' : 'transparent',
                color: isDubbedTab ? 'white' : 'text.secondary',
                '&:hover': {
                  bgcolor: isDubbedTab
                    ? 'rgba(255,255,255,0.15)'
                    : 'rgba(255,255,255,0.08)',
                },
              }}
            >
              دوبله فارسی
            </Button>
          </Box>
        )}
        {/* No qualities available warning */}
        {displayQualities.length === 0 && (
          <Box
            sx={{
              p: 4,
              textAlign: 'center',
              bgcolor: 'rgba(255,193,7,0.1)',
              borderRadius: 2,
              border: '1px solid rgba(255,193,7,0.3)',
            }}
          >
            <Warning size={48} color='#ffc107' />
            <Typography variant='h6' color='white' sx={{ mt: 2 }}>
              کیفیتی موجود نیست
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              لینک پخشی برای پلن شما در دسترس نیست. وارد شوید یا اشتراک خود
              را ارتقا دهید.
            </Typography>
          </Box>
        )}

        {/* Quality Options */}
        <Stack spacing={2}>
          {displayQualities.map((quality) => {
            const info = QUALITY_INFO[quality];
            // H4: the backend only returns plan-allowed qualities, so any
            // quality present here is playable. Client-side plan checks are
            // no longer the gate (they were bypassable and could disagree
            // with the server).
            const isAllowed = true;
            const isAccessible = isAllowed;

            return (
              <Box
                key={quality}
                sx={{ position: 'relative', overflow: 'hidden' }}
              >
                <Button
                  fullWidth
                  disabled={!isAccessible}
                  onClick={() => {
                    const selectedLink = filteredLinks.find(
                      (l) => l.quality === quality
                    );
                    if (selectedLink) {
                      onSelect(quality, isDubbedTab);
                    }
                  }}
                  sx={{
                    p: 2.5,
                    background: isAccessible
                      ? `linear-gradient(90deg, ${info.color}15 0%, ${info.color}08 100%)`
                      : 'rgba(255,255,255,0.03)',
                    border: '1px solid',
                    borderColor: isAccessible
                      ? `${info.color}50`
                      : 'rgba(255,255,255,0.1)',
                    borderRadius: 2,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    textTransform: 'none',
                    '&:hover': isAccessible
                      ? {
                          background: `linear-gradient(90deg, ${info.color}25 0%, ${info.color}15 100%)`,
                          borderColor: info.color,
                          transform: 'translateX(-4px)',
                          boxShadow: `0 4px 20px ${info.color}30`,
                        }
                      : {},
                    transition: 'all 0.3s ease',
                  }}
                >
                  {/* Quality Info */}
                  <Box sx={{ textAlign: 'right', flex: 1 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        mb: 0.5,
                      }}
                    >
                      <Typography
                        variant='h6'
                        fontWeight='bold'
                        color={isAccessible ? 'white' : 'text.disabled'}
                      >
                        {info.label}
                      </Typography>
                      {quality === '4k' && (
                        <Chip
                          label='HDR'
                          size='small'
                          sx={{
                            bgcolor: `${info.color}30`,
                            color: info.color,
                            fontWeight: 'bold',
                            fontSize: '0.65rem',
                            height: 20,
                          }}
                        />
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Typography
                        variant='caption'
                        color={
                          isAccessible ? 'text.secondary' : 'text.disabled'
                        }
                      >
                        {info.desc}
                      </Typography>
                      <Typography
                        variant='caption'
                        sx={{
                          color: isAccessible ? info.color : 'text.disabled',
                          opacity: 0.7,
                        }}
                      >
                        {info.bandwidth}
                      </Typography>
                    </Box>
                  </Box>

                  {/* Action/Status */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    {!isAllowed && (
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1,
                          bgcolor: 'rgba(255,193,7,0.1)',
                          border: '1px solid rgba(255,193,7,0.3)',
                          px: 2,
                          py: 0.5,
                          borderRadius: 1,
                          cursor: 'pointer',
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUpgrade();
                        }}
                      >
                        <LockKey size={16} color='#ffc107' />
                        <Typography
                          variant='caption'
                          color='#ffc107'
                          fontWeight='bold'
                        >
                          {isDubbedTab &&
                          (planKey === 'free' || planKey === 'silver')
                            ? 'Special'
                            : info.minPlan}
                        </Typography>
                      </Box>
                    )}

                    {isAccessible && (
                      <Box
                        sx={{
                          bgcolor: info.color,
                          borderRadius: '50%',
                          width: 44,
                          height: 44,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: `0 0 20px ${info.color}50`,
                        }}
                      >
                        <Play weight='fill' size={22} color='white' />
                      </Box>
                    )}
                  </Box>
                </Button>
              </Box>
            );
          })}
        </Stack>

        {/* Current Plan Info */}
        <Box
          sx={{
            mt: 3,
            p: 2,
            background: `linear-gradient(90deg, ${currentPlanStyle.color}10 0%, transparent 100%)`,
            border: `1px solid ${currentPlanStyle.color}30`,
            borderRadius: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Crown size={24} color={currentPlanStyle.color} weight='fill' />
            <Box>
              <Typography variant='body2' color='text.secondary'>
                اشتراک فعلی شما
              </Typography>
              <Typography
                variant='h6'
                fontWeight='bold'
                sx={{ color: currentPlanStyle.color }}
              >
                {currentPlanStyle.name}
              </Typography>
            </Box>
          </Box>

          {userPlan.toLowerCase() !== 'diamond' && (
            <Button
              variant='outlined'
              size='small'
              onClick={handleUpgrade}
              sx={{
                borderColor: currentPlanStyle.color,
                color: currentPlanStyle.color,
                '&:hover': {
                  borderColor: currentPlanStyle.color,
                  bgcolor: `${currentPlanStyle.color}20`,
                },
              }}
            >
              ارتقا اشتراک
            </Button>
          )}
        </Box>

        {/* Keyboard Shortcuts Hint */}
        <Typography
          variant='caption'
          color='text.disabled'
          sx={{ display: 'block', textAlign: 'center', mt: 2 }}
        >
          پس از شروع پخش، می‌توانید کیفیت را از منوی تنظیمات پلیر تغییر دهید
        </Typography>
      </DialogContent>
    </Dialog>
  );
};

export default QualitySelector;
