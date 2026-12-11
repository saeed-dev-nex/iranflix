import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Typography,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
  CircularProgress,
  Switch,
  FormControlLabel,
  InputAdornment,

} from '@mui/material';
import Chip from '@mui/material/Chip';
import { Plus, Trash, PencilSimple } from '@phosphor-icons/react';
import axios from '../../config/axios';
import type { Episode } from '../../types/series';
import ImageUpload from '../shared/ImageUpload';
import ConfirmModal from '../shared/ConfirmModal';
import AITranslateButton from '../shared/AITranslateButton';
import StreamLinksInput, { type StreamLink } from '../shared/StreamLinksInput';
import SubtitleManager from './SeasonSubtitleManager';

import { notifyError } from '../../utils/notify';

interface EpisodesManagerProps {
  seriesId: string;
  seasonNumber: number;
}

const EpisodesManager: React.FC<EpisodesManagerProps> = ({
  seriesId,
  seasonNumber,
}) => {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingEpisode, setEditingEpisode] = useState<Episode | null>(null);
  const [formData, setFormData] = useState({
    episode_number: 1,
    name: '',
    overview: '',
    video_source: '',
    stream_links: [] as StreamLink[],
    subtitles: [] as any[],
    still_path: '',
    runtime: 0,
    is_active: true,
  });

  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  const fetchEpisodes = async () => {
    setLoading(true);
    try {
      const res = await axios.get(
        `/series/${seriesId}/episodes?season=${seasonNumber}`
      );
      setEpisodes(res.data.data);
    } catch (error) {
      notifyError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEpisodes();
  }, [seriesId, seasonNumber]);

  const handleOpen = (episode?: Episode) => {
    if (episode) {
      setEditingEpisode(episode);
      setFormData({
        episode_number: episode.episode_number,
        name: episode.name || '',
        overview: episode.overview || '',
        video_source: episode.video_source || '',
        stream_links: episode.stream_links || [],
        subtitles: episode.subtitles || [],
        still_path: episode.still_path || '',
        runtime: episode.runtime || 0,
        is_active: episode.is_active !== undefined ? episode.is_active : true,
      });
    } else {
      setEditingEpisode(null);
      setFormData({
        episode_number: episodes.length + 1,
        name: '',
        overview: '',
        video_source: '',
        stream_links: [] as StreamLink[],
        subtitles: [] as any[],
        still_path: '',
        runtime: 0,
        is_active: true,
      });
    }
    setOpenDialog(true);
  };

  const handleSave = async () => {
    try {
      const payload = { ...formData, season_number: seasonNumber };
      if (editingEpisode) {
        await axios.put(
          `/series/${seriesId}/episodes/${editingEpisode._id}`,
          payload
        );
      } else {
        await axios.post(`/series/${seriesId}/episodes`, payload);
      }
      setOpenDialog(false);
      fetchEpisodes();
    } catch (error) {
      notifyError(error);
      setConfirmModal({
        open: true,
        title: 'خطا',
        message: 'خطا در ذخیره قسمت',
        type: 'error',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    }
  };

  const handleDelete = async (id: string) => {
    setConfirmModal({
      open: true,
      title: 'حذف قسمت',
      message: 'آیا مطمئن هستید؟',
      type: 'error',
      onConfirm: async () => {
        try {
          await axios.delete(`/series/${seriesId}/episodes/${id}`);
          fetchEpisodes();
          setConfirmModal((prev) => ({ ...prev, open: false }));
        } catch (error) {
          notifyError(error);
        }
      },
    });
  };

  /* handleTranslate removed */

  return (
    <Box sx={{ mt: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant='h6'>قسمت‌های فصل {seasonNumber}</Typography>
        <Button
          startIcon={<Plus />}
          variant='outlined'
          size='small'
          onClick={() => handleOpen()}
        >
          افزودن قسمت
        </Button>
      </Box>

      {loading ? (
        <CircularProgress size={24} />
      ) : (
        <List dense>
          {episodes.map((episode) => (
            <ListItem
              key={episode._id}
              sx={{
                bgcolor: 'background.paper',
                mb: 1,
                borderRadius: 1,
                border: '1px solid rgba(255,255,255,0.05)',
              }}
            >
              <ListItemText
                primary={`قسمت ${episode.episode_number}: ${
                  episode.name || 'بدون عنوان'
                }`}
                secondary={
                  <Box>
                    <Typography variant='caption' component='div'>
                      {episode.overview?.substring(0, 50) + '...'}
                    </Typography>
                    {episode.subtitles && episode.subtitles.length > 0 && (
                      <Box sx={{ mt: 0.5, display: 'flex', gap: 0.5 }}>
                        {episode.subtitles.map((sub: any, idx: number) => (
                          <Chip
                            key={idx}
                            label={sub.lang.toUpperCase()}
                            size='small'
                            variant='outlined'
                            sx={{ height: 20, fontSize: '0.65rem' }}
                          />
                        ))}
                      </Box>
                    )}
                  </Box>
                }
              />
              <ListItemSecondaryAction>
                <IconButton aria-label='ویرایش'
                  edge='end'
                  size='small'
                  onClick={() => handleOpen(episode)}
                  sx={{ mr: 1, color: 'info.main' }}
                >
                  <PencilSimple />
                </IconButton>
                <IconButton aria-label='حذف'
                  edge='end'
                  size='small'
                  onClick={() => handleDelete(episode._id)}
                  sx={{ color: 'error.main' }}
                >
                  <Trash />
                </IconButton>
              </ListItemSecondaryAction>
            </ListItem>
          ))}
          {episodes.length === 0 && (
            <Typography variant='body2' color='text.secondary'>
              هنوز قسمتی اضافه نشده است.
            </Typography>
          )}
        </List>
      )}

      <Dialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        maxWidth='sm'
        fullWidth
      >
        <DialogTitle>
          {editingEpisode ? 'ویرایش قسمت' : 'افزودن قسمت جدید'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label='شماره قسمت'
                type='number'
                value={formData.episode_number}
                onChange={(e) =>
                  setFormData({ ...formData, episode_number: +e.target.value })
                }
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label='مدت زمان (دقیقه)'
                type='number'
                value={formData.runtime}
                onChange={(e) =>
                  setFormData({ ...formData, runtime: +e.target.value })
                }
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label='نام قسمت'
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                InputProps={{
                  endAdornment: (
                    <InputAdornment position='end'>
                      <AITranslateButton
                        text={formData.name}
                        onTranslate={(text) =>
                          setFormData({ ...formData, name: text })
                        }
                        edge='end'
                      />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label='خلاصه داستان'
                value={formData.overview}
                onChange={(e) =>
                  setFormData({ ...formData, overview: e.target.value })
                }
                InputProps={{
                  endAdornment: (
                    <InputAdornment position='end'>
                      <AITranslateButton
                        text={formData.overview}
                        onTranslate={(text) =>
                          setFormData({ ...formData, overview: text })
                        }
                        edge='end'
                      />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label='لینک ویدیو (Source - Legacy)'
                value={formData.video_source}
                onChange={(e) =>
                  setFormData({ ...formData, video_source: e.target.value })
                }
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <StreamLinksInput
                value={formData.stream_links}
                onChange={(val) =>
                  setFormData({ ...formData, stream_links: val })
                }
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <SubtitleManager
                subtitles={formData.subtitles}
                onUpdate={(val) => setFormData({ ...formData, subtitles: val })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <ImageUpload
                label='تصویر (Thumbnail)'
                value={formData.still_path}
                onChange={(url) =>
                  setFormData({ ...formData, still_path: url })
                }
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.is_active}
                    onChange={(e) =>
                      setFormData({ ...formData, is_active: e.target.checked })
                    }
                  />
                }
                label='فعال (نمایش در سایت)'
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>انصراف</Button>
          <Button onClick={handleSave} variant='contained'>
            ذخیره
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
      />
    </Box>
  );
};

export default EpisodesManager;
