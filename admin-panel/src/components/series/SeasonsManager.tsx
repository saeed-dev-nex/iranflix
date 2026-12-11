import React, { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Grid,
  TextField,
  Divider,
  InputAdornment,
  CircularProgress,
} from '@mui/material';
import { CaretDown, Plus, Trash, Translate } from '@phosphor-icons/react';
import axios from '../../config/axios';
import AITranslateButton from '../shared/AITranslateButton';
import type { Season } from '../../types/series';
import ImageUpload from '../shared/ImageUpload';
import EpisodesManager from './EpisodesManager';
import ConfirmModal from '../shared/ConfirmModal';
import BulkStreamLinksUpload from './BulkStreamLinksUpload';
import BulkSubtitleUpload from './BulkSubtitleUpload';

import { toast } from '../../utils/notify';

interface SeasonsManagerProps {
  seriesId?: string;
  seasons: Season[];
  onChange: (seasons: Season[]) => void;
}

const SeasonsManager: React.FC<SeasonsManagerProps> = ({
  seriesId,
  seasons,
  onChange,
}) => {
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  const handleAddSeason = () => {
    const newSeason: Season = {
      season_number: seasons.length + 1,
      episode_count: 0,
      name: `فصل ${seasons.length + 1}`,
      overview: '',
      poster_path: '',
    };
    onChange([...seasons, newSeason]);
  };

  const handleUpdateSeason = (
    index: number,
    field: keyof Season,
    value: any
  ) => {
    const updatedSeasons = [...seasons];
    updatedSeasons[index] = { ...updatedSeasons[index], [field]: value };
    onChange(updatedSeasons);
  };

  const handleDeleteSeason = (index: number) => {
    setConfirmModal({
      open: true,
      title: 'حذف فصل',
      message: 'آیا از حذف این فصل مطمئن هستید؟',
      type: 'error',
      onConfirm: () => {
        const updatedSeasons = seasons.filter((_, i) => i !== index);
        onChange(updatedSeasons);
        setConfirmModal((prev) => ({ ...prev, open: false }));
      },
    });
  };

  const [loadingSubtitle, setLoadingSubtitle] = useState<number | null>(null);

  const handleAutoMatchSeasonSubtitles = async (seasonNumber: number) => {
    if (!seriesId) return;
    setLoadingSubtitle(seasonNumber);
    try {
      const res = await axios.post(
        `/subtitles/series/${seriesId}/season/${seasonNumber}/auto-match`,
        { language: 'fa' }
      );
      const results = res.data.data;
      const found = results.filter((r: any) => r.status === 'success').length;
      toast.success(`${found} قسمت با زیرنویس جدید بروزرسانی شد.`);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'خطا در جستجوی زیرنویس');
    } finally {
      setLoadingSubtitle(null);
    }
  };

  /* handleTranslate removed */

  return (
    <Box sx={{ mt: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant='h5' fontWeight='bold'>
          مدیریت فصل‌ها و قسمت‌ها
        </Typography>
        <Box>
          {seriesId && (
            <Button
              variant='contained'
              startIcon={<Translate />}
              onClick={async () => {
                if (!seriesId) return;
                try {
                  await axios.post(
                    `/series/${seriesId}/translate-seasons-episodes`
                  );
                  toast.error(
                    'درخواست ترجمه ارسال شد. وضعیت را در نوار پیشرفت دنبال کنید.'
                  );
                } catch {
                  toast.error('خطا در ارسال درخواست ترجمه');
                }
              }}
              sx={{
                mr: 2,
                background: 'linear-gradient(45deg, #FF9800, #F44336)',
                color: '#fff',
              }}
            >
              ترجمه هوشمند همه
            </Button>
          )}
          <Button
            variant='contained'
            startIcon={<Plus />}
            onClick={handleAddSeason}
            sx={{
              background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
              color: '#fff',
            }}
          >
            افزودن فصل
          </Button>
        </Box>
      </Box>

      {/* Bulk Stream Links Upload */}
      {seriesId && (
        <Box sx={{ mb: 4 }}>
          <BulkStreamLinksUpload seriesId={seriesId} />
        </Box>
      )}

      {seasons.map((season, index) => (
        <Accordion
          key={index}
          sx={{
            bgcolor: 'background.paper',
            mb: 2,
            borderRadius: 2,
            '&:before': { display: 'none' },
            border: '1px solid rgba(255,255,255,0.05)',
          }}
        >
          <AccordionSummary expandIcon={<CaretDown />}>
            <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
              <Typography variant='subtitle1' fontWeight='bold'>
                {season.name || `فصل ${season.season_number}`}
              </Typography>
              <Box sx={{ flexGrow: 1 }} />
              <Box
                sx={{
                  cursor: 'pointer',
                  color: 'error.main',
                  display: 'flex',
                  alignItems: 'center',
                  p: 0.5,
                  borderRadius: '50%',
                  '&:hover': { bgcolor: 'rgba(255,0,0,0.1)' },
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteSeason(index);
                }}
              >
                <Trash size={20} />
              </Box>
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 3 }}>
                <ImageUpload
                  label='پوستر فصل'
                  value={season.poster_path}
                  onChange={(url) =>
                    handleUpdateSeason(index, 'poster_path', url)
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, md: 9 }}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField
                      fullWidth
                      label='نام فصل'
                      value={season.name}
                      onChange={(e) =>
                        handleUpdateSeason(index, 'name', e.target.value)
                      }
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position='end'>
                            <AITranslateButton
                              text={
                                season.name || `Season ${season.season_number}`
                              }
                              onTranslate={(text) =>
                                handleUpdateSeason(index, 'name', text)
                              }
                              edge='end'
                            />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField
                      fullWidth
                      label='شماره فصل'
                      type='number'
                      value={season.season_number}
                      onChange={(e) =>
                        handleUpdateSeason(
                          index,
                          'season_number',
                          +e.target.value
                        )
                      }
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <TextField
                      fullWidth
                      multiline
                      rows={2}
                      label='توضیحات فصل'
                      value={season.overview}
                      onChange={(e) =>
                        handleUpdateSeason(index, 'overview', e.target.value)
                      }
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position='end'>
                            <AITranslateButton
                              text={season.overview}
                              onTranslate={(text) =>
                                handleUpdateSeason(index, 'overview', text)
                              }
                              edge='end'
                            />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        gap: 2,
                        justifyContent: 'flex-end',
                        mt: 1,
                      }}
                    >
                      {seriesId && (
                        <Button
                          variant='outlined'
                          size='small'
                          startIcon={
                            loadingSubtitle === season.season_number ? (
                              <CircularProgress size={20} />
                            ) : (
                              <Translate />
                            )
                          }
                          onClick={() =>
                            handleAutoMatchSeasonSubtitles(season.season_number)
                          }
                          disabled={loadingSubtitle === season.season_number}
                          color='secondary'
                        >
                          جستجوی خودکار زیرنویس برای این فصل
                        </Button>
                      )}
                    </Box>
                  </Grid>
                </Grid>
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            {seriesId && (
              <BulkSubtitleUpload
                seriesId={seriesId}
                seasonNumber={season.season_number}
              />
            )}

            <Divider sx={{ my: 3 }} />

            {seriesId ? (
              <EpisodesManager
                seriesId={seriesId}
                seasonNumber={season.season_number}
              />
            ) : (
              <Typography color='warning.main' align='center'>
                برای افزودن قسمت‌ها، ابتدا سریال را ذخیره کنید.
              </Typography>
            )}
          </AccordionDetails>
        </Accordion>
      ))}

      {seasons.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 4, opacity: 0.5 }}>
          <Typography>هیچ فصلی اضافه نشده است.</Typography>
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

export default SeasonsManager;
