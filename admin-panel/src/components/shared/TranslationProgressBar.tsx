import React, { useEffect } from 'react';
import {
  Box,
  Typography,
  LinearProgress,
  Paper,
  IconButton,
} from '@mui/material';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { X } from '@phosphor-icons/react';
import {
  setTranslationStatus,
  setTranslationProgress,
} from '../../store/slices/actorsSlice';
import { useSocket } from '../../context/SocketContext';

const TranslationProgressBar = () => {
  const dispatch = useAppDispatch();
  const { translationProcess } = useAppSelector((state) => state.actors);
  const { active, progress, current, total } = translationProcess;
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) return;

    const onStart = (data: { total: number }) => {
      dispatch(setTranslationStatus(true));
      dispatch(setTranslationProgress({ current: 0, total: data.total }));
    };

    const onProgress = (data: { current: number; total: number }) => {
      // Normalize to 100% since backend simply sends counts
      dispatch(setTranslationProgress(data));
    };

    const onComplete = (data: {
      total: number;
      processed: number;
      errors: number;
    }) => {
      dispatch(
        setTranslationProgress({ current: data.total, total: data.total })
      );
      // Keep it visible for 3 seconds so user sees "100%"
      setTimeout(() => {
        dispatch(setTranslationStatus(false));
      }, 3000);
    };

    socket.on('translation_start', onStart);
    socket.on('translation_progress', onProgress);
    socket.on('translation_complete', onComplete);

    return () => {
      socket.off('translation_start', onStart);
      socket.off('translation_progress', onProgress);
      socket.off('translation_complete', onComplete);
    };
  }, [socket, dispatch]);

  if (!active) return null;

  return (
    <Paper
      elevation={10}
      sx={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        p: 2,
        borderRadius: 0,
        bgcolor: 'rgba(21, 26, 35, 0.95)',
        backdropFilter: 'blur(10px)',
        borderTop: '1px solid rgba(0, 240, 255, 0.2)',
      }}
    >
      <Box
        sx={{
          maxWidth: 1200,
          mx: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Box sx={{ flexGrow: 1 }}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 1,
            }}
          >
            <Typography variant='body2' sx={{ color: '#fff', fontWeight: 600 }}>
              در حال ترجمه اطلاعات بازیگران...
            </Typography>
            <Typography variant='body2' sx={{ color: '#00F0FF' }}>
              {current} از {total} ({progress}%)
            </Typography>
          </Box>
          <LinearProgress
            variant='determinate'
            value={progress}
            sx={{
              height: 8,
              borderRadius: 4,
              bgcolor: 'rgba(255,255,255,0.1)',
              '& .MuiLinearProgress-bar': {
                bgcolor: '#00F0FF',
                backgroundImage:
                  'linear-gradient(45deg, rgba(255,255,255,.15) 25%, transparent 25%, transparent 50%, rgba(255,255,255,.15) 50%, rgba(255,255,255,.15) 75%, transparent 75%, transparent)',
                backgroundSize: '1rem 1rem',
                animation: 'progress-bar-stripes 1s linear infinite',
              },
            }}
          />
        </Box>
        <IconButton
          size='small'
          onClick={() => dispatch(setTranslationStatus(false))}
          sx={{
            color: 'text.secondary',
            '&:hover': { color: '#fff', bgcolor: 'rgba(255,255,255,0.1)' },
          }}
        >
          <X size={20} />
        </IconButton>
      </Box>
      <style>
        {`
          @keyframes progress-bar-stripes {
            0% { background-position: 1rem 0; }
            100% { background-position: 0 0; }
          }
        `}
      </style>
    </Paper>
  );
};

export default TranslationProgressBar;
