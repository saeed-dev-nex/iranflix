import React, { useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Typography,
  Avatar,
} from '@mui/material';
import { CloudArrowUpIcon, TrashIcon } from '@phosphor-icons/react';
import axios from '../../config/axios';
import ConfirmModal from './ConfirmModal';

import { notifyError } from '../../utils/notify';

interface ImageUploadProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  onRemove?: () => void;
}

const ImageUpload: React.FC<ImageUploadProps> = ({
  label,
  value,
  onChange,
  onRemove,
}) => {
  const [uploading, setUploading] = useState(false);
  const [tab, setTab] = useState(0); // 0: File, 1: URL
  const [urlInput, setUrlInput] = useState('');
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    setUploading(true);
    try {
      const response = await axios.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (response.data.success) {
        onChange(response.data.url);
      }
    } catch (error) {
      notifyError(error);
      setConfirmModal({
        open: true,
        title: 'خطا',
        message: 'آپلود تصویر با خطا مواجه شد.',
        type: 'error',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    } finally {
      setUploading(false);
    }
  };

  const handleUrlSubmit = async () => {
    if (!urlInput.trim()) return;

    setUploading(true);
    try {
      const response = await axios.post('/upload/url', {
        url: urlInput.trim(),
      });
      if (response.data.success) {
        onChange(response.data.url);
        setUrlInput('');
      }
    } catch (error) {
      notifyError(error);
      setConfirmModal({
        open: true,
        title: 'خطا',
        message:
          'آپلود تصویر از لینک با خطا مواجه شد. لطفا لینک را بررسی کنید.',
        type: 'error',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Box sx={{ mb: 2 }}>
      {label && (
        <Typography variant='subtitle2' sx={{ mb: 1 }}>
          {label}
        </Typography>
      )}

      {value ? (
        <Box sx={{ position: 'relative', width: 'fit-content' }}>
          <Avatar
            src={value}
            variant='rounded'
            sx={{ width: 120, height: 180, mb: 1, objectFit: 'cover' }}
          />
          <Button
            size='small'
            color='error'
            // startIcon={<TrashIcon />}
            aria-label='حذف تصویر'
            onClick={() => (onRemove ? onRemove() : onChange(''))}
            sx={{
              position: 'absolute',
              top: -10,
              right: -10,
              bgcolor: 'background.paper',
              boxShadow: 1,
              minWidth: 'auto',
              p: 0.5,
              borderRadius: '50%',
            }}
          >
            <TrashIcon size={16} />
          </Button>
        </Box>
      ) : (
        <Box sx={{ border: '1px solid #ddd', borderRadius: 2, p: 2 }}>
          <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <Button
              size='small'
              variant={tab === 0 ? 'contained' : 'outlined'}
              onClick={() => setTab(0)}
            >
              آپلود فایل
            </Button>
            <Button
              size='small'
              variant={tab === 1 ? 'contained' : 'outlined'}
              onClick={() => setTab(1)}
            >
              لینک تصویر
            </Button>
          </Box>

          {tab === 0 ? (
            <Button
              component='label'
              variant='outlined'
              startIcon={
                uploading ? (
                  <CircularProgress size={20} />
                ) : (
                  <CloudArrowUpIcon />
                )
              }
              disabled={uploading}
              sx={{
                width: '100%',
                height: 100,
                borderStyle: 'dashed',
                borderColor: 'text.secondary',
                color: 'text.secondary',
                flexDirection: 'column',
                gap: 1,
              }}
            >
              {uploading ? 'در حال آپلود...' : 'انتخاب تصویر از دستگاه'}
              <input
                type='file'
                hidden
                accept='image/*'
                onChange={handleFileChange}
              />
            </Button>
          ) : (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <input
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '4px',
                  border: '1px solid #ccc',
                  outline: 'none',
                }}
                placeholder='https://example.com/image.jpg'
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
              <Button
                variant='contained'
                onClick={handleUrlSubmit}
                disabled={uploading}
              >
                {uploading ? (
                  <CircularProgress size={24} color='inherit' />
                ) : (
                  'تایید'
                )}
              </Button>
            </Box>
          )}
        </Box>
      )}

      <ConfirmModal
        open={confirmModal.open}
        onClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
      />
    </Box>
  );
};

export default ImageUpload;
