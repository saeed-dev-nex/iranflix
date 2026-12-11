'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box,
  IconButton,
  Typography,
  Slider,
  Stack,
  Menu,
  MenuItem,
  CircularProgress,
  Tooltip,
  Badge,
} from '@mui/material';
import {
  Play,
  Pause,
  SpeakerHigh,
  SpeakerNone,
  SpeakerLow,
  CornersOut,
  CornersIn,
  Gear,
  X,
  ArrowCounterClockwise,
  ArrowClockwise,
  Translate,
  MusicNotes,
} from '@phosphor-icons/react';
import { toast } from 'react-hot-toast';
import Hls from 'hls.js';

// Extended quality types to include 2K
export type StreamQuality = '480p' | '720p' | '1080p' | '2k' | '4k';

interface StreamLink {
  quality: StreamQuality;
  url: string;
}

export interface Subtitle {
  lang: string;
  url: string;
  label: string;
  is_default?: boolean;
}

interface VideoPlayerProps {
  streamLinks: StreamLink[];
  subtitles?: Subtitle[];
  poster?: string;
  title?: string;
  onClose: () => void;
  userPlan?: string;
  selectedQuality: StreamQuality;
}

// Quality display labels
const QUALITY_LABELS: Record<StreamQuality, { label: string; badge?: string }> =
  {
    '480p': { label: 'SD 480p', badge: 'SD' },
    '720p': { label: 'HD 720p', badge: 'HD' },
    '1080p': { label: 'Full HD 1080p', badge: 'FHD' },
    '2k': { label: '2K QHD', badge: '2K' },
    '4k': { label: '4K Ultra HD', badge: '4K' },
  };

// Determine allowed qualities based on subscription plan
const getAllowedQualities = (plan: string): StreamQuality[] => {
  const p = plan.toLowerCase();
  if (p === 'diamond' || p === 'exclusive')
    return ['480p', '720p', '1080p', '2k', '4k'];
  if (p === 'gold' || p === 'special') return ['480p', '720p', '1080p'];
  if (p === 'silver') return ['480p', '720p'];
  return ['480p']; // Free
};

