import React, { useState, useEffect } from 'react';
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
  MenuItem,
  Tabs,
  Tab,
  Autocomplete,
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import axios from '../config/axios';
import { useFormik } from 'formik';
import * as yup from 'yup';
import JalaliDatePicker from '../components/shared/JalaliDatePicker';

import ImageUpload from '../components/shared/ImageUpload';
import SeriesCastCrewManager from '../components/series/SeriesCastCrewManager';
import SeasonsManager from '../components/series/SeasonsManager';
import { useAppSelector } from '../store/hooks';
import { InputAdornment } from '@mui/material';
import AITranslateButton from '../components/shared/AITranslateButton';
import { Translate } from '@phosphor-icons/react';

import { toast } from '../utils/notify';

interface SeriesFormValues {
  name: string;
  original_name: string;
  slug: string;
  overview: string;
  first_air_date: string;
  poster_path: string;
  backdrop_path: string;
  is_active: boolean;
  number_of_seasons: number;
  number_of_episodes: number;
  vote_average: number;
  publication_status: string;
  seasons: any[];
  cast: any[];
  created_by: any[];
  collectionId?: string;
  assigned_admin?: string;
  admin_access_level: string;
  access_level: string;
}

const validationSchema = yup.object({
  name: yup.string().required('نام سریال الزامی است'),
  slug: yup.string().required('اسلاگ الزامی است'),
  overview: yup.string(),
  first_air_date: yup.date(),
  number_of_seasons: yup.number().min(0, 'نمی‌تواند منفی باشد'),
  number_of_episodes: yup.number().min(0, 'نمی‌تواند منفی باشد'),
  vote_average: yup.number().min(0).max(10, 'امتیاز باید بین ۰ تا ۱۰ باشد'),
});

const SeriesFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [tabIndex, setTabIndex] = useState(0);
  const [initialValues, setInitialValues] = useState<SeriesFormValues>({
    name: '',
    original_name: '',
    slug: '',
    overview: '',
    first_air_date: '',
    poster_path: '',
    backdrop_path: '',
    is_active: true,
    number_of_seasons: 0,
    number_of_episodes: 0,
    vote_average: 0,
    publication_status: 'published',
    seasons: [] as any[],
    cast: [],
    created_by: [],
    collectionId: '',
    assigned_admin: '',
    admin_access_level: 'full-access',
    access_level: 'Free',
  });
  const [collections, setCollections] = useState<any[]>([]);
  const [admins, setAdmins] = useState<any[]>([]);
  const { user } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (id) {
      setLoading(true);
      axios
        .get(`/series/id/${id}`)
        .then((res) => {
          const series = res.data.data;
          setInitialValues({
            name: series.name || '',
            original_name: series.original_name || '',
            slug: series.slug || '',
            overview: series.overview || '',
            first_air_date: series.first_air_date
              ? series.first_air_date.substring(0, 10)
              : '',
            poster_path: series.poster_path || '',
            backdrop_path: series.backdrop_path || '',
            is_active: series.is_active,
            number_of_seasons: series.number_of_seasons || 0,
            number_of_episodes: series.number_of_episodes || 0,
            vote_average: Math.round((series.vote_average || 0) * 10) / 10,
            publication_status: series.publication_status || 'published',

            seasons: series.seasons || [],
            cast: series.cast || [],
            created_by: series.created_by || [],
            collectionId: '',
            assigned_admin: series.assigned_admin || '',
            admin_access_level: series.admin_access_level || 'full-access',
            access_level: series.access_level || 'Free',
          });
        })
        .catch((_err) => {
          toast.error('خطا در دریافت اطلاعات سریال');
        })
        .finally(() => setLoading(false));
    }

    // Fetch available collections
    axios.get('/collections?type=series&limit=100').then((res) => {
      setCollections(res.data.data);
    });

    // Fetch admins if superadmin
    if (user?.role === 'superadmin') {
      axios.get('/users/admins').then((res) => {
        // Filter for users with admin roles
        const adminUsers = res.data.data.filter(
          (u: any) =>
            u.role === 'admin' ||
            u.role === 'superadmin' ||
            u.role.includes('admin')
        );
        setAdmins(adminUsers);
      });
    }
  }, [id, user]);

  const formik = useFormik<SeriesFormValues>({
    initialValues,
    enableReinitialize: true,
    validationSchema: validationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const payload: SeriesFormValues = {
          ...values,
          vote_average: Math.round((values.vote_average || 0) * 10) / 10,
        };
        // Remove empty strings for ObjectId fields
        if (!payload.assigned_admin) delete payload.assigned_admin;
        if (!payload.collectionId) delete payload.collectionId;

        // Ensure cast/crew only send IDs if needed, but mongoose might handle objects if logic allows.
        // Actually best to simplify to expected structure if creating new.
        // But for Series 'cast' and 'created_by' contain embedded docs { person: ID, ... }.
        // Formik values have populated person objects.
        // We should map them back to { person: person._id, ... }

        payload.cast = values.cast.map((c: any) => ({
          person: c.person._id || c.person,
          character: c.character,
          order: c.order,
        }));

        payload.created_by = values.created_by.map((c: any) => ({
          person: c.person._id || c.person,
          credit_id: c.credit_id,
        }));

        if (id) {
          await axios.put(`/series/${id}`, payload);
        } else {
          await axios.post('/series', payload);
        }
        navigate('/series');
      } catch (error: any) {
        const errorMsg = error.response?.data?.message || 'خطا در ذخیره سازی';
        toast.error(errorMsg);
      } finally {
        setLoading(false);
      }
    },
  });

  const [translateLoading, setTranslateLoading] = useState(false);

  const handleTranslatePeople = async () => {
    if (!id) return;
    setTranslateLoading(true);

    try {
      const res = await axios.post(`/series/${id}/translate-people`);
      toast.error(res.data.message);
    } catch (error: any) {
      toast.error('خطا در ترجمه اسامی');
    } finally {
      setTranslateLoading(false);
    }
  };

  /* handleTranslate removed */

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabIndex(newValue);
  };

  return (
    <Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 4,
        }}
      >
        <Typography variant='h4' sx={{ fontWeight: 'bold' }}>
          {id ? 'ویرایش سریال' : 'افزودن سریال جدید'}
        </Typography>
        {id && (
          <Button
            variant='contained'
            color='secondary'
            onClick={async () => {
              setLoading(true);
              try {
                // Send specific body to optionally enable auto-translate later if needed
                await axios.post(`/series/${id}/sync`, {
                  autoTranslate: false,
                });
                toast.success('سریال با موفقیت همگام‌سازی شد.');
                // Reload data
                await axios.get(`/series/id/${id}`);
                // Update state (simplified for brevity, ideally refactor fetch logic)
                window.location.reload();
              } catch (error) {
                toast.error('خطا در همگام‌سازی');
              } finally {
                setLoading(false);
              }
            }}
            disabled={loading}
          >
            {loading ? (
              <CircularProgress size={24} color='inherit' />
            ) : (
              'همگام‌سازی با TMDB'
            )}
          </Button>
        )}
      </Box>

      <Paper sx={{ p: 4, bgcolor: 'background.paper', borderRadius: 2 }}>
        <Tabs
          value={tabIndex}
          onChange={handleTabChange}
          sx={{ mb: 4, borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label='اطلاعات کلی' />
          <Tab label='فصل‌ها و قسمت‌ها' disabled={!id} />
          <Tab label='بازیگران و عوامل' />
        </Tabs>

        {tabIndex === 0 && (
          <form onSubmit={formik.handleSubmit}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  fullWidth
                  label='نام سریال (فارسی)'
                  name='name'
                  value={formik.values.name}
                  onChange={formik.handleChange}
                  error={formik.touched.name && Boolean(formik.errors.name)}
                  helperText={formik.touched.name && formik.errors.name}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position='end'>
                        <AITranslateButton
                          text={
                            formik.values.original_name || formik.values.name
                          }
                          onTranslate={(text) =>
                            formik.setFieldValue('name', text)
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
                  label='نام اصلی (انگلیسی)'
                  name='original_name'
                  value={formik.values.original_name}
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
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  multiline
                  rows={4}
                  label='خلاصه داستان'
                  name='overview'
                  value={formik.values.overview}
                  onChange={formik.handleChange}
                  InputProps={{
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
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <JalaliDatePicker
                  label='تاریخ شروع پخش'
                  value={formik.values.first_air_date}
                  onChange={(val: string | Date | null) =>
                    formik.setFieldValue('first_air_date', val)
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  fullWidth
                  type='number'
                  label='تعداد فصل‌ها'
                  name='number_of_seasons'
                  value={formik.values.number_of_seasons}
                  onChange={formik.handleChange}
                  error={
                    formik.touched.number_of_seasons &&
                    Boolean(formik.errors.number_of_seasons)
                  }
                  helperText={
                    formik.touched.number_of_seasons &&
                    formik.errors.number_of_seasons
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  fullWidth
                  type='number'
                  label='تعداد قسمت‌ها'
                  name='number_of_episodes'
                  value={formik.values.number_of_episodes}
                  onChange={formik.handleChange}
                  error={
                    formik.touched.number_of_episodes &&
                    Boolean(formik.errors.number_of_episodes)
                  }
                  helperText={
                    formik.touched.number_of_episodes &&
                    formik.errors.number_of_episodes
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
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
                  <MenuItem value='Exclusive'>
                    اشتراک الماس (Exclusive)
                  </MenuItem>
                </TextField>
              </Grid>

              {/* Admin Assignment (Super Admin Only) */}
              {user?.role === 'superadmin' && (
                <>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Autocomplete
                      options={admins}
                      getOptionLabel={(option) =>
                        option.username || option.email
                      }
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
                  onClick={() => navigate('/series')}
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
                        <Translate />
                      )
                    }
                  >
                    ترجمه اسامی بازیگران
                  </Button>
                )}
              </Grid>
            </Grid>
          </form>
        )}

        {tabIndex === 1 && id && (
          <Box>
            <SeasonsManager
              seriesId={id}
              seasons={formik.values.seasons}
              onChange={(newSeasons) =>
                formik.setFieldValue('seasons', newSeasons)
              }
            />
            <Box sx={{ mt: 4, display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant='contained'
                size='large'
                onClick={() => formik.handleSubmit()}
                disabled={loading}
                sx={{
                  background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
                  color: '#fff',
                }}
              >
                {loading ? <CircularProgress size={24} /> : 'ذخیره تغییرات'}
              </Button>
            </Box>
          </Box>
        )}
        {tabIndex === 2 && id && (
          <Box>
            <SeriesCastCrewManager
              cast={formik.values.cast || []}
              crew={formik.values.created_by || []}
              onCastChange={(newCast) => formik.setFieldValue('cast', newCast)}
              onCrewChange={(newCrew) =>
                formik.setFieldValue('created_by', newCrew)
              }
            />
            <Box sx={{ mt: 4, display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant='contained'
                size='large'
                onClick={() => formik.handleSubmit()}
                disabled={loading}
                sx={{
                  background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
                  color: '#fff',
                }}
              >
                {loading ? <CircularProgress size={24} /> : 'ذخیره تغییرات'}
              </Button>
            </Box>
          </Box>
        )}
      </Paper>
    </Box>
  );
};

export default SeriesFormPage;
