'use client';

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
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
  ListItemIcon,
  ListItemText,
  Divider,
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
  Subtitles,
  SpeakerSimpleHigh,
  Check,
  Download,
  Warning,
  Upload,
  LockKey,
} from '@phosphor-icons/react';
import { toast } from 'react-hot-toast';
import { useSession } from 'next-auth/react';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';
import { recordWatchHistory } from '@/lib/api';

// Extended quality types to include 2K
export type StreamQuality = '480p' | '720p' | '1080p' | '2k' | '4k';

interface StreamLink {
  quality: StreamQuality;
  url: string;
  is_dubbed?: boolean;
}

interface VideoPlayerProps {
  streamLinks: StreamLink[];
  poster?: string;
  title?: string;
  onClose: () => void;
  userPlan?: string;
  selectedQuality: StreamQuality;
  selectedIsDubbed?: boolean;
  subtitles?: {
    lang: string;
    url: string;
    label: string;
    is_default?: boolean;
  }[];
  contentId: string;
  contentType: 'Movie' | 'TVSeries' | 'Episode';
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
const checkLinkAccess = (
  quality: StreamQuality,
  plan: string,
  isDubbed: boolean
): boolean => {
  const p = plan.toLowerCase();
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
  return quality === '480p'; // Free
};

// Check if URL is an MKV file
const isMkvUrl = (url: string): boolean => {
  const urlLower = url.toLowerCase();
  return urlLower.includes('.mkv') || urlLower.endsWith('.mkv');
};

// Get the API base URL
const getApiBaseUrl = (): string => {
  // Use environment variable or default to localhost
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
};

// Generate proxy URL for external video files (especially MKV)
const getProxyUrl = (videoUrl: string, token?: string): string => {
  // Encode the URL to base64 for safe transmission
  const encodedUrl = btoa(videoUrl);
  let proxyUrl = `${getApiBaseUrl()}/stream/proxy?url=${encodeURIComponent(
    encodedUrl
  )}`;

  // Add token if available for authentication
  if (token) {
    proxyUrl += `&token=${encodeURIComponent(token)}`;
  }

  return proxyUrl;
};

// Get mime type for video URL
const getMimeType = (url: string): string => {
  const ext = url.split('.').pop()?.toLowerCase()?.split('?')[0] || '';
  const mimeTypes: Record<string, string> = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mkv: 'video/mp4', // When proxied, MKV can be played as video/mp4
    m3u8: 'application/x-mpegURL',
    mpd: 'application/dash+xml',
    ts: 'video/mp2t',
    avi: 'video/x-msvideo',
    mov: 'video/quicktime',
    wmv: 'video/x-ms-wmv',
  };
  return mimeTypes[ext] || 'video/mp4';
};

