import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  CircularProgress,
  Typography,
  Box,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import axios from '../../config/axios';
import { CloudArrowDown, MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import ConfirmModal from './ConfirmModal';

import { notifyError } from '../../utils/notify';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  type: 'movie' | 'series';
  onSuccess: () => void;
}

const ImportModal = ({ open, onClose, type, onSuccess }: ImportModalProps) => {
  /* Define a proper type for TMDB search result if possible, or use a loose type without explicit 'any' if acceptable */
  interface TMDBResult {
    id: string;
    title?: string;
    name?: string;
    poster_path?: string;
    release_date?: string;
    first_air_date?: string;
  }

  const [tabValue, setTabValue] = useState(0);
  const [tmdbId, setTmdbId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TMDBResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [autoTranslate, setAutoTranslate] = useState(false);
  const navigate = useNavigate();

  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'success' as 'success' | 'error' | 'warning' | 'info',
    onConfirm: () => {},
  });

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
    setError('');
  };

  const handleImportById = async (id: string) => {
    if (!id) return;

    try {
      setLoading(true);
      setError('');
      const endpoint = type === 'movie' ? '/movies/import' : '/series/import';
      await axios.post(endpoint, { tmdbId: id, autoTranslate });
      onSuccess();
      onClose();
      setTmdbId('');
      setSearchResults([]);
      setConfirmModal({
        open: true,
        title: 'موفقیت',
        message: 'محتوا با موفقیت وارد شد',
        type: 'success',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    } catch (err: unknown) {
      notifyError(err);
      const msg = (err as any).response?.data?.message || '';
      if (
        msg.includes('Movie already exists') ||
        msg.includes('Series already exists')
      ) {
        setError('این محتوا قبلاً در دیتابیس ثبت شده است.');
      } else {
        setError(msg || 'خطا در وارد کردن محتوا');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery) return;
    setLoading(true);
    setError('');
    try {
      const res = await axios.get(`/movies/search-tmdb`, {
        params: { query: searchQuery, type },
      });
      setSearchResults(res.data.data);
    } catch {
      setError('خطا در جستجو');
    } finally {
      setLoading(false);
    }
  };

  const handleManualCreate = () => {
    onClose();
    navigate(type === 'movie' ? '/films/new' : '/series/new');
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth='sm' fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CloudArrowDown size={24} color='#00F0FF' />
          افزودن {type === 'movie' ? 'فیلم' : 'سریال'}
        </DialogTitle>

        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            aria-label='import tabs'
          >
            <Tab label='جستجو در TMDB' />
            <Tab label='شناسه TMDB' />
            <Tab label='افزودن دستی' />
          </Tabs>
        </Box>

        <DialogContent sx={{ mt: 2, minHeight: 300 }}>
          {error && (
            <Typography
              color='error'
              align='center'
              sx={{
                mb: 2,
                bgcolor: 'rgba(255,0,0,0.1)',
                p: 1,
                borderRadius: 1,
              }}
            >
              {error}
            </Typography>
          )}

          {/* Tab 0: Search */}
          {tabValue === 0 && (
            <Box>
              <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                <TextField
                  fullWidth
                  size='small'
                  label='نام فیلم یا سریال'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                />
                <Button
                  variant='contained'
                  onClick={handleSearch}
                  disabled={loading}
                >
                  <MagnifyingGlass />
                </Button>
              </Box>

              <FormControlLabel
                control={
                  <Checkbox
                    checked={autoTranslate}
                    onChange={(e) => setAutoTranslate(e.target.checked)}
                    sx={{
                      color: '#00F0FF',
                      '&.Mui-checked': { color: '#00F0FF' },
                    }}
                  />
                }
                label='ترجمه خودکار با هوش مصنوعی (Gemini)'
                sx={{ mb: 2, display: 'block' }}
              />

              {loading && (
                <CircularProgress
                  size={24}
                  sx={{ display: 'block', mx: 'auto' }}
                />
              )}

              <List>
                {searchResults.map((item) => (
                  <ListItem
                    key={item.id}
                    divider
                    secondaryAction={
                      <Button
                        variant='outlined'
                        size='small'
                        onClick={() => handleImportById(item.id)}
                      >
                        وارد کردن
                      </Button>
                    }
                  >
                    <ListItemAvatar>
                      <Avatar
                        src={`https://image.tmdb.org/t/p/w92${item.poster_path}`}
                        variant='rounded'
                      />
                    </ListItemAvatar>
                    <ListItemText
                      primary={item.title || item.name}
                      secondary={`${
                        item.release_date || item.first_air_date || ''
                      } | ID: ${item.id}`}
                    />
                  </ListItem>
                ))}
              </List>
              {searchResults.length === 0 && !loading && searchQuery && (
                <Typography align='center' color='text.secondary'>
                  نتیجه‌ای یافت نشد
                </Typography>
              )}
            </Box>
          )}

          {/* Tab 1: ID Import */}
          {tabValue === 1 && (
            <Box sx={{ mt: 2 }}>
              <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                شناسه TMDB {type === 'movie' ? 'فیلم' : 'سریال'} را وارد کنید.
              </Typography>
              <TextField
                autoFocus
                margin='dense'
                label='TMDB ID'
                type='number'
                fullWidth
                variant='outlined'
                value={tmdbId}
                onChange={(e) => setTmdbId(e.target.value)}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={autoTranslate}
                    onChange={(e) => setAutoTranslate(e.target.checked)}
                    sx={{
                      color: '#00F0FF',
                      '&.Mui-checked': { color: '#00F0FF' },
                    }}
                  />
                }
                label='ترجمه خودکار با هوش مصنوعی'
                sx={{ mt: 2 }}
              />
              <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  onClick={() => handleImportById(tmdbId)}
                  variant='contained'
                  disabled={loading || !tmdbId}
                >
                  {loading ? <CircularProgress size={24} /> : 'وارد کردن'}
                </Button>
              </Box>
            </Box>
          )}

          {/* Tab 2: Manual */}
          {tabValue === 2 && (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                gap: 2,
                mt: 4,
              }}
            >
              <Typography>
                اگر محتوا در TMDB موجود نیست، می‌توانید آن را دستی وارد کنید.
              </Typography>
              <Button
                variant='contained'
                color='secondary'
                startIcon={<Plus />}
                onClick={handleManualCreate}
              >
                ایجاد دستی {type === 'movie' ? 'فیلم' : 'سریال'}
              </Button>
            </Box>
          )}
        </DialogContent>

        <DialogActions>
          <Button onClick={onClose} color='inherit'>
            بستن
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmModal
        open={confirmModal.open}
        onClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
        confirmText='باشه'
        cancelText=''
      />
    </>
  );
};

export default ImportModal;
