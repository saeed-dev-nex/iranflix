import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  Autocomplete,
  Typography,
  Divider,
  Grid,
  IconButton,
  Switch,
  FormControlLabel,
} from '@mui/material';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchGenres } from '../store/slices/genresSlice';
import axios from '../config/axios';
import ImagePicker from './ImagePicker';
import { Trash, Plus } from '@phosphor-icons/react';

import { notifyError } from '../utils/notify';

interface Widget {
  _id?: string;
  type: string;
  title?: string;
  settings?: any;
  [key: string]: any;
}

interface ConfigModalProps {
  open: boolean;
  widget: Widget | null;
  onClose: () => void;
  onSave: (widget: Widget) => void;
}

const ConfigModal: React.FC<ConfigModalProps> = ({
  open,
  widget,
  onClose,
  onSave,
}) => {
  const dispatch = useAppDispatch();
  const { list: genres } = useAppSelector((state) => state.genres);
  const [settings, setSettings] = useState<any>({});
  const [title, setTitle] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [collectionSearchResults, setCollectionSearchResults] = useState<any[]>(
    []
  );
  const [loadingSearch, setLoadingSearch] = useState(false);

  useEffect(() => {
    if (widget) {
      let initialSettings = widget.settings || {};
      // Migration for Banner: Convert legacy single fields to items array
      if (
        widget.type === 'Banner' &&
        !initialSettings.items &&
        (initialSettings.bannerTitle || initialSettings.bannerImage)
      ) {
        initialSettings = {
          ...initialSettings,
          items: [
            {
              title: initialSettings.bannerTitle,
              description: initialSettings.bannerDescription,
              image: initialSettings.bannerImage,
              buttonText: initialSettings.buttonText,
              buttonLink: initialSettings.buttonLink,
            },
          ],
        };
      }
      setSettings(initialSettings);
      setTitle(widget.title || '');
    }
  }, [widget]);

  useEffect(() => {
    if (open) {
      dispatch(fetchGenres());
    }
  }, [open, dispatch]);

  const handleSave = () => {
    onSave({ ...widget, title, settings } as Widget);
    onClose();
  };

  const handleChange = (field: string, value: any) => {
    setSettings((prev: any) => ({ ...prev, [field]: value }));
  };

  const handleSearch = async (query: string) => {
    if (!query) return;
    setLoadingSearch(true);
    try {
      const type = settings.contentType || 'all';
      let results: any[] = [];

      if (type === 'movie' || type === 'all') {
        const moviesRes = await axios.get(`/movies?search=${query}`);
        results = [
          ...results,
          ...moviesRes.data.data.map((m: any) => ({ ...m, type: 'movie' })),
        ];
      }

      if (type === 'series' || type === 'all') {
        const seriesRes = await axios.get(`/series?search=${query}`);
        results = [
          ...results,
          ...seriesRes.data.data.map((s: any) => ({ ...s, type: 'series' })),
        ];
      }

      setSearchResults(results);
    } catch (err) {
      notifyError(err);
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleCollectionSearch = async (query: string) => {
    if (!query) return;
    setLoadingSearch(true);
    try {
      const response = await axios.get(`/collections?search=${query}`);
      const collections = response.data.data || response.data;
      setCollectionSearchResults(collections);
    } catch (err) {
      notifyError(err);
    } finally {
      setLoadingSearch(false);
    }
  };

  if (!widget) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth='md' fullWidth dir='rtl'>
      <DialogTitle sx={{ fontFamily: 'Vazirmatn, sans-serif' }}>
        تنظیمات {widget.type === 'MovieRow' ? 'فیلم و سریال' : widget.type}
      </DialogTitle>
      <DialogContent>
        <Box display='flex' flexDirection='column' gap={3} mt={1}>
          <TextField
            label='عنوان ویجت'
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            fullWidth
            sx={{ fontFamily: 'Vazirmatn, sans-serif' }}
          />

          {/* --- MovieRow / HeroSlider / SpecialContent --- */}
          {(widget.type === 'HeroSlider' ||
            widget.type === 'MovieRow' ||
            widget.type === 'SpecialContent') && (
            <>
              <FormControl fullWidth>
                <InputLabel>نوع محتوا</InputLabel>
                <Select
                  value={settings.contentType || 'movie'}
                  label='نوع محتوا'
                  onChange={(e) => handleChange('contentType', e.target.value)}
                >
                  <MenuItem value='movie'>فیلم</MenuItem>
                  <MenuItem value='series'>سریال</MenuItem>
                  <MenuItem value='all'>همه (ترکیبی)</MenuItem>
                </Select>
              </FormControl>

              <FormControl fullWidth>
                <InputLabel>حالت انتخاب محتوا</InputLabel>
                <Select
                  value={settings.mode || 'filter'}
                  label='حالت انتخاب محتوا'
                  onChange={(e) => handleChange('mode', e.target.value)}
                >
                  <MenuItem value='filter'>
                    فیلتر خودکار (بر اساس ژانر، سال و ...)
                  </MenuItem>
                  <MenuItem value='manual'>انتخاب دستی</MenuItem>
                </Select>
              </FormControl>

              {settings.mode === 'manual' ? (
                <Box>
                  <Typography gutterBottom>
                    انتخاب
                    {settings.contentType === 'movie'
                      ? ' فیلم‌ها'
                      : settings.contentType === 'series'
                      ? ' سریال‌ها'
                      : ' فیلم/سریال‌ها'}
                    :
                  </Typography>
                  <Autocomplete
                    multiple
                    options={searchResults}
                    getOptionLabel={(option) => option.title || option.name}
                    onInputChange={(_, value) => handleSearch(value)}
                    loading={loadingSearch}
                    value={settings.selectedItems || []}
                    onChange={(_, newValue) =>
                      handleChange('selectedItems', newValue)
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label='جستجو و انتخاب'
                        placeholder='تایپ کنید...'
                      />
                    )}
                  />
                </Box>
              ) : (
                <>
                  <Box display='flex' gap={2}>
                    {/* Content Type Removed from here as it is now global above */}
                    <FormControl fullWidth>
                      <InputLabel>مرتب‌سازی</InputLabel>
                      <Select
                        value={settings.sortBy || 'latest'}
                        label='مرتب‌سازی'
                        onChange={(e) => handleChange('sortBy', e.target.value)}
                      >
                        <MenuItem value='latest'>جدیدترین</MenuItem>
                        <MenuItem value='release_date'>تاریخ انتشار</MenuItem>
                        <MenuItem value='popularity'>محبوب‌ترین</MenuItem>
                        <MenuItem value='vote_average'>
                          بالاترین امتیاز
                        </MenuItem>
                        <MenuItem value='oldest'>قدیمی‌ترین</MenuItem>
                      </Select>
                    </FormControl>
                  </Box>

                  {(settings.contentType === 'series' ||
                    settings.contentType === 'all') && (
                    <Box display='flex' alignItems='center' mb={2}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={settings.isOngoing || false}
                            onChange={(e) =>
                              handleChange('isOngoing', e.target.checked)
                            }
                          />
                        }
                        label='فقط سریال‌های در حال پخش (Ongoing)'
                      />
                    </Box>
                  )}

                  <Box display='flex' gap={2}>
                    <FormControl fullWidth>
                      <InputLabel>فیلتر منبع</InputLabel>
                      <Select
                        value={settings.source || 'all'}
                        label='فیلتر منبع'
                        onChange={(e) => handleChange('source', e.target.value)}
                      >
                        <MenuItem value='all'>همه</MenuItem>
                        <MenuItem value='genre'>بر اساس ژانر</MenuItem>
                      </Select>
                    </FormControl>

                    {settings.source === 'genre' && (
                      <FormControl fullWidth>
                        <InputLabel>انتخاب ژانر</InputLabel>
                        <Select
                          value={settings.genreId || ''}
                          label='انتخاب ژانر'
                          onChange={(e) =>
                            handleChange('genreId', e.target.value)
                          }
                        >
                          {genres.map((genre) => (
                            <MenuItem key={genre._id} value={genre._id}>
                              {genre.name}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    )}
                  </Box>

                  <Box display='flex' gap={2}>
                    <TextField
                      label='سال ساخت'
                      type='number'
                      value={settings.year || ''}
                      onChange={(e) => handleChange('year', e.target.value)}
                      fullWidth
                      placeholder='مثلا 2023'
                    />
                    <TextField
                      label='حداقل امتیاز'
                      type='number'
                      inputProps={{ step: 0.1, min: 0, max: 10 }}
                      value={settings.minRating || ''}
                      onChange={(e) =>
                        handleChange('minRating', e.target.value)
                      }
                      fullWidth
                      placeholder='0-10'
                    />
                  </Box>

                  <TextField
                    label='کشور سازنده'
                    value={settings.country || ''}
                    onChange={(e) => handleChange('country', e.target.value)}
                    fullWidth
                    placeholder='مثلا ایران یا آمریکا'
                  />
                </>
              )}

              <TextField
                label='تعداد آیتم‌ها'
                type='number'
                value={settings.limit || 10}
                onChange={(e) => handleChange('limit', e.target.value)}
                fullWidth
              />
            </>
          )}

          {/* --- SpecialContent Specifics --- */}
          {widget.type === 'SpecialContent' && (
            <>
              <Divider />
              <Typography variant='subtitle1'>تنظیمات ظاهری</Typography>
              <FormControl fullWidth margin='normal'>
                <InputLabel>نوع پس‌زمینه</InputLabel>
                <Select
                  value={settings.backgroundType || 'image'}
                  label='نوع پس‌زمینه'
                  onChange={(e) =>
                    handleChange('backgroundType', e.target.value)
                  }
                >
                  <MenuItem value='image'>تصویر</MenuItem>
                  <MenuItem value='color'>رنگ تک</MenuItem>
                  <MenuItem value='gradient'>گرادینت</MenuItem>
                </Select>
              </FormControl>

              {settings.backgroundType === 'image' ||
              !settings.backgroundType ? (
                <>
                  <Typography variant='caption' gutterBottom>
                    تصویر پس‌زمینه
                  </Typography>
                  <ImagePicker
                    value={settings.backgroundImage || ''}
                    onChange={(url) => handleChange('backgroundImage', url)}
                  />
                </>
              ) : settings.backgroundType === 'color' ? (
                <Box display='flex' alignItems='center' gap={2} my={2}>
                  <Typography>رنگ:</Typography>
                  <input
                    type='color'
                    value={settings.backgroundColor || '#000000'}
                    onChange={(e) =>
                      handleChange('backgroundColor', e.target.value)
                    }
                    style={{
                      width: 50,
                      height: 50,
                      padding: 0,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  />
                </Box>
              ) : (
                <Box display='flex' flexDirection='column' gap={2} my={2}>
                  <Box display='flex' gap={2}>
                    <Box flex={1}>
                      <Typography variant='caption'>رنگ شروع</Typography>
                      <input
                        type='color'
                        value={settings.gradientStart || '#000000'}
                        onChange={(e) =>
                          handleChange('gradientStart', e.target.value)
                        }
                        style={{ width: '100%', height: 40, cursor: 'pointer' }}
                      />
                    </Box>
                    <Box flex={1}>
                      <Typography variant='caption'>رنگ پایان</Typography>
                      <input
                        type='color'
                        value={settings.gradientEnd || '#000000'}
                        onChange={(e) =>
                          handleChange('gradientEnd', e.target.value)
                        }
                        style={{ width: '100%', height: 40, cursor: 'pointer' }}
                      />
                    </Box>
                  </Box>
                  <FormControl fullWidth>
                    <InputLabel>جهت</InputLabel>
                    <Select
                      value={settings.gradientDirection || 'to right'}
                      label='جهت'
                      onChange={(e) =>
                        handleChange('gradientDirection', e.target.value)
                      }
                    >
                      <MenuItem value='to right'>افقی (راست به چپ)</MenuItem>
                      <MenuItem value='to left'>افقی (چپ به راست)</MenuItem>
                      <MenuItem value='to bottom'>
                        عمودی (بالا به پایین)
                      </MenuItem>
                      <MenuItem value='to top'>عمودی (پایین به بالا)</MenuItem>
                      <MenuItem value='to bottom right'>مورب</MenuItem>
                    </Select>
                  </FormControl>
                </Box>
              )}
              <TextField
                label='آیکون (نام کلاس یا آدرس)'
                value={settings.icon || ''}
                onChange={(e) => handleChange('icon', e.target.value)}
                fullWidth
              />
            </>
          )}

          {/* --- Smart Widget (AI) --- */}
          {widget.type === 'smart_widget' && (
            <>
              <FormControl fullWidth margin='normal'>
                <InputLabel>نوع محتوا</InputLabel>
                <Select
                  value={settings.contentType || 'all'}
                  label='نوع محتوا'
                  onChange={(e) => handleChange('contentType', e.target.value)}
                >
                  <MenuItem value='movie'>فیلم</MenuItem>
                  <MenuItem value='series'>سریال</MenuItem>
                  <MenuItem value='all'>همه (ترکیبی)</MenuItem>
                </Select>
              </FormControl>
              <Typography
                variant='caption'
                color='textSecondary'
                sx={{ mt: 1, display: 'block' }}
              >
                این ویجت به صورت خودکار محتوا را بر اساس علایق کاربر (ژانر،
                بازیگران، لیست علاقه‌مندی‌ها و...) نمایش می‌دهد.
              </Typography>
            </>
          )}

          {/* --- Banner --- */}
          {widget.type === 'Banner' && (
            <>
              <FormControl fullWidth margin='normal'>
                <InputLabel>تعداد ستون‌ها</InputLabel>
                <Select
                  value={settings.gridColumns || 1}
                  label='تعداد ستون‌ها'
                  onChange={(e) => handleChange('gridColumns', e.target.value)}
                >
                  <MenuItem value={1}>1 ستون</MenuItem>
                  <MenuItem value={2}>2 ستون</MenuItem>
                  <MenuItem value={3}>3 ستون</MenuItem>
                  <MenuItem value={4}>4 ستون</MenuItem>
                </Select>
              </FormControl>

              <Typography variant='subtitle1' mt={2}>
                آیتم‌های بنر
              </Typography>

              <Box display='flex' flexDirection='column' gap={2} mt={1}>
                {(settings.items || []).map((item: any, index: number) => (
                  <Box
                    key={index}
                    border={1}
                    borderColor='divider'
                    borderRadius={1}
                    p={2}
                  >
                    <Box
                      display='flex'
                      justifyContent='space-between'
                      alignItems='center'
                      mb={2}
                    >
                      <Typography variant='subtitle2'>
                        آیتم {index + 1}
                      </Typography>
                      <IconButton aria-label='حذف'
                        color='error'
                        size='small'
                        onClick={() => {
                          const newItems = [...(settings.items || [])];
                          newItems.splice(index, 1);
                          handleChange('items', newItems);
                        }}
                      >
                        <Trash />
                      </IconButton>
                    </Box>

                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12 }}>
                        <Typography variant='caption' gutterBottom>
                          تصویر
                        </Typography>
                        <ImagePicker
                          value={item.image || ''}
                          onChange={(url) => {
                            const newItems = [...(settings.items || [])];
                            newItems[index] = {
                              ...newItems[index],
                              image: url,
                            };
                            handleChange('items', newItems);
                          }}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          label='عنوان'
                          value={item.title || ''}
                          onChange={(e) => {
                            const newItems = [...(settings.items || [])];
                            newItems[index] = {
                              ...newItems[index],
                              title: e.target.value,
                            };
                            handleChange('items', newItems);
                          }}
                          fullWidth
                          size='small'
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          label='توضیحات'
                          value={item.description || ''}
                          onChange={(e) => {
                            const newItems = [...(settings.items || [])];
                            newItems[index] = {
                              ...newItems[index],
                              description: e.target.value,
                            };
                            handleChange('items', newItems);
                          }}
                          fullWidth
                          size='small'
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          label='متن دکمه'
                          value={item.buttonText || ''}
                          onChange={(e) => {
                            const newItems = [...(settings.items || [])];
                            newItems[index] = {
                              ...newItems[index],
                              buttonText: e.target.value,
                            };
                            handleChange('items', newItems);
                          }}
                          fullWidth
                          size='small'
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          label='لینک'
                          value={item.buttonLink || ''}
                          onChange={(e) => {
                            const newItems = [...(settings.items || [])];
                            newItems[index] = {
                              ...newItems[index],
                              buttonLink: e.target.value,
                            };
                            handleChange('items', newItems);
                          }}
                          fullWidth
                          size='small'
                          dir='ltr'
                        />
                      </Grid>
                    </Grid>
                  </Box>
                ))}

                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => {
                    const newItems = [...(settings.items || []), {}];
                    handleChange('items', newItems);
                  }}
                >
                  افزودن آیتم
                </Button>
              </Box>
            </>
          )}

          {/* --- DailySuggestion --- */}
          {widget.type === 'DailySuggestion' && (
            <>
              {/* ContentType Selection (Required) */}
              <FormControl fullWidth margin='normal'>
                <InputLabel>نوع محتوا *</InputLabel>
                <Select
                  value={settings.contentType || 'movie'}
                  label='نوع محتوا *'
                  onChange={(e) => handleChange('contentType', e.target.value)}
                >
                  <MenuItem value='movie'>فیلم</MenuItem>
                  <MenuItem value='series'>سریال</MenuItem>
                </Select>
              </FormControl>

              {/* AI Mode Toggle */}
              <Box display='flex' alignItems='center' mt={2} mb={2}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.aiMode !== false}
                      onChange={(e) => handleChange('aiMode', e.target.checked)}
                    />
                  }
                  label='پیشنهاد خودکار توسط هوش مصنوعی'
                />
              </Box>
              <Typography
                variant='caption'
                color='textSecondary'
                sx={{ display: 'block', mb: 2 }}
              >
                در صورت فعال بودن و عدم انتخاب محتوا توسط ادمین، سیستم به صورت
                خودکار بر اساس ترجیحات کاربر پیشنهاد می‌دهد.
              </Typography>

              {/* Manual Selection (Optional - overrides AI) */}
              <Typography gutterBottom>
                انتخاب دستی فیلم/سریال (اختیاری - جایگزین پیشنهاد AI):
              </Typography>
              <Autocomplete
                options={searchResults}
                getOptionLabel={(option) => option.title || option.name}
                onInputChange={(_, value) => handleSearch(value)}
                loading={loadingSearch}
                value={settings.selectedMovie || null} // Store full object for UI, ID for backend
                onChange={(_, newValue) => {
                  handleChange('selectedMovie', newValue);
                  handleChange('movieId', newValue?._id);
                  handleChange('movieType', newValue?.type || 'movie'); // Backward compatibility
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label='جستجو و انتخاب'
                    placeholder='تایپ کنید...'
                  />
                )}
              />
              {settings.selectedMovie && (
                <Box mt={1}>
                  <Button
                    size='small'
                    color='secondary'
                    onClick={() => {
                      handleChange('selectedMovie', null);
                      handleChange('movieId', null);
                    }}
                  >
                    حذف انتخاب (استفاده از AI)
                  </Button>
                </Box>
              )}

              <FormControl fullWidth margin='normal'>
                <InputLabel>نوع پس‌زمینه</InputLabel>
                <Select
                  value={settings.backgroundType || 'image'}
                  label='نوع پس‌زمینه'
                  onChange={(e) =>
                    handleChange('backgroundType', e.target.value)
                  }
                >
                  <MenuItem value='image'>تصویر</MenuItem>
                  <MenuItem value='color'>رنگ تک</MenuItem>
                  <MenuItem value='gradient'>گرادینت</MenuItem>
                </Select>
              </FormControl>

              {settings.backgroundType === 'image' ||
              !settings.backgroundType ? (
                <>
                  <Typography variant='caption' gutterBottom>
                    تصویر پس‌زمینه (اختیاری)
                  </Typography>
                  <ImagePicker
                    value={settings.backgroundImage || ''}
                    onChange={(url) => handleChange('backgroundImage', url)}
                  />
                </>
              ) : settings.backgroundType === 'color' ? (
                <Box display='flex' alignItems='center' gap={2} my={2}>
                  <Typography>رنگ:</Typography>
                  <input
                    type='color'
                    value={settings.backgroundColor || '#000000'}
                    onChange={(e) =>
                      handleChange('backgroundColor', e.target.value)
                    }
                    style={{
                      width: 50,
                      height: 50,
                      padding: 0,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  />
                </Box>
              ) : (
                <Box display='flex' flexDirection='column' gap={2} my={2}>
                  <Box display='flex' gap={2}>
                    <Box flex={1}>
                      <Typography variant='caption'>رنگ شروع</Typography>
                      <input
                        type='color'
                        value={settings.gradientStart || '#000000'}
                        onChange={(e) =>
                          handleChange('gradientStart', e.target.value)
                        }
                        style={{ width: '100%', height: 40, cursor: 'pointer' }}
                      />
                    </Box>
                    <Box flex={1}>
                      <Typography variant='caption'>رنگ پایان</Typography>
                      <input
                        type='color'
                        value={settings.gradientEnd || '#000000'}
                        onChange={(e) =>
                          handleChange('gradientEnd', e.target.value)
                        }
                        style={{ width: '100%', height: 40, cursor: 'pointer' }}
                      />
                    </Box>
                  </Box>
                  <FormControl fullWidth>
                    <InputLabel>جهت</InputLabel>
                    <Select
                      value={settings.gradientDirection || 'to right'}
                      label='جهت'
                      onChange={(e) =>
                        handleChange('gradientDirection', e.target.value)
                      }
                    >
                      <MenuItem value='to right'>افقی (راست به چپ)</MenuItem>
                      <MenuItem value='to left'>افقی (چپ به راست)</MenuItem>
                      <MenuItem value='to bottom'>
                        عمودی (بالا به پایین)
                      </MenuItem>
                      <MenuItem value='to top'>عمودی (پایین به بالا)</MenuItem>
                      <MenuItem value='to bottom right'>مورب</MenuItem>
                    </Select>
                  </FormControl>
                </Box>
              )}
              <Typography
                variant='caption'
                color='textSecondary'
                sx={{ mb: 2, display: 'block' }}
              >
                در صورت خالی بودن، از پوستر فیلم استفاده می‌شود
              </Typography>
              <TextField
                label='عنوان سفارشی (اختیاری)'
                value={settings.customTitle || ''}
                onChange={(e) => handleChange('customTitle', e.target.value)}
                fullWidth
              />
            </>
          )}

          {/* --- ActorList --- */}
          {widget.type === 'ActorList' && (
            <TextField
              label='تعداد نمایش'
              type='number'
              value={settings.limit || 10}
              onChange={(e) => handleChange('limit', e.target.value)}
              fullWidth
            />
          )}

          {/* --- CollectionWidget --- */}
          {widget.type === 'CollectionWidget' && (
            <>
              <Typography gutterBottom>انتخاب کالکشن:</Typography>
              <Autocomplete
                options={collectionSearchResults}
                getOptionLabel={(option) => option.name}
                onInputChange={(_, value) => handleCollectionSearch(value)}
                loading={loadingSearch}
                value={settings.selectedCollection || null}
                onChange={(_, newValue) => {
                  handleChange('selectedCollection', newValue);
                  handleChange('collectionId', newValue?._id);
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label='جستجو و انتخاب کالکشن'
                    placeholder='نام کالکشن را تایپ کنید...'
                  />
                )}
              />
            </>
          )}

          {/* --- Smart Widget (AI) --- */}
          {widget.type === 'smart_widget' && (
            <>
              <FormControl fullWidth margin='normal'>
                <InputLabel>نوع محتوا</InputLabel>
                <Select
                  value={settings.contentType || 'all'}
                  label='نوع محتوا'
                  onChange={(e) => handleChange('contentType', e.target.value)}
                >
                  <MenuItem value='movie'>فیلم</MenuItem>
                  <MenuItem value='series'>سریال</MenuItem>
                  <MenuItem value='all'>همه (ترکیبی)</MenuItem>
                </Select>
              </FormControl>

              <FormControl fullWidth margin='normal'>
                <InputLabel>الگوریتم انتخاب محتوا</InputLabel>
                <Select
                  value={settings.algorithm || 'ai_hybrid'}
                  label='الگوریتم انتخاب محتوا'
                  onChange={(e) => handleChange('algorithm', e.target.value)}
                >
                  <MenuItem value='ai_hybrid'>
                    ترکیبی هوشمند (AI Hybrid)
                  </MenuItem>
                  <MenuItem value='actor_based'>
                    بر اساس بازیگران مورد علاقه
                  </MenuItem>
                  <MenuItem value='genre_based'>
                    بر اساس ژانرهای مورد علاقه
                  </MenuItem>
                  <MenuItem value='continue_watching'>ادامه تماشا</MenuItem>
                  <MenuItem value='trending'>محبوب‌ترین‌ها (عمومی)</MenuItem>
                  <MenuItem value='new_releases'>تازه‌ها (عمومی)</MenuItem>
                </Select>
              </FormControl>

              {settings.algorithm === 'ai_hybrid' && (
                <Typography variant='caption' color='textSecondary'>
                  این الگوریتم با استفاده از هوش مصنوعی، پروفایل معنایی کاربر را
                  تحلیل کرده و بهترین فیلم‌ها را پیشنهاد می‌دهد.
                </Typography>
              )}

              {settings.algorithm === 'actor_based' && (
                <Typography variant='caption' color='textSecondary'>
                  فیلم‌هایی که بازیگران مورد علاقه کاربر در آن‌ها حضور دارند را
                  نمایش می‌دهد.
                </Typography>
              )}

              <TextField
                label='حداکثر تعداد آیتم‌ها'
                type='number'
                value={settings.limit || 10}
                onChange={(e) => handleChange('limit', e.target.value)}
                fullWidth
                margin='normal'
              />
            </>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>انصراف</Button>
        <Button onClick={handleSave} variant='contained' color='primary'>
          ذخیره
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConfigModal;