const EnhancedVideoPlayer: React.FC<VideoPlayerProps> = ({
  streamLinks,
  poster,
  title,
  onClose,
  userPlan = 'Free',
  selectedQuality,
  selectedIsDubbed = false,
  subtitles = [],
  contentId,
  contentType,
}) => {
  const { data: session } = useSession();
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const subtitleInputRef = useRef<HTMLInputElement>(null);

  // Get auth token from session
  const authToken = (session as any)?.user?.accessToken || '';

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
  const [error, setError] = useState<string | null>(null);
  const [isMkv, setIsMkv] = useState(false);

  // Quality state
  const [qualityAnchorEl, setQualityAnchorEl] = useState<null | HTMLElement>(
    null
  );
  const [currentQuality, setCurrentQuality] =
    useState<StreamQuality>(selectedQuality);
  const [currentSrc, setCurrentSrc] = useState<string>('');

  // Audio/Subtitle tracks
  const [audioTracks, setAudioTracks] = useState<
    { id: number; label: string; language: string; enabled: boolean }[]
  >([]);
  const [textTracks, setTextTracks] = useState<
    {
      id: number;
      label: string;
      language: string;
      mode: string;
      kind: string;
    }[]
  >([]);
  const [audioAnchorEl, setAudioAnchorEl] = useState<null | HTMLElement>(null);
  const [subtitleAnchorEl, setSubtitleAnchorEl] = useState<null | HTMLElement>(
    null
  );

  // Refs
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const savedTimeRef = useRef<number>(0);
  const wasPlayingRef = useRef<boolean>(false);

  const availableQualities = streamLinks.map((link) => link.quality);

  // Initialize player with selected quality and dubbed state
  useEffect(() => {
    const link = streamLinks.find(
      (l) => l.quality === selectedQuality && !!l.is_dubbed === selectedIsDubbed
    );
    if (link) {
      setCurrentQuality(selectedQuality);
      setCurrentSrc(link.url);
      setIsMkv(isMkvUrl(link.url));
    } else if (streamLinks.length > 0) {
      // Fallback to whatever matches selectedQuality if dubbed not found, or just first link
      const fallbackLink =
        streamLinks.find((l) => l.quality === selectedQuality) ||
        streamLinks[0];
      setCurrentQuality(fallbackLink.quality);
      setCurrentSrc(fallbackLink.url);
      setIsMkv(isMkvUrl(fallbackLink.url));
    }
  }, [streamLinks, selectedQuality, selectedIsDubbed]);

  // Initialize Video.js player
  useEffect(() => {
    if (!currentSrc || !videoContainerRef.current) return;

    // Wait for auth token before initializing (required for proxy)
    if (!authToken) {
      console.log('Waiting for auth token...');
      return;
    }

    // Check for token expiration
    try {
      const payload = JSON.parse(atob(authToken.split('.')[1]));
      const now = Math.floor(Date.now() / 1000);
      if (payload.exp && payload.exp < now) {
        setError(
          'نشست شما منقضی شده است. لطفا صفحه را رفرش کنید یا دوباره وارد شوید.'
        );
        setLoading(false);
        return;
      }
    } catch (e) {
      console.error('Error checking token expiration:', e);
    }

    // Check if MKV - use proxy for MKV files
    const mkvFile = isMkvUrl(currentSrc);
    setIsMkv(mkvFile);

    // Determine the video source URL
    // Use proxy for external URLs to handle CORS and MKV files
    const isExternalUrl =
      currentSrc.startsWith('http://') || currentSrc.startsWith('https://');
    const videoSourceUrl = isExternalUrl
      ? getProxyUrl(currentSrc, authToken)
      : currentSrc;

    console.log('Video Player Debug:', {
      originalUrl: currentSrc,
      isExternalUrl,
      proxyUrl: videoSourceUrl,
      hasToken: !!authToken,
      tokenLength: authToken?.length || 0,
    });

    // Create video element
    const videoElement = document.createElement('video');
    videoElement.className = 'video-js vjs-big-play-centered vjs-fill';
    videoElement.setAttribute('crossorigin', 'anonymous'); // Enable CORS
    videoContainerRef.current.appendChild(videoElement);

    // Initialize player with proxy URL for better format support
    const player = videojs(videoElement, {
      autoplay: false,
      controls: false, // We use custom controls
      responsive: true,
      fluid: false,
      fill: true,
      preload: 'auto',
      poster: poster,
      techOrder: ['html5'],
      html5: {
        vhs: {
          overrideNative: true,
          enableLowInitialPlaylist: true,
        },
        nativeAudioTracks: false,
        nativeVideoTracks: false,
        nativeTextTracks: false,
      },
      sources: [
        {
          src: videoSourceUrl,
          type: 'video/mp4', // Proxy sends as video/mp4
        },
      ],
    });

    playerRef.current = player;

    // Event listeners
    player.on('loadedmetadata', () => {
      setDuration(player.duration() || 0);
      setLoading(false);

      // Restore time position if switching quality
      if (savedTimeRef.current > 0) {
        player.currentTime(savedTimeRef.current);
        savedTimeRef.current = 0;
      }

      // Resume playback if was playing
      if (wasPlayingRef.current) {
        player.play()?.catch(console.error);
        setPlaying(true);
        wasPlayingRef.current = false;
      }

      // Update audio tracks
      const atr = player.audioTracks() as unknown as ArrayLike<{
        label: string;
        language: string;
        enabled: boolean;
      }>;
      if (atr && (atr as any).length > 0) {
        const tracks: typeof audioTracks = [];
        for (let i = 0; i < (atr as any).length; i++) {
          const track = (atr as any)[i];
          tracks.push({
            id: i,
            label: track.label || `Audio ${i + 1}`,
            language: track.language || 'unknown',
            enabled: track.enabled || false,
          });
        }
        setAudioTracks(tracks);
      }

      // Update text tracks (subtitles)
      const ttr = player.textTracks() as unknown as ArrayLike<{
        kind: string;
        label: string;
        language: string;
        mode: string;
      }>;
      if (ttr && (ttr as any).length > 0) {
        const tracks: typeof textTracks = [];
        for (let i = 0; i < (ttr as any).length; i++) {
          const track = (ttr as any)[i];
          if (track.kind === 'subtitles' || track.kind === 'captions') {
            tracks.push({
              id: i,
              label: track.label || `Subtitle ${i + 1}`,
              language: track.language || 'unknown',
              mode: track.mode || 'disabled',
              kind: track.kind,
            });
          }
        }
        setTextTracks(tracks);
      }
    });

    player.on('timeupdate', () => {
      const currentTime = player.currentTime() || 0;
      const duration = player.duration() || 0;
      setCurrentTime(currentTime);
      setProgress((currentTime / duration) * 100);

      // Update buffered
      const bufferedRanges = player.buffered();
      if (bufferedRanges && bufferedRanges.length > 0) {
        const bufferedEnd = bufferedRanges.end(bufferedRanges.length - 1);
        setBuffered((bufferedEnd / duration) * 100);
      }
    });

    player.on('play', () => {
      setPlaying(true);
      setLoading(false);
    });

    player.on('pause', () => setPlaying(false));
    player.on('ended', () => setPlaying(false));
    player.on('waiting', () => setLoading(true));
    player.on('canplay', () => setLoading(false));

    player.on('error', () => {
      const videoError = player.error();
      console.error('Video.js error details:', {
        code: videoError?.code,
        message: videoError?.message,
        details: videoError,
      });
      console.error('Video source URL:', videoSourceUrl);
      console.error('Subtitles:', subtitles);

      // Provide more detailed error message
      let errorMessage = 'خطا در پخش ویدیو. ';

      if (videoError) {
        switch (videoError.code) {
          case 1: // MEDIA_ERR_ABORTED
            errorMessage += 'پخش متوقف شد.';
            break;
          case 2: // MEDIA_ERR_NETWORK
            errorMessage +=
              'خطای شبکه. لطفا اتصال اینترنت خود را بررسی کنید. (Code 2)';
            break;
          case 3: // MEDIA_ERR_DECODE
            errorMessage +=
              'فرمت ویدیو پشتیبانی نمی‌شود یا فایل خراب است. (Code 3)';
            break;
          case 4: // MEDIA_ERR_SRC_NOT_SUPPORTED
            errorMessage +=
              'منبع ویدیو پشتیبانی نمی‌شود یا در دسترس نیست. (Code 4)';
            break;
          default:
            errorMessage += `کد خطا: ${videoError.code}`;
        }
      }

      setError(errorMessage);
      setLoading(false);
    });

    return () => {
      if (playerRef.current) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [currentSrc, poster, authToken]);

  // Convert SRT to VTT
  const srtToVtt = (srt: string): string => {
    // Basic conversion:
    // 1. Add WEBVTT header
    // 2. Convert comma in timestamps to dots (00:00:00,000 -> 00:00:00.000)
    let vtt = 'WEBVTT\n\n' + srt;
    vtt = vtt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    return vtt;
  };

  // Check if URL is SRT
  const isSrt = (url: string) => url.toLowerCase().endsWith('.srt');

  // Load external subtitles
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !subtitles || subtitles.length === 0) {
      console.log('Skip subtitle loading:', {
        hasPlayer: !!player,
        hasSubtitles: !!subtitles,
        subtitleCount: subtitles?.length || 0,
      });
      return;
    }

    console.log('Loading subtitles:', subtitles);

    // Use a flag to prevent multiple calls
    const loadSubtitles = async () => {
      // Create a map of existing tracks to avoid duplicates
      const existingTracks = new Set();
      const tracks = player.remoteTextTracks();
      for (let i = 0; i < tracks.length; i++) {
        existingTracks.add(tracks[i].src);
      }

      for (const sub of subtitles) {
        if (!existingTracks.has(sub.url)) {
          let src = sub.url;

          // Handle SRT conversion
          if (isSrt(sub.url)) {
            try {
              console.log('Converting SRT to VTT:', sub.url);
              const response = await fetch(sub.url);
              const text = await response.text();
              const vttText = srtToVtt(text);
              const blob = new Blob([vttText], { type: 'text/vtt' });
              src = URL.createObjectURL(blob);
              console.log('SRT converted successfully');
            } catch (err) {
              console.error('Failed to convert SRT to VTT:', err);
              continue; // Skip this subtitle
            }
          }

          player.addRemoteTextTrack(
            {
              kind: 'subtitles',
              src: src,
              srclang: sub.lang,
              label: sub.label,
              default: sub.is_default,
            },
            false
          );
          console.log('Added subtitle track:', sub.label);
        }
      }

      // Update the textTracks state after adding all subtitles
      setTimeout(() => {
        const ttr = player.textTracks() as unknown as ArrayLike<{
          kind: string;
          label: string;
          language: string;
          mode: string;
        }>;

        if (ttr && (ttr as any).length > 0) {
          const tracks: typeof textTracks = [];
          for (let i = 0; i < (ttr as any).length; i++) {
            const track = (ttr as any)[i];
            if (track.kind === 'subtitles' || track.kind === 'captions') {
              tracks.push({
                id: i,
                label: track.label || `Subtitle ${i + 1}`,
                language: track.language || 'unknown',
                mode: track.mode || 'disabled',
                kind: track.kind,
              });
            }
          }
          setTextTracks(tracks);
          console.log('Updated text tracks state:', tracks);
        }
      }, 100);
    };

    loadSubtitles();
  }, [subtitles, currentSrc]); // Remove 'loading' dependency to run after player is ready

  // Handle play/pause
  const handlePlayPause = useCallback(() => {
    if (!playerRef.current) return;

    if (playing) {
      playerRef.current.pause();
    } else {
      playerRef.current.play()?.catch(console.error);
    }
  }, [playing]);

  // Handle seek
  const handleSeek = (_: Event, newValue: number | number[]) => {
    if (!playerRef.current) return;
    const seekTime =
      ((playerRef.current.duration() || 0) / 100) * (newValue as number);
    playerRef.current.currentTime(seekTime);
    setProgress(newValue as number);
  };

  // Handle volume change
  const handleVolumeChange = (_: Event, newValue: number | number[]) => {
    const vol = newValue as number;
    setVolume(vol);
    if (playerRef.current) {
      playerRef.current.volume(vol);
    }
    setMuted(vol === 0);
  };

  // Toggle mute
  const toggleMute = () => {
    if (!playerRef.current) return;
    const newMuted = !muted;
    setMuted(newMuted);
    playerRef.current.muted(newMuted);
    if (newMuted) {
      setVolume(0);
    } else {
      playerRef.current.volume(1);
      setVolume(1);
    }
  };

  // Handle quality change
  const handleQualityChange = (quality: StreamQuality) => {
    const link = streamLinks.find(
      (l) => l.quality === quality && !!l.is_dubbed === selectedIsDubbed
    );

    if (!link) {
      toast.error('این کیفیت برای این محتوا موجود نیست.');
      setQualityAnchorEl(null);
      return;
    }

    if (!checkLinkAccess(quality, userPlan, selectedIsDubbed)) {
      toast.error(
        'این کیفیت در اشتراک شما در دسترس نیست. لطفا اشتراک خود را ارتقا دهید.'
      );
      setQualityAnchorEl(null);
      return;
    }

    // Save current playback state
    savedTimeRef.current = playerRef.current?.currentTime() || 0;
    wasPlayingRef.current = !playerRef.current?.paused();

    setCurrentQuality(quality);
    setCurrentSrc(link.url);
    setQualityAnchorEl(null);
    setLoading(true);
    setError(null);
  };

  // Handle audio track change
  const handleAudioTrackChange = (trackId: number) => {
    if (!playerRef.current) return;
    const atr = playerRef.current.audioTracks() as any;
    if (atr) {
      for (let i = 0; i < (atr.length || 0); i++) {
        const track = atr[i];
        track.enabled = i === trackId;
      }
      // Update state
      const tracks = audioTracks.map((t, i) => ({
        ...t,
        enabled: i === trackId,
      }));
      setAudioTracks(tracks);
    }
    setAudioAnchorEl(null);
  };

  // Handle subtitle track change
  const handleSubtitleTrackChange = (trackId: number | null) => {
    if (!playerRef.current) return;
    const ttr = playerRef.current.textTracks() as any;
    if (ttr) {
      for (let i = 0; i < (ttr.length || 0); i++) {
        const track = ttr[i];
        if (track.kind === 'subtitles' || track.kind === 'captions') {
          track.mode = i === trackId ? 'showing' : 'disabled';
        }
      }
      // Update state
      const tracks = textTracks.map((t, i) => ({
        ...t,
        mode: i === trackId ? 'showing' : 'disabled',
      }));
      setTextTracks(tracks);
    }
    setSubtitleAnchorEl(null);
  };

  // Skip forward/backward
  const skip = (seconds: number) => {
    if (!playerRef.current) return;
    const currentTime = playerRef.current.currentTime() || 0;
    const duration = playerRef.current.duration() || 0;
    playerRef.current.currentTime(
      Math.max(0, Math.min(duration, currentTime + seconds))
    );
  };

  // Handle local subtitle upload
  const handleSubtitleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !playerRef.current) return;

    // Create a blob URL for the subtitle file
    const objectUrl = URL.createObjectURL(file);

    // Determine format based on extension (simple check)
    // Video.js handles VTT best, but often can handle SRT if browser supports it or via processing
    // For robust SRT support clientside usually requires a parser, but let's try adding it directly first.

    // Remove existing uploaded tracks to avoid clutter? Or just append.
    // Let's append and switch to it.

    const track = playerRef.current.addRemoteTextTrack(
      {
        kind: 'subtitles',
        label: file.name,
        src: objectUrl,
        srclang: 'user',
        default: true,
        mode: 'showing',
      },
      true
    ); // true = experimental manual cleanup? No, usually not needed.

    // Switch to this new track
    setTimeout(() => {
      if (!playerRef.current) return;
      const tracks = playerRef.current.textTracks() as any;
      if (tracks) {
        for (let i = 0; i < (tracks.length || 0); i++) {
          const track = tracks[i];
          if (track.label === file.name) {
            track.mode = 'showing';
          } else {
            track.mode = 'disabled';
          }
        }
      }
      toast.success('زیرنویس با موفقیت اضافه شد');
      setSubtitleAnchorEl(null);
    }, 100);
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

  // Periodically save watch history
  useEffect(() => {
    if (!authToken || !contentId || !playing) return;

    const saveInterval = setInterval(() => {
      if (playerRef.current) {
        const time = playerRef.current.currentTime() || 0;
        const dur = playerRef.current.duration() || 0;
        if (time > 0 && dur > 0) {
          recordWatchHistory(
            contentId,
            contentType,
            time,
            dur,
            authToken
          ).catch((err) => console.error('Error saving history:', err));
        }
      }
    }, 30000); // 30 seconds

    return () => clearInterval(saveInterval);
  }, [playing, authToken, contentId, contentType]);

  // Save history on pause
  useEffect(() => {
    if (!playing && playerRef.current && authToken && contentId) {
      const time = playerRef.current.currentTime() || 0;
      const dur = playerRef.current.duration() || 0;
      if (time > 0) {
        recordWatchHistory(contentId, contentType, time, dur, authToken).catch(
          (err) => console.error('Error saving history on pause:', err)
        );
      }
    }
  }, [playing, authToken, contentId, contentType]);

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

  // Download handler for MKV files
  const handleDownload = () => {
    if (currentSrc) {
      window.open(currentSrc, '_blank');
    }
  };

  // Get volume icon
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
      {/* Video Container */}
      <Box
        ref={videoContainerRef}
        sx={{
          width: '100%',
          height: '100%',
          '& .video-js': {
            width: '100%',
            height: '100%',
            bgcolor: 'transparent',
          },
          '& .vjs-tech': {
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          },
        }}
        onClick={handlePlayPause}
        onDoubleClick={toggleFullscreen}
      />

      {/* Loading Spinner Overlay */}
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

      {/* Error Overlay */}
      {error && (
        <Box
          sx={{
            position: 'absolute',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 2,
            p: 4,
            bgcolor: 'rgba(0,0,0,0.8)',
            borderRadius: 2,
            textAlign: 'center',
            maxWidth: '90%',
          }}
        >
          <Warning size={48} color='#ff9800' />
          <Typography variant='body1' color='white'>
            {error}
          </Typography>
          <Box
            sx={{
              display: 'flex',
              gap: 2,
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            {/* Retry button */}
            <IconButton
              onClick={() => {
                setError(null);
                setLoading(true);
                // Force re-render by toggling a state
                setCurrentSrc('');
                setTimeout(() => {
                  const link = streamLinks.find(
                    (l) => l.quality === currentQuality
                  );
                  if (link) setCurrentSrc(link.url);
                }, 100);
              }}
              sx={{
                color: 'white',
                bgcolor: 'primary.main',
                '&:hover': { bgcolor: 'primary.dark' },
                px: 3,
                borderRadius: 2,
              }}
            >
              <ArrowClockwise size={20} />
              <Typography variant='body2' sx={{ ml: 1 }}>
                تلاش مجدد
              </Typography>
            </IconButton>
            {/* Download button */}
            <IconButton
              onClick={handleDownload}
              sx={{
                color: 'white',
                bgcolor: 'grey.700',
                '&:hover': { bgcolor: 'grey.600' },
                px: 3,
                borderRadius: 2,
              }}
            >
              <Download size={20} />
              <Typography variant='body2' sx={{ ml: 1 }}>
                دانلود فایل
              </Typography>
            </IconButton>
          </Box>
        </Box>
      )}

      {/* Play Button Overlay (when paused) */}
      {!playing && !loading && !error && showControls && (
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

      {/* Top Bar - Title and Close */}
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
        {/* Progress Bar with Buffer */}
        <Box sx={{ position: 'relative', mb: 1 }}>
          {/* Buffer indicator */}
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

            {/* Volume Control */}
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

            {/* Time Display */}
            <Typography variant='body2' color='white' sx={{ minWidth: 100 }}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </Typography>
          </Stack>

          {/* Right Controls */}
          <Stack direction='row' alignItems='center' spacing={1}>
            {/* Hidden Subtitle Input */}
            <input
              type='file'
              ref={subtitleInputRef}
              onChange={handleSubtitleUpload}
              hidden
              accept='.srt,.vtt'
            />

            {/* Subtitle Button - Always show to allow upload */}
            <Tooltip title='زیرنویس'>
              <IconButton
                onClick={(e) => setSubtitleAnchorEl(e.currentTarget)}
                sx={{ color: 'white' }}
              >
                <Subtitles size={22} />
              </IconButton>
            </Tooltip>

            <Menu
              anchorEl={subtitleAnchorEl}
              open={Boolean(subtitleAnchorEl)}
              onClose={() => setSubtitleAnchorEl(null)}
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
              <MenuItem
                onClick={() => {
                  setSubtitleAnchorEl(null);
                  subtitleInputRef.current?.click();
                }}
              >
                <ListItemIcon>
                  <Upload size={18} color='white' />
                </ListItemIcon>
                <ListItemText>افزودن زیرنویس...</ListItemText>
              </MenuItem>

              <Divider sx={{ bgcolor: 'rgba(255,255,255,0.1)' }} />

              <MenuItem onClick={() => handleSubtitleTrackChange(null)}>
                <ListItemText>خاموش</ListItemText>
              </MenuItem>

              {textTracks.length > 0 && (
                <Divider sx={{ bgcolor: 'rgba(255,255,255,0.1)' }} />
              )}

              {textTracks.map((track) => (
                <MenuItem
                  key={track.id}
                  onClick={() => handleSubtitleTrackChange(track.id)}
                  selected={track.mode === 'showing'}
                >
                  {track.mode === 'showing' && (
                    <ListItemIcon>
                      <Check size={18} color='white' />
                    </ListItemIcon>
                  )}
                  <ListItemText>{track.label || track.language}</ListItemText>
                </MenuItem>
              ))}
            </Menu>

            {/* Audio Button - only show if multiple audio tracks */}
            {audioTracks.length > 1 && (
              <>
                <Tooltip title='صدا'>
                  <IconButton
                    onClick={(e) => setAudioAnchorEl(e.currentTarget)}
                    sx={{ color: 'white' }}
                  >
                    <SpeakerSimpleHigh size={22} />
                  </IconButton>
                </Tooltip>

                <Menu
                  anchorEl={audioAnchorEl}
                  open={Boolean(audioAnchorEl)}
                  onClose={() => setAudioAnchorEl(null)}
                  PaperProps={{
                    sx: {
                      bgcolor: 'rgba(20,20,20,0.95)',
                      backdropFilter: 'blur(10px)',
                      color: 'white',
                      border: '1px solid rgba(255,255,255,0.1)',
                      minWidth: 160,
                    },
                  }}
                >
                  {audioTracks.map((track) => (
                    <MenuItem
                      key={track.id}
                      onClick={() => handleAudioTrackChange(track.id)}
                      selected={track.enabled}
                    >
                      {track.enabled && (
                        <ListItemIcon>
                          <Check size={18} color='white' />
                        </ListItemIcon>
                      )}
                      <ListItemText>
                        {track.label || track.language}
                      </ListItemText>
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
              {subtitles.length > 0 && (
                <Box
                  sx={{
                    px: 2,
                    pb: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                  }}
                >
                  <Subtitles size={16} color='#e50914' weight='fill' />
                  <Typography
                    variant='caption'
                    fontWeight='bold'
                    sx={{ color: 'grey.300' }}
                  >
                    {subtitles.length} زیرنویس در دسترس
                  </Typography>
                </Box>
              )}
              <Divider sx={{ bgcolor: 'rgba(255,255,255,0.05)', mb: 1 }} />
              {(['480p', '720p', '1080p', '2k', '4k'] as StreamQuality[]).map(
                (q) => {
                  const isAvailable = availableQualities.includes(q);
                  const isAllowed = checkLinkAccess(
                    q,
                    userPlan,
                    selectedIsDubbed
                  );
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

            {/* Download Button for MKV */}
            {isMkv && (
              <Tooltip title='دانلود فایل'>
                <IconButton onClick={handleDownload} sx={{ color: 'white' }}>
                  <Download size={22} />
                </IconButton>
              </Tooltip>
            )}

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

export default EnhancedVideoPlayer;
