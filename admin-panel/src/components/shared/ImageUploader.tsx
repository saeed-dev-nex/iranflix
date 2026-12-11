import React, { useState, useRef, useCallback } from 'react';
import {
  Box,
  Typography,
  CircularProgress,
  IconButton,
  TextField,
  Button,
  useTheme,
  alpha,
} from '@mui/material';
import {
  CloudArrowUp,
  Image as ImageIcon,
  Trash,
  PencilSimple,
  Link as LinkIcon,
} from '@phosphor-icons/react';
import axios from '../../config/axios';
import toast from 'react-hot-toast';

interface ImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  height?: number | string;
  aspectRatio?: string;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({
  value,
  onChange,
  label = 'تصویر',
  height = 300,
  aspectRatio,
}) => {
  const theme = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [tempUrl, setTempUrl] = useState('');

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await uploadFile(e.target.files[0]);
    }
  };

  const uploadFile = async (file: File) => {
    setLoading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await axios.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        onChange(response.data.url);
        toast.success('تصویر با موفقیت آپلود شد');
      }
    } catch (error) {
      console.error('Upload failed:', error);
      toast.error('آپلود تصویر انجام نشد');
    } finally {
      setLoading(false);
    }
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await uploadFile(e.dataTransfer.files[0]);
    }
  }, []);

  const handleUrlSubmit = () => {
    if (tempUrl) {
      onChange(tempUrl);
      setShowUrlInput(false);
      setTempUrl('');
    }
  };

  return (
    <Box sx={{ width: '100%' }}>
      <Typography
        variant='subtitle2'
        color='text.secondary'
        gutterBottom
        fontWeight={600}
      >
        {label}
      </Typography>

      {!value ? (
        <Box
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          sx={{
            position: 'relative',
            width: '100%',
            height: height,
            border: `2px dashed ${
              dragActive ? theme.palette.primary.main : theme.palette.divider
            }`,
            borderRadius: 3,
            bgcolor: dragActive
              ? alpha(theme.palette.primary.main, 0.05)
              : 'background.paper',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.3s ease',
            cursor: 'pointer',
            overflow: 'hidden',
            aspectRatio: aspectRatio,
            '&:hover': {
              borderColor: theme.palette.primary.main,
              bgcolor: alpha(theme.palette.text.primary, 0.02),
            },
          }}
          onClick={() => !showUrlInput && fileInputRef.current?.click()}
        >
          {loading ? (
            <CircularProgress size={40} />
          ) : showUrlInput ? (
            <Box
              sx={{ p: 3, width: '100%', maxWidth: 400 }}
              onClick={(e) => e.stopPropagation()}
            >
              <TextField
                fullWidth
                size='small'
                label='لینک تصویر'
                value={tempUrl}
                onChange={(e) => setTempUrl(e.target.value)}
                placeholder='https://example.com/image.jpg'
                sx={{ mb: 2 }}
                autoFocus
              />
              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                <Button
                  size='small'
                  color='inherit'
                  onClick={() => setShowUrlInput(false)}
                >
                  انصراف
                </Button>
                <Button
                  size='small'
                  variant='contained'
                  onClick={handleUrlSubmit}
                  disabled={!tempUrl}
                >
                  تایید
                </Button>
              </Box>
            </Box>
          ) : (
            <>
              <Box
                sx={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  bgcolor: alpha(theme.palette.primary.main, 0.1),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mb: 2,
                }}
              >
                <CloudArrowUp
                  size={32}
                  color={theme.palette.primary.main}
                  weight='duotone'
                />
              </Box>
              <Typography variant='body1' fontWeight={600} gutterBottom>
                برای آپلود کلیک کنید یا فایل را اینجا رها کنید
              </Typography>
              <Typography variant='caption' color='text.secondary'>
                PNG, JPG, GIF تا ۵ مگابایت
              </Typography>

              <Button
                variant='text'
                startIcon={<LinkIcon />}
                size='small'
                sx={{ mt: 2 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowUrlInput(true);
                }}
              >
                یا وارد کردن لینک
              </Button>
            </>
          )}
        </Box>
      ) : (
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            height: height,
            borderRadius: 3,
            overflow: 'hidden',
            border: `1px solid ${theme.palette.divider}`,
            bgcolor: 'background.default',
            aspectRatio: aspectRatio,
            group: 'group',
            '&:hover .overlay': {
              opacity: 1,
            },
          }}
        >
          <img
            src={value}
            alt='Preview'
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />

          {/* Overlay Actions */}
          <Box
            className='overlay'
            sx={{
              position: 'absolute',
              inset: 0,
              bgcolor: alpha(theme.palette.common.black, 0.6),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              opacity: 0,
              transition: 'opacity 0.3s ease',
              backdropFilter: 'blur(4px)',
            }}
          >
            <Button
              variant='contained'
              size='small'
              startIcon={<PencilSimple />}
              onClick={() => fileInputRef.current?.click()}
              sx={{
                bgcolor: 'white',
                color: 'black',
                '&:hover': { bgcolor: 'grey.200' },
              }}
            >
              تغییر
            </Button>
            <IconButton
              sx={{
                bgcolor: 'error.main',
                color: 'white',
                '&:hover': { bgcolor: 'error.dark' },
              }}
              onClick={() => onChange('')}
            >
              <Trash />
            </IconButton>
          </Box>
        </Box>
      )}

      {/* Hidden File Input */}
      <input
        type='file'
        ref={fileInputRef}
        style={{ display: 'none' }}
        accept='image/png, image/jpeg, image/jpg, image/gif'
        onChange={handleFileSelect}
      />
    </Box>
  );
};

export default ImageUploader;
