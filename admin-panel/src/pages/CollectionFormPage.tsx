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
  MenuItem,
  Autocomplete,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  IconButton,
} from '@mui/material';
import { Trash } from '@phosphor-icons/react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from '../config/axios';
import { useFormik } from 'formik';
import * as yup from 'yup';
import ImageUpload from '../components/shared/ImageUpload';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { toast, notifyError } from '../utils/notify';

interface CollectionSearchItem {
  _id: string;
  title?: string;
  name?: string;
  poster_path?: string;
  release_date?: string;
  first_air_date?: string;
}

const SortableItem = ({ item, index, onDelete }: any) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: item._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <ListItem
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      divider
      secondaryAction={
        <IconButton
          edge='end'
          aria-label='delete'
          onClick={onDelete}
          color='error'
        >
          <Trash />
        </IconButton>
      }
    >
      <ListItemAvatar>
        <Avatar
          src={item.poster_path}
          variant='rounded'
          sx={{ width: 50, height: 75 }}
        />
      </ListItemAvatar>
      <ListItemText
        primary={
          <Box display='flex' alignItems='center' gap={1}>
            <Typography
              variant='body2'
              color='text.secondary'
              sx={{ minWidth: 20 }}
            >
              #{index + 1}
            </Typography>
            <Typography>{item.title || item.name}</Typography>
          </Box>
        }
        secondary={item.release_date || item.first_air_date}
        sx={{ ml: 2 }}
      />
    </ListItem>
  );
};

const validationSchema = yup.object({
  name: yup.string().required('عنوان الزامی است'),
  slug: yup.string().required('اسلاگ الزامی است'),
  description: yup.string(),
  type: yup.string().oneOf(['movie', 'series']).required('نوع الزامی است'),
});

const CollectionFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<CollectionSearchItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<CollectionSearchItem[]>([]);

  const [initialValues, setInitialValues] = useState({
    name: '',
    slug: '',
    description: '',
    thumbnail: '',
    type: 'movie',
    items: [],
    background: {
      type: 'color',
      value: '#1a1a1a',
    },
    is_active: true,
    publication_status: 'published',
    priority: 0,
    showRank: false,
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setSelectedItems((items) => {
        const oldIndex = items.findIndex(
          (item) => item._id === active.id
        );
        const newIndex = items.findIndex(
          (item) => item._id === over.id
        );
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  useEffect(() => {
    if (id) {
      setLoading(true);
      axios
        .get(`/collections/id/${id}`)
        .then((res) => {
          const collection = res.data.data;
          setInitialValues({
            name: collection.name || '',
            slug: collection.slug || '',
            description: collection.description || '',
            thumbnail: collection.thumbnail || '',
            type: collection.type || 'movie',
            items: collection.items || [],
            background: collection.background || {
              type: 'color',
              value: '#1a1a1a',
            },
            is_active: collection.is_active,
            publication_status: collection.publication_status || 'published',
            priority: collection.priority || 0,
            showRank: collection.showRank || false,
          });
          setSelectedItems(collection.items.map((item: any) => item.contentId));
        })
        .catch((_err) => {
          toast.error('خطا در دریافت اطلاعات کالکشن');
        })
        .finally(() => setLoading(false));
    }
  }, [id]);

  const formik = useFormik({
    initialValues,
    enableReinitialize: true,
    validationSchema: validationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const payload = {
          ...values,
          items: selectedItems.map((item: any, index) => ({
            contentId: item._id,
            order: index,
          })),
        };

        if (id) {
          await axios.put(`/collections/${id}`, payload);
        } else {
          await axios.post('/collections', payload);
        }
        navigate('/collections');
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'خطا در ذخیره سازی');
      } finally {
        setLoading(false);
      }
    },
  });

  const handleSearch = async (query: string) => {
    if (!query) return;
    setSearchLoading(true);
    try {
      const endpoint = formik.values.type === 'movie' ? '/movies' : '/series';
      const res = await axios.get(
        `${endpoint}?page=1&limit=10&search=${query}`
      );
      setSearchResults(res.data.data);
    } catch (error) {
      notifyError(error);
    } finally {
      setSearchLoading(false);
    }
  };

  return (
    <Box>
      <Typography variant='h4' sx={{ mb: 4, fontWeight: 'bold' }}>
        {id ? 'ویرایش کالکشن' : 'افزودن کالکشن جدید'}
      </Typography>

      <Paper sx={{ p: 4, bgcolor: 'background.paper', borderRadius: 2 }}>
        <form onSubmit={formik.handleSubmit}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label='عنوان کالکشن'
                name='name'
                value={formik.values.name}
                onChange={formik.handleChange}
                error={formik.touched.name && Boolean(formik.errors.name)}
                helperText={formik.touched.name && formik.errors.name}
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
                select
                fullWidth
                label='نوع محتوا'
                name='type'
                value={formik.values.type}
                onChange={(e) => {
                  formik.handleChange(e);
                  setSelectedItems([]); // Clear items when type changes
                }}
                disabled={!!id} // Disable changing type on edit
              >
                <MenuItem value='movie'>فیلم</MenuItem>
                <MenuItem value='series'>سریال</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label='توضیحات'
                name='description'
                value={formik.values.description}
                onChange={formik.handleChange}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <ImageUpload
                label='تصویر کاور (Thumbnail)'
                value={formik.values.thumbnail}
                onChange={(url) => formik.setFieldValue('thumbnail', url)}
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Typography variant='h6' sx={{ mb: 2 }}>
                انتخاب محتوا
              </Typography>
              <Autocomplete
                multiple
                options={searchResults}
                getOptionLabel={(option) => option.title || option.name || ''}
                loading={searchLoading}
                onInputChange={(_event, newInputValue) => {
                  handleSearch(newInputValue);
                }}
                value={selectedItems}
                onChange={(_event, newValue) => {
                  setSelectedItems(newValue);
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label='جستجو و انتخاب'
                    placeholder='نام فیلم یا سریال را تایپ کنید...'
                  />
                )}
                renderTags={() => null} // Hide default tags
                isOptionEqualToValue={(option, value) =>
                  option._id === value._id
                }
              />

              {/* Selected Items List */}
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <List
                  sx={{ mt: 2, bgcolor: 'background.default', borderRadius: 1 }}
                >
                  <SortableContext
                    items={selectedItems.map((item: any) => item._id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {selectedItems.map((item: any, index) => (
                      <SortableItem
                        key={item._id}
                        item={item}
                        index={index}
                        onDelete={() => {
                          const newItems = [...selectedItems];
                          newItems.splice(index, 1);
                          setSelectedItems(newItems);
                        }}
                      />
                    ))}
                  </SortableContext>
                  {selectedItems.length === 0 && (
                    <Typography
                      variant='body2'
                      color='text.secondary'
                      sx={{ p: 2, textAlign: 'center' }}
                    >
                      هیچ آیتمی انتخاب نشده است.
                    </Typography>
                  )}
                </List>
              </DndContext>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                label='اولویت نمایش (عدد بالاتر = اولویت بیشتر)'
                name='priority'
                type='number'
                value={formik.values.priority}
                onChange={formik.handleChange}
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
                <MenuItem value='archived'>آرشیو</MenuItem>
              </TextField>
            </Grid>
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
            <Grid size={{ xs: 12, md: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formik.values.showRank}
                    onChange={formik.handleChange}
                    name='showRank'
                  />
                }
                label='نمایش رتبه (Ranked List)'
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
                onClick={() => navigate('/collections')}
              >
                انصراف
              </Button>
            </Grid>
          </Grid>
        </form>
      </Paper>
    </Box>
  );
};

export default CollectionFormPage;