const VideoPlayer: React.FC<VideoPlayerProps> = ({
  streamLinks,
  subtitles = [],
  poster,
  title,
  onClose,
  userPlan = 'Free',
  selectedQuality,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  // Playback state
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [progress, setProgress] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Quality state
  const [qualityAnchorEl, setQualityAnchorEl] = useState<null | HTMLElement>(
    null
  );
  const [currentQuality, setCurrentQuality] =
    useState<StreamQuality>(selectedQuality);

  // Audio & Subtitle State
  const [audioAnchorEl, setAudioAnchorEl] = useState<null | HTMLElement>(null);
  const [subtitleAnchorEl, setSubtitleAnchorEl] = useState<null | HTMLElement>(
    null
  );
  const [audioTracks, setAudioTracks] = useState<any[]>([]);
  const [currentAudioTrack, setCurrentAudioTrack] = useState<number>(-1);
  const [currentSubtitle, setCurrentSubtitle] = useState<number>(-1); // -1 = off

  // Refs
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const savedTimeRef = useRef<number>(0);
  const wasPlayingRef = useRef<boolean>(false);

  const allowedQualities = getAllowedQualities(userPlan);
  const availableQualities = streamLinks.map((link) => link.quality);

  const setupHls = (src: string) => {
    if (Hls.isSupported() && src.endsWith('.m3u8')) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }

      const hls = new Hls();
      hlsRef.current = hls;

      hls.loadSource(src);
      if (videoRef.current) {
        hls.attachMedia(videoRef.current);
      }

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        // Audio Tracks
        if (hls.audioTracks.length > 0) {
          setAudioTracks(hls.audioTracks);
          setCurrentAudioTrack(hls.audioTrack);
        }

        // Restore time if switching quality
        if (savedTimeRef.current > 0 && videoRef.current) {
          videoRef.current.currentTime = savedTimeRef.current;
          savedTimeRef.current = 0;
        }

        if (wasPlayingRef.current) {
          videoRef.current?.play().catch(console.error);
          setPlaying(true);
          wasPlayingRef.current = false;
        }
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              console.log('Network error, trying to recover...');
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.log('Media error, trying to recover...');
              hls.recoverMediaError();
              break;
            default:
              hls.destroy();
              break;
          }
        }
      });
    } else if (videoRef.current) {
      // Native support (Safari) or direct file
      videoRef.current.src = src;
      // Native audio tracks handling for Safari
      // Note: Safari exposes video.audioTracks which is standard HTML5 but only implemented in Safari/IE
    }
  };

  // Initialize player
  useEffect(() => {
    const link = streamLinks.find((l) => l.quality === currentQuality);
    if (link) {
      setupHls(link.url);
    } else if (streamLinks.length > 0) {
      // Fallback
      const first = streamLinks[0];
      setCurrentQuality(first.quality);
      setupHls(first.url);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
    };
  }, [currentQuality, streamLinks]);

  // Audio Track Switching
  const handleAudioChange = (trackId: number) => {
    if (hlsRef.current) {
      hlsRef.current.audioTrack = trackId;
      setCurrentAudioTrack(trackId);
      setAudioAnchorEl(null);
      toast.success('تراک صوتی تغییر کرد');
    }
  };

  // Subtitle Switching (Native TextTracks)
  const handleSubtitleChange = (index: number) => {
    if (videoRef.current) {
      const tracks = videoRef.current.textTracks;
      // Disable all first
      for (let i = 0; i < tracks.length; i++) {
        tracks[i].mode = 'hidden';
      }

      if (index >= 0 && tracks[index]) {
        tracks[index].mode = 'showing';
      }
      setCurrentSubtitle(index);
      setSubtitleAnchorEl(null);

      if (index >= 0) toast.success('زیرنویس فعال شد');
      else toast('زیرنویس غیرفعال شد');
    }
  };

  // Handle play/pause
  const handlePlayPause = useCallback(() => {
    if (videoRef.current) {
      if (playing) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch(console.error);
      }
      setPlaying(!playing);
    }
  }, [playing]);

  // Handle time update
  const handleTimeUpdate = useCallback(() => {
    if (videoRef.current) {
      const current = videoRef.current.currentTime;
      const total = videoRef.current.duration;
      setCurrentTime(current);
      setProgress((current / total) * 100);
      setDuration(total);

      // Update buffered progress
      if (videoRef.current.buffered.length > 0) {
        const bufferedEnd = videoRef.current.buffered.end(
          videoRef.current.buffered.length - 1
        );
        setBuffered((bufferedEnd / total) * 100);
      }
    }
  }, []);

  // Handle seek
  const handleSeek = (_: Event, newValue: number | number[]) => {
    if (videoRef.current) {
      const seekTime = (videoRef.current.duration / 100) * (newValue as number);
      videoRef.current.currentTime = seekTime;
      setProgress(newValue as number);
    }
  };

  // Handle volume change
  const handleVolumeChange = (_: Event, newValue: number | number[]) => {
    const vol = newValue as number;
    setVolume(vol);
    if (videoRef.current) {
      videoRef.current.volume = vol;
    }
    setMuted(vol === 0);
  };

  // Toggle mute
  const toggleMute = () => {
    if (videoRef.current) {
      const newMuted = !muted;
      setMuted(newMuted);
      videoRef.current.muted = newMuted;
      if (newMuted) {
        videoRef.current.volume = 0;
        setVolume(0);
      } else {
        videoRef.current.volume = 1;
        setVolume(1);
      }
    }
  };

  // Handle quality change with seamless transition
  const handleQualityChange = (quality: StreamQuality) => {
    if (quality === currentQuality) {
      setQualityAnchorEl(null);
      return;
    }

    if (!allowedQualities.includes(quality)) {
      toast.error(
        'این کیفیت در اشتراک شما در دسترس نیست. لطفا اشتراک خود را ارتقا دهید.'
      );
      setQualityAnchorEl(null);
      return;
    }

    // Save current playback state
    savedTimeRef.current = videoRef.current?.currentTime || 0;
    wasPlayingRef.current = !videoRef.current?.paused;

    setCurrentQuality(quality); // This triggers useEffect to reload source
    setQualityAnchorEl(null);
    setLoading(true);
  };

  const onLoadedMetadata = () => {
    setDuration(videoRef.current?.duration || 0);
    setLoading(false);
  };

  // Skip forward/backward
  const skip = (seconds: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(
        0,
        Math.min(
          videoRef.current.duration,
          videoRef.current.currentTime + seconds
        )
      );
    }
  };

  // Toggle fullscreen
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (error) {
      console.error('Fullscreen error:', error);
    }
  };

  // Handle fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Activity monitor for controls
  const handleMouseMove = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (playing) {
        setShowControls(false);
      }
    }, 3000);
  }, [playing]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault();
          handlePlayPause();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          skip(-10);
          break;
        case 'ArrowRight':
          e.preventDefault();
          skip(10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setVolume((prev) => Math.min(1, prev + 0.1));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume((prev) => Math.max(0, prev - 0.1));
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'Escape':
          if (!document.fullscreenElement) {
            onClose();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePlayPause, onClose]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, []);

  // Apply volume changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
    }
  }, [volume]);

  // Format time display
  const formatTime = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs
        .toString()
        .padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const VolumeIcon =
    muted || volume === 0
      ? SpeakerNone
      : volume < 0.5
      ? SpeakerLow
      : SpeakerHigh;

  return (
    <Box
      ref={containerRef}
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        bgcolor: 'black',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        cursor: showControls ? 'default' : 'none',
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => playing && setShowControls(false)}
    >
      <video
        ref={videoRef}
        poster={poster}
        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={onLoadedMetadata}
        onWaiting={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onPlaying={() => {
          setLoading(false);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onClick={handlePlayPause}
        onDoubleClick={toggleFullscreen}
        preload='auto'
        crossOrigin='anonymous'
        playsInline
      >
        {subtitles.map((sub, idx) => (
          <track
            key={idx}
            kind='subtitles'
            src={sub.url}
            srcLang={sub.lang}
            label={sub.label}
            default={sub.is_default}
          />
        ))}
      </video>

      {/* Loading Spinner */}
      {loading && (
        <Box
          sx={{
            position: 'absolute',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <CircularProgress sx={{ color: 'primary.main' }} size={60} />
          <Typography variant='body2' color='white'>
            در حال بارگذاری...
          </Typography>
        </Box>
      )}

      {/* Play Button Overlay */}
      {!playing && !loading && showControls && (
        <IconButton
          onClick={handlePlayPause}
          sx={{
            position: 'absolute',
            bgcolor: 'primary.main',
            color: 'white',
            p: 3,
            '&:hover': { bgcolor: 'primary.dark', transform: 'scale(1.1)' },
            transition: 'all 0.2s',
          }}
        >
          <Play weight='fill' size={48} />
        </IconButton>
      )}

      {/* Top Bar */}
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          background:
            'linear-gradient(to bottom, rgba(0,0,0,0.8), transparent)',
          p: 3,
          opacity: showControls ? 1 : 0,
          transition: 'opacity 0.3s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Typography
          variant='h6'
          color='white'
          fontWeight='bold'
          noWrap
          sx={{ flex: 1 }}
        >
          {title}
        </Typography>

        <IconButton
          onClick={onClose}
          sx={{
            color: 'white',
            bgcolor: 'rgba(0,0,0,0.5)',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' },
          }}
        >
          <X weight='bold' size={24} />
        </IconButton>
      </Box>

      {/* Bottom Controls */}
      <Box
        sx={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          background: 'linear-gradient(to top, rgba(0,0,0,0.9), transparent)',
          p: 3,
          opacity: showControls ? 1 : 0,
          transition: 'opacity 0.3s',
        }}
      >
        {/* Progress */}
        <Box sx={{ position: 'relative', mb: 1 }}>
          <Box
            sx={{
              position: 'absolute',
              top: '50%',
              left: 0,
              height: 4,
              width: `${buffered}%`,
              bgcolor: 'rgba(255,255,255,0.3)',
              borderRadius: 2,
              transform: 'translateY(-50%)',
            }}
          />
          <Slider
            size='small'
            value={progress}
            onChange={handleSeek}
            sx={{
              color: 'primary.main',
              height: 4,
              '& .MuiSlider-thumb': {
                width: 16,
                height: 16,
                transition: '0.2s',
                '&:hover, &.Mui-focusVisible': {
                  boxShadow: '0 0 0 8px rgba(229, 9, 20, 0.16)',
                },
              },
              '& .MuiSlider-rail': {
                bgcolor: 'rgba(255,255,255,0.2)',
              },
            }}
          />
        </Box>

        <Stack
          direction='row'
          alignItems='center'
          justifyContent='space-between'
        >
          {/* Left Controls */}
          <Stack direction='row' alignItems='center' spacing={1}>
            <IconButton onClick={handlePlayPause} sx={{ color: 'white' }}>
              {playing ? (
                <Pause weight='fill' size={28} />
              ) : (
                <Play weight='fill' size={28} />
              )}
            </IconButton>

            <Tooltip title='۱۰ ثانیه عقب'>
              <IconButton onClick={() => skip(-10)} sx={{ color: 'white' }}>
                <ArrowCounterClockwise size={24} />
              </IconButton>
            </Tooltip>

            <Tooltip title='۱۰ ثانیه جلو'>
              <IconButton onClick={() => skip(10)} sx={{ color: 'white' }}>
                <ArrowClockwise size={24} />
              </IconButton>
            </Tooltip>

            {/* Volume */}
            <Stack
              direction='row'
              alignItems='center'
              spacing={1}
              sx={{ width: 140 }}
            >
              <IconButton onClick={toggleMute} sx={{ color: 'white' }}>
                <VolumeIcon size={24} />
              </IconButton>
              <Slider
                size='small'
                value={volume}
                min={0}
                max={1}
                step={0.1}
                onChange={handleVolumeChange}
                sx={{
                  color: 'white',
                  width: 80,
                  '& .MuiSlider-thumb': { width: 12, height: 12 },
                }}
              />
            </Stack>

            <Typography variant='body2' color='white' sx={{ minWidth: 100 }}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </Typography>
          </Stack>

          {/* Right Controls */}
          <Stack direction='row' alignItems='center' spacing={1}>
            {/* Audio Track Selector */}
            {audioTracks.length > 1 && (
              <>
                <IconButton
                  onClick={(e) => setAudioAnchorEl(e.currentTarget)}
                  sx={{ color: 'white' }}
                >
                  <Badge
                    badgeContent={audioTracks.length}
                    color='primary'
                    variant='dot'
                  >
                    <MusicNotes size={24} />
                  </Badge>
                </IconButton>
                <Menu
                  anchorEl={audioAnchorEl}
                  open={Boolean(audioAnchorEl)}
                  onClose={() => setAudioAnchorEl(null)}
                  PaperProps={{
                    sx: { bgcolor: 'rgba(20,20,20,0.95)', color: 'white' },
                  }}
                >
                  {audioTracks.map((track, idx) => (
                    <MenuItem
                      key={idx}
                      selected={currentAudioTrack === idx}
                      onClick={() => handleAudioChange(idx)}
                    >
                      {track.name ||
                        `تراک صوتی ${idx + 1} (${track.lang || 'und'})`}
                    </MenuItem>
                  ))}
                </Menu>
              </>
            )}

            {/* Subtitle Selector */}
            {subtitles.length > 0 && (
              <>
                <IconButton
                  onClick={(e) => setSubtitleAnchorEl(e.currentTarget)}
                  sx={{ color: 'white' }}
                >
                  <Translate
                    size={24}
                    weight={currentSubtitle !== -1 ? 'fill' : 'regular'}
                  />
                </IconButton>
                <Menu
                  anchorEl={subtitleAnchorEl}
                  open={Boolean(subtitleAnchorEl)}
                  onClose={() => setSubtitleAnchorEl(null)}
                  PaperProps={{
                    sx: { bgcolor: 'rgba(20,20,20,0.95)', color: 'white' },
                  }}
                >
                  <MenuItem
                    selected={currentSubtitle === -1}
                    onClick={() => handleSubtitleChange(-1)}
                  >
                    خاموش
                  </MenuItem>
                  {subtitles.map((sub, idx) => (
                    <MenuItem
                      key={idx}
                      selected={currentSubtitle === idx}
                      onClick={() => handleSubtitleChange(idx)}
                    >
                      {sub.label}
                    </MenuItem>
                  ))}
                </Menu>
              </>
            )}

            {/* Quality Settings */}
            <IconButton
              onClick={(e) => setQualityAnchorEl(e.currentTarget)}
              sx={{
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                bgcolor: 'rgba(255,255,255,0.1)',
                borderRadius: 1,
                px: 1.5,
                '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' },
              }}
            >
              <Gear size={20} />
              <Typography variant='caption' fontWeight='bold'>
                {QUALITY_LABELS[currentQuality]?.badge || currentQuality}
              </Typography>
            </IconButton>

            <Menu
              anchorEl={qualityAnchorEl}
              open={Boolean(qualityAnchorEl)}
              onClose={() => setQualityAnchorEl(null)}
              anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
              transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
              PaperProps={{
                sx: {
                  bgcolor: 'rgba(20,20,20,0.95)',
                  backdropFilter: 'blur(10px)',
                  color: 'white',
                  border: '1px solid rgba(255,255,255,0.1)',
                  minWidth: 180,
                },
              }}
            >
              <Typography
                variant='caption'
                sx={{ px: 2, py: 1, color: 'grey.500', display: 'block' }}
              >
                کیفیت پخش
              </Typography>
              {(['480p', '720p', '1080p', '2k', '4k'] as StreamQuality[]).map(
                (q) => {
                  const isAvailable = availableQualities.includes(q);
                  const isAllowed = allowedQualities.includes(q);
                  const isAccessible = isAvailable && isAllowed;

                  return (
                    <MenuItem
                      key={q}
                      onClick={() => isAccessible && handleQualityChange(q)}
                      disabled={!isAccessible}
                      selected={currentQuality === q}
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        '&.Mui-selected': {
                          bgcolor: 'primary.main',
                          '&:hover': { bgcolor: 'primary.dark' },
                        },
                      }}
                    >
                      <span>{QUALITY_LABELS[q]?.label || q}</span>
                      {!isAvailable && (
                        <Typography variant='caption' color='error'>
                          ناموجود
                        </Typography>
                      )}
                      {isAvailable && !isAllowed && (
                        <Typography variant='caption' color='warning.main'>
                          🔒
                        </Typography>
                      )}
                    </MenuItem>
                  );
                }
              )}
            </Menu>

            {/* Fullscreen Toggle */}
            <Tooltip title={isFullscreen ? 'خروج از تمام صفحه' : 'تمام صفحه'}>
              <IconButton onClick={toggleFullscreen} sx={{ color: 'white' }}>
                {isFullscreen ? (
                  <CornersIn size={24} />
                ) : (
                  <CornersOut size={24} />
                )}
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>
    </Box>
  );
};

export default VideoPlayer;
