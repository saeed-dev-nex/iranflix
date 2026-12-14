import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Grid,
  Paper,
  CircularProgress,
  Switch,
  FormControlLabel,
  Autocomplete,
  MenuItem,
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import axios from '../config/axios';
import { AxiosError } from 'axios';
import { useFormik } from 'formik';
import * as yup from 'yup';
import JalaliDatePicker from '../components/shared/JalaliDatePicker';
import { useAppSelector } from '../store/hooks';
import type { RootState } from '../store';

import ImageUpload from '../components/shared/ImageUpload';
import { InputAdornment } from '@mui/material';
import AITranslateButton from '../components/shared/AITranslateButton';
import { TranslateIcon } from '@phosphor-icons/react';
import { type Collection } from '../store/slices/collectionsSlice';
import { type User } from '../store/slices/authSlice';
import StreamLinksInput, {
  type StreamLink,
} from '../components/shared/StreamLinksInput';
import SubtitleManager from '../components/series/SeasonSubtitleManager';

import { toast } from '../utils/notify';

const validationSchema = yup.object({
  title: yup.string().required('عنوان الزامی است'),
  slug: yup.string().required('اسلاگ الزامی است'),
  overview: yup.string(),
  release_date: yup.date(),
  runtime: yup.number().min(0, 'زمان فیلم نمی‌تواند منفی باشد'),
  vote_average: yup.number().min(0).max(10, 'امتیاز باید بین ۰ تا ۱۰ باشد'),
});

