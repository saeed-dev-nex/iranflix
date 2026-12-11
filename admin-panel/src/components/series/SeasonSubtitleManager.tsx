import React, { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  IconButton,
  TextField,
  MenuItem,
  Paper,
  Chip,
  Stack,
  Alert,
  CircularProgress,
} from '@mui/material';
import { Plus, Trash, Star, Upload } from '@phosphor-icons/react';
import axios from '../../config/axios';

import { toast } from '../../utils/notify';

interface Subtitle {
  lang: string;
  url: string;
  label: string;
  quality?: '480p' | '720p' | '1080p' | '4k' | 'Unknown';
  is_default: boolean;
}

interface SubtitleManagerProps {
  subtitles: Subtitle[];
  onUpdate: (subtitles: Subtitle[]) => void;
}

const SubtitleManager: React.FC<SubtitleManagerProps> = ({
  subtitles = [],
  onUpdate,
}) => {
  const [newSubtitle, setNewSubtitle] = useState<Partial<Subtitle>>({
    lang: 'fa',
    label: '',
    quality: 'Unknown',
    is_default: false,
  });
  const [uploading, setUploading] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!newSubtitle.label) {
      toast.error('لطفاً برچسب زیرنویس را وارد کنید');
      return;
    }

    const formData = new FormData();
    formData.append('subtitle', file);

    setUploading(true);
    try {
      const response = await axios.post('/subtitles/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (response.data.status === 'success') {
        const uploadedUrl = response.data.data.url;

        const subtitle: Subtitle = {
          lang: newSubtitle.lang || 'fa',
          url: uploadedUrl,
          label: newSubtitle.label || file.name,
          quality: newSubtitle.quality || 'Unknown',
          is_default: subtitles.length === 0,
        };

        onUpdate([...subtitles, subtitle]);

        // Reset form
        setNewSubtitle({
          lang: 'fa',
          label: '',
          quality: 'Unknown',
          is_default: false,
        });

        toast.success('زیرنویس با موفقیت آپلود و به لیست اضافه شد.');
      }
    } catch (error) {
      toast.error('خطا در آپلود زیرنویس');
    } finally {
      setUploading(false);
    }
  };

  const handleAddSubtitle = () => {
    if (!newSubtitle.url || !newSubtitle.label) {
      toast.error('لطفاً URL و برچسب را وارد کنید');
      return;
    }

    const subtitle: Subtitle = {
      lang: newSubtitle.lang || 'fa',
      url: newSubtitle.url,
      label: newSubtitle.label,
      quality: newSubtitle.quality || 'Unknown',
      is_default: subtitles.length === 0,
    };

    onUpdate([...subtitles, subtitle]);

    // Reset form
    setNewSubtitle({
      lang: 'fa',
      label: '',
      quality: 'Unknown',
      is_default: false,
    });
  };

  const handleRemoveSubtitle = (index: number) => {
    const removed = subtitles[index];
    const updated = subtitles.filter((_, i) => i !== index);

    // If we removed the default subtitle, make the first one default
    if (removed.is_default && updated.length > 0) {
      updated[0].is_default = true;
    }

    onUpdate(updated);
  };

  const handleSetDefault = (index: number) => {
    const updated = subtitles.map((sub, i) => ({
      ...sub,
      is_default: i === index,
    }));
    onUpdate(updated);
  };

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant='h6' fontWeight='bold' sx={{ mb: 2 }}>
        مدیریت زیرنویس‌ها
      </Typography>

      {/* Existing Subtitles */}
      {subtitles.length > 0 ? (
        <Stack spacing={2} sx={{ mb: 3 }}>
          {subtitles.map((subtitle, index) => (
            <Paper
              key={index}
              sx={{
                p: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                bgcolor: subtitle.is_default
                  ? 'rgba(255, 215, 0, 0.1)'
                  : 'background.paper',
                border: subtitle.is_default
                  ? '1px solid rgba(255, 215, 0, 0.3)'
                  : '1px solid rgba(255,255,255,0.05)',
              }}
            >
              <Box sx={{ flexGrow: 1 }}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    mb: 0.5,
                  }}
                >
                  <Typography variant='subtitle1' fontWeight='medium'>
                    {subtitle.label}
                  </Typography>
                  {subtitle.is_default && (
                    <Chip
                      label='پیش‌فرض'
                      size='small'
                      color='warning'
                      icon={<Star weight='fill' />}
                    />
                  )}
                </Box>
                <Stack direction='row' spacing={1}>
                  <Chip label={subtitle.lang.toUpperCase()} size='small' />
                  {subtitle.quality && subtitle.quality !== 'Unknown' && (
                    <Chip
                      label={subtitle.quality}
                      size='small'
                      color='primary'
                    />
                  )}
                </Stack>
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                {!subtitle.is_default && (
                  <Button
                    size='small'
                    variant='outlined'
                    startIcon={<Star />}
                    onClick={() => handleSetDefault(index)}
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    پیش‌فرض
                  </Button>
                )}
                <IconButton aria-label='حذف'
                  size='small'
                  color='error'
                  onClick={() => handleRemoveSubtitle(index)}
                >
                  <Trash />
                </IconButton>
              </Box>
            </Paper>
          ))}
        </Stack>
      ) : (
        <Alert severity='info' sx={{ mb: 3 }}>
          هیچ زیرنویسی برای این مورد اضافه نشده است
        </Alert>
      )}

      {/* Add New Subtitle */}
      <Paper sx={{ p: 3, bgcolor: 'background.paper' }}>
        <Typography variant='subtitle1' fontWeight='bold' sx={{ mb: 2 }}>
          افزودن زیرنویس جدید
        </Typography>

        <Stack spacing={2}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              select
              label='زبان'
              value={newSubtitle.lang}
              onChange={(e) =>
                setNewSubtitle({ ...newSubtitle, lang: e.target.value })
              }
              sx={{ width: 150 }}
              size='small'
            >
              <MenuItem value='fa'>فارسی</MenuItem>
              <MenuItem value='en'>English</MenuItem>
              <MenuItem value='ar'>العربية</MenuItem>
              <MenuItem value='tr'>Türkçe</MenuItem>
              <MenuItem value='fr'>Français</MenuItem>
              <MenuItem value='es'>Español</MenuItem>
              <MenuItem value='de'>Deutsch</MenuItem>
            </TextField>

            <TextField
              select
              label='کیفیت'
              value={newSubtitle.quality}
              onChange={(e) =>
                setNewSubtitle({
                  ...newSubtitle,
                  quality: e.target.value as any,
                })
              }
              sx={{ width: 150 }}
              size='small'
            >
              <MenuItem value='Unknown'>نامشخص</MenuItem>
              <MenuItem value='480p'>480p</MenuItem>
              <MenuItem value='720p'>720p</MenuItem>
              <MenuItem value='1080p'>1080p</MenuItem>
              <MenuItem value='4k'>4K</MenuItem>
            </TextField>

            <TextField
              fullWidth
              label='برچسب'
              value={newSubtitle.label}
              onChange={(e) =>
                setNewSubtitle({ ...newSubtitle, label: e.target.value })
              }
              placeholder='مثال: فارسی - کیفیت بالا'
              size='small'
            />
          </Box>

          <TextField
            fullWidth
            label='URL زیرنویس'
            value={newSubtitle.url || ''}
            onChange={(e) =>
              setNewSubtitle({ ...newSubtitle, url: e.target.value })
            }
            placeholder='https://example.com/subtitle.vtt یا /uploads/subtitles/file.vtt'
            size='small'
          />

          <Box
            sx={{ display: 'flex', gap: 2, justifyContent: 'space-between' }}
          >
            <Button
              variant='outlined'
              component='label'
              startIcon={
                uploading ? <CircularProgress size={20} /> : <Upload />
              }
              disabled={uploading}
            >
              {uploading ? 'در حال آپلود...' : 'آپلود فایل'}
              <input
                type='file'
                hidden
                accept='.vtt,.srt'
                onChange={handleFileUpload}
              />
            </Button>

            <Button
              variant='contained'
              startIcon={<Plus />}
              onClick={handleAddSubtitle}
              disabled={!newSubtitle.url || !newSubtitle.label}
              sx={{
                background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
                color: '#fff',
              }}
            >
              افزودن از URL
            </Button>
          </Box>
        </Stack>
      </Paper>
    </Box>
  );
};

export default SubtitleManager;
