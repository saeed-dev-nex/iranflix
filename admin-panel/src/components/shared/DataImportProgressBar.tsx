import React, { useEffect } from 'react';
import {
  Box,
  Typography,
  LinearProgress,
  Paper,
  IconButton,
} from '@mui/material';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { X, CloudArrowDown } from '@phosphor-icons/react';
import {
  setImportStatus,
  updateImportProgress,
} from '../../store/slices/importSlice';
import { useSocket } from '../../context/SocketContext';

const DataImportProgressBar = () => {
  const dispatch = useAppDispatch();
  // @ts-expect-error state types are not yet updated with import slice
  const { active, percentage, message, type, title } = useAppSelector(
    (state) => state.import
  );
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) return;

    const onProgress = (data: {
      percentage: number;
      message: string;
      type: 'movie' | 'series';
      title?: string;
    }) => {
      dispatch(updateImportProgress(data));
      if (data.percentage === 100) {
        setTimeout(() => {
          dispatch(setImportStatus(false));
        }, 3000); // Hide after 3 seconds
      }
    };

    socket.on('import_progress', onProgress);

    return () => {
      socket.off('import_progress', onProgress);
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
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            color: '#00F0FF',
          }}
        >
          <CloudArrowDown size={32} weight='duotone' />
        </Box>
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
              {type === 'movie' ? 'در حال افزودن فیلم' : 'در حال افزودن سریال'}{' '}
              {title ? `: ${title}` : ''}
              <Typography
                component='span'
                sx={{ mx: 1, color: 'text.secondary' }}
              >
                - {message}
              </Typography>
            </Typography>
            <Typography variant='body2' sx={{ color: '#00F0FF' }}>
              {percentage}%
            </Typography>
          </Box>
          <LinearProgress
            variant='determinate'
            value={percentage}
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
          onClick={() => dispatch(setImportStatus(false))}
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

export default DataImportProgressBar;