const FilmFormPage = () => {
  const { id } = useParams(); // If id exists, it's edit mode
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [initialValues, setInitialValues] = useState({
    title: '',
    original_title: '',
    slug: '',
    overview: '',
    release_date: '',
    runtime: 0,
    vote_average: 0,
    poster_path: '',
    backdrop_path: '',
    video_source: '',
    is_active: true,
    publication_status: 'published',
    collectionId: '',
    assigned_admin: '',
    admin_access_level: 'full-access',
    access_level: 'Free',
    stream_links: [] as StreamLink[],
    subtitles: [] as any[],
  });
  const [collections, setCollections] = useState<Collection[]>([]);
  const [admins, setAdmins] = useState<User[]>([]);
  const { user } = useAppSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (id) {
      setLoading(true);
      axios
        .get(`/movies/id/${id}`)
        .then((res) => {
          const movie = res.data.data;
          setInitialValues({
            title: movie.title || '',
            original_title: movie.original_title || '',
            slug: movie.slug || '',
            overview: movie.overview || '',
            release_date: movie.release_date
              ? movie.release_date.substring(0, 10)
              : '',
            runtime: movie.runtime || 0,
            vote_average: Math.round((movie.vote_average || 0) * 10) / 10,
            poster_path: movie.poster_path || '',
            backdrop_path: movie.backdrop_path || '',
            video_source: movie.video_source || '',
            is_active: movie.is_active,
            publication_status: movie.publication_status || 'published',
            collectionId: '',
            assigned_admin: movie.assigned_admin || '',
            admin_access_level: movie.admin_access_level || 'full-access',
            access_level: movie.access_level || 'Free',
            stream_links: movie.stream_links || [],
            subtitles: movie.subtitles || [],
          });
        })
        .catch((_err) => {
          toast.error('خطا در دریافت اطلاعات فیلم');
        })
        .finally(() => setLoading(false));
    }

    // Fetch available collections
    // Fetch available collections
    axios.get('/collections?type=movie&limit=100').then((res) => {
      setCollections(res.data.data);
    });

    // Fetch admins if superadmin
    if (user?.role === 'superadmin') {
      axios.get('/users/admins').then((res) => {
        // Filter for users with admin roles
        const adminUsers = res.data.data.filter(
          (u: User) =>
            u.role === 'movie_admin' ||
            u.role === 'series_admin' ||
            u.role === 'blog_admin'
          // u.role.includes('admin')
        );
        setAdmins(adminUsers);
      });
    }
  }, [id, user]);

  const formik = useFormik({
    initialValues,
    enableReinitialize: true,
    validationSchema: validationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const payload: Partial<typeof values> = {
          ...values,
          vote_average: Math.round((values.vote_average || 0) * 10) / 10,
        };
        // Remove empty strings for ObjectId fields
        if (!payload.assigned_admin) delete payload.assigned_admin;
        if (!payload.collectionId) delete payload.collectionId;

        if (id) {
          await axios.put(`/movies/${id}`, payload);
        } else {
          await axios.post('/movies', payload);
        }
        navigate('/films');
      } catch (err) {
        const error = err as AxiosError<{ message: string }>;
        const errorMsg = error.response?.data?.message || 'خطا در ذخیره سازی';
        toast.error(errorMsg);
      } finally {
        setLoading(false);
      }
    },
  });

  const [translateLoading, setTranslateLoading] = useState(false);
  const [subtitleLoading, setSubtitleLoading] = useState(false);

  const handleAutoMatchSubtitles = async () => {
    if (!id) return;
    setSubtitleLoading(true);
    try {
      const res = await axios.post(`/subtitles/movie/${id}/auto-match`, {
        language: 'fa',
      });
      const newSubtitles = res.data.data;
      if (newSubtitles && newSubtitles.length > 0) {
        // Merge with existing or replace? Backend appends, so we should probably just set the new full list if we fetched the movie again,
        // but here we just get the NEW ones.
        // Actually my backend implementation appends and saves.
        // So I should merge them into formik.
        const currentSubtitles = formik.values.subtitles || [];
        formik.setFieldValue('subtitles', [
          ...currentSubtitles,
          ...newSubtitles,
        ]);
        toast.success(`${newSubtitles.length} زیرنویس جدید یافت و اضافه شد.`);
      } else {
        toast.error('زیرنویس جدیدی یافت نشد.');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'خطا در جستجوی زیرنویس');
    } finally {
      setSubtitleLoading(false);
    }
  };

  const handleTranslatePeople = async () => {
    if (!id) return;
    setTranslateLoading(true);
    try {
      const res = await axios.post(`/movies/${id}/translate-people`);
      toast.error(res.data.message);
    } catch (error) {
      toast.error('خطا در ترجمه اسامی');
    } finally {
      setTranslateLoading(false);
    }
  };

  /* handleTranslate removed */

  return (
    <Box>
      <Typography variant='h4' sx={{ mb: 4, fontWeight: 'bold' }}>
        {id ? 'ویرایش فیلم' : 'افزودن فیلم جدید'}
      </Typography>

      <Paper sx={{ p: 4, bgcolor: 'background.paper', borderRadius: 2 }}>
        <form onSubmit={formik.handleSubmit}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label='عنوان فیلم (فارسی)'
                name='title'
                value={formik.values.title}
                onChange={formik.handleChange}
                error={formik.touched.title && Boolean(formik.errors.title)}
                helperText={formik.touched.title && formik.errors.title}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position='end'>
                        <AITranslateButton
                          text={
                            formik.values.original_title || formik.values.title
                          }
                          onTranslate={(text) =>
                            formik.setFieldValue('title', text)
                          }
                          edge='end'
                        />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label='عنوان اصلی (انگلیسی)'
                name='original_title'
                value={formik.values.original_title}
                onChange={formik.handleChange}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label='اسلاگ (URL)'
                name='slug'
                value={formik.values.slug}
                onChange={formik.handleChange}
                error={formik.touched.slug && Boolean(formik.errors.slug)}
                helperText={formik.touched.slug && formik.errors.slug}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label='لینک ویدیو (منبع پخش)'
                name='video_source'
                value={formik.values.video_source}
                onChange={formik.handleChange}
                placeholder='https://example.com/movie.mp4'
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <StreamLinksInput
                value={formik.values.stream_links}
                onChange={(val) => formik.setFieldValue('stream_links', val)}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <SubtitleManager
                subtitles={formik.values.subtitles}
                onUpdate={(val) => formik.setFieldValue('subtitles', val)}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label='خلاصه داستان'
                name='overview'
                value={formik.values.overview}
                onChange={formik.handleChange}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position='end'>
                        <AITranslateButton
                          text={formik.values.overview}
                          onTranslate={(text) =>
                            formik.setFieldValue('overview', text)
                          }
                          edge='end'
                        />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <JalaliDatePicker
                label='تاریخ انتشار'
                value={formik.values.release_date}
                onChange={(val: string | Date | null) =>
                  formik.setFieldValue('release_date', val)
                }
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                fullWidth
                type='number'
                label='مدت زمان (دقیقه)'
                name='runtime'
                value={formik.values.runtime}
                onChange={formik.handleChange}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                fullWidth
                type='number'
                label='امتیاز (0-10)'
                name='vote_average'
                value={formik.values.vote_average}
                onChange={formik.handleChange}
                inputProps={{ min: 0, max: 10, step: 0.1 }}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <ImageUpload
                label='تصویر پوستر'
                value={formik.values.poster_path}
                onChange={(url) => formik.setFieldValue('poster_path', url)}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ImageUpload
                label='تصویر پس‌زمینه (Backdrop)'
                value={formik.values.backdrop_path}
                onChange={(url) => formik.setFieldValue('backdrop_path', url)}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                fullWidth
                label='وضعیت انتشار'
                name='publication_status'
                value={formik.values.publication_status}
                onChange={formik.handleChange}
              >
                <MenuItem value='published'>منتشر شده</MenuItem>
                <MenuItem value='draft'>پیش‌نویس</MenuItem>
                <MenuItem value='archive'>آرشیو</MenuItem>
              </TextField>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <Autocomplete
                options={collections}
                getOptionLabel={(option) => option.name}
                value={
                  collections.find(
                    (c) => c._id === formik.values.collectionId
                  ) || null
                }
                onChange={(_, newValue) => {
                  formik.setFieldValue(
                    'collectionId',
                    newValue ? newValue._id : ''
                  );
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label='افزودن به کالکشن'
                    placeholder='جستجو کالکشن...'
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                select
                fullWidth
                label='سطح دسترسی (Access Level)'
                name='access_level'
                value={formik.values.access_level}
                onChange={formik.handleChange}
                helperText='سطح اشتراک مورد نیاز برای تماشا'
              >
                <MenuItem value='Free'>رایگان (همه کاربران)</MenuItem>
                <MenuItem value='Silver'>اشتراک نقره‌ای (Silver)</MenuItem>
                <MenuItem value='Special'>اشتراک طلایی (Special)</MenuItem>
                <MenuItem value='Exclusive'>اشتراک الماس (Exclusive)</MenuItem>
              </TextField>
            </Grid>

            {/* Admin Assignment (Super Admin Only) */}
            {user?.role === 'superadmin' && (
              <>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Autocomplete
                    options={admins}
                    getOptionLabel={(option) => option.username || option.email}
                    filterOptions={(options, state) => {
                      return options.filter(
                        (option) =>
                          (option.username &&
                            option.username
                              .toLowerCase()
                              .includes(state.inputValue.toLowerCase())) ||
                          (option.email &&
                            option.email
                              .toLowerCase()
                              .includes(state.inputValue.toLowerCase())) ||
                          (option.role &&
                            option.role
                              .toLowerCase()
                              .includes(state.inputValue.toLowerCase()))
                      );
                    }}
                    value={
                      admins.find(
                        (a) => a._id === formik.values.assigned_admin
                      ) || null
                    }
                    onChange={(_, newValue) => {
                      formik.setFieldValue(
                        'assigned_admin',
                        newValue ? newValue._id : null
                      );
                    }}
                    renderOption={(props, option) => {
                      const { key, ...otherProps } = props;
                      return (
                        <li key={key} {...otherProps}>
                          <Box>
                            <Typography variant='body1'>
                              {option.username || option.email}
                            </Typography>
                            <Typography
                              variant='caption'
                              color='text.secondary'
                            >
                              {option.role}
                            </Typography>
                          </Box>
                        </li>
                      );
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label='تخصیص ادمین (Assigned Admin)'
                        placeholder='جستجو ادمین (نام یا نقش)...'
                      />
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    label='سطح دسترسی ادمین'
                    name='admin_access_level'
                    value={formik.values.admin_access_level}
                    onChange={formik.handleChange}
                  >
                    <MenuItem value='full-access'>
                      دسترسی کامل (ویرایش و حذف)
                    </MenuItem>
                    <MenuItem value='edit-only'>فقط ویرایش</MenuItem>
                  </TextField>
                </Grid>
              </>
            )}

            <Grid size={{ xs: 12, md: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formik.values.is_active}
                    onChange={formik.handleChange}
                    name='is_active'
                  />
                }
                label='فعال (نمایش در سایت)'
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Button
                type='submit'
                variant='contained'
                size='large'
                disabled={loading}
                sx={{
                  background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
                  color: '#fff',
                }}
              >
                {loading ? <CircularProgress size={24} /> : 'ذخیره'}
              </Button>
              <Button
                variant='outlined'
                size='large'
                sx={{ ml: 2 }}
                onClick={() => navigate('/films')}
              >
                انصراف
              </Button>
              {id && (
                <Button
                  variant='outlined'
                  color='info'
                  size='large'
                  sx={{ ml: 2 }}
                  onClick={handleTranslatePeople}
                  disabled={translateLoading}
                  startIcon={
                    translateLoading ? (
                      <CircularProgress size={20} />
                    ) : (
                      <TranslateIcon />
                    )
                  }
                >
                  ترجمه اسامی بازیگران
                </Button>
              )}
              {id && (
                <Button
                  variant='outlined'
                  color='warning'
                  size='large'
                  sx={{ ml: 2 }}
                  onClick={handleAutoMatchSubtitles}
                  disabled={subtitleLoading}
                  startIcon={
                    subtitleLoading ? (
                      <CircularProgress size={20} />
                    ) : (
                      <Typography variant='h6'>CC</Typography>
                    )
                  }
                >
                  جستجوی خودکار زیرنویس
                </Button>
              )}
            </Grid>
          </Grid>
        </form>
      </Paper>
    </Box>
  );
};

export default FilmFormPage;
