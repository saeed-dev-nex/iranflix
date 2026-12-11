import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  CardMedia,
  Chip,
  IconButton,
  CircularProgress,
  Tabs,
  Tab,
  Pagination,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
} from '@mui/material';
import {
  Plus,
  Trash,
  PencilSimple,
  Eye,
  SquaresFour,
  List as ListIcon,
  ArrowCounterClockwise,
} from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchPosts, deletePost, restorePost } from '../store/slices/blogSlice';
import { useNavigate } from 'react-router-dom';
import ConfirmModal from '../components/shared/ConfirmModal';
import RefreshButton from '../components/shared/RefreshButton';
import axios from '../config/axios';

import { toast, notifyError } from '../utils/notify';

const BlogPage = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { list, loading, pagination } = useAppSelector((state) => state.blog);

  const [tabValue, setTabValue] = useState('published');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<
    { name: string; count: number }[]
  >([]);

  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    // Fetch Categories
    const fetchCategories = async () => {
      try {
        const res = await axios.get('/blog/categories');
        setCategories(res.data.data);
      } catch (err) {
        notifyError(err);
      }
    };
    fetchCategories();
  }, []);

  useEffect(() => {
    dispatch(
      fetchPosts({
        page,
        limit,
        status: tabValue,
        category: category || undefined,
      })
    );
  }, [dispatch, page, limit, tabValue, category]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: string) => {
    setTabValue(newValue);
    setPage(1);
  };

  const handleViewChange = (
    _event: React.MouseEvent<HTMLElement>,
    newView: 'grid' | 'list' | null
  ) => {
    if (newView !== null) {
      setViewMode(newView);
    }
  };

  const handlePageChange = (
    _event: React.ChangeEvent<unknown>,
    value: number
  ) => {
    setPage(value);
  };

  const handleLimitChange = (event: any) => {
    setLimit(event.target.value);
    setPage(1);
  };

  const handleDelete = (id: string, permanent: boolean = false) => {
    setConfirmModal({
      open: true,
      title: permanent ? 'حذف دائمی پست' : 'حذف پست',
      message: permanent
        ? 'آیا از حذف دائمی این پست مطمئن هستید؟ این عملیات غیرقابل بازگشت است.'
        : 'آیا از انتقال این پست به آرشیو مطمئن هستید؟',
      type: 'error',
      onConfirm: async () => {
        setActionLoading(true);
        const resultAction = await dispatch(
          deletePost({ id, force: permanent })
        );
        if (deletePost.rejected.match(resultAction)) {
            toast.error('خطا: ' + (resultAction.payload || resultAction.error.message));
        } else {
          setConfirmModal((prev) => ({ ...prev, open: false }));
        }
        setActionLoading(false);
      },
    });
  };

  const handleRestore = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'بازگردانی پست',
      message: 'آیا از بازگردانی این پست از آرشیو مطمئن هستید؟',
      type: 'info',
      onConfirm: async () => {
        setActionLoading(true);
        await dispatch(restorePost(id));
        setActionLoading(false);
        setConfirmModal((prev) => ({ ...prev, open: false }));
      },
    });
  };

  return (
    <Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          mb: 4,
          alignItems: 'center',
        }}
      >
        <Typography variant='h4' fontWeight='bold'>
          مدیریت بلاگ
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <RefreshButton
            onClick={() =>
              dispatch(
                fetchPosts({
                  page,
                  limit,
                  status: tabValue,
                  category: category || undefined,
                })
              )
            }
            loading={loading}
          />
          <Button
            variant='contained'
            startIcon={<Plus />}
            onClick={() => navigate('/blog/new')}
            sx={{ background: 'linear-gradient(45deg, #00F0FF, #7000FF)' }}
          >
            نوشتن پست جدید
          </Button>
        </Box>
      </Box>

      <Paper sx={{ mb: 4, p: 2, borderRadius: 4 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          alignItems='center'
          justifyContent='space-between'
        >
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            textColor='primary'
            indicatorColor='primary'
            sx={{ '& .MuiTab-root': { fontWeight: 'bold' } }}
          >
            <Tab label='منتشر شده' value='published' />
            <Tab label='پیش‌نویس' value='draft' />
            <Tab label='آرشیو' value='archived' />
          </Tabs>

          <Stack
            direction='row'
            spacing={2}
            alignItems='center'
            sx={{ width: { xs: '100%', md: 'auto' } }}
          >
            <FormControl size='small' sx={{ minWidth: 150 }}>
              <InputLabel>دسته‌بندی</InputLabel>
              <Select
                value={category}
                label='دسته‌بندی'
                onChange={(e) => setCategory(e.target.value)}
              >
                <MenuItem value=''>همه</MenuItem>
                {categories.map((cat) => (
                  <MenuItem key={cat.name} value={cat.name}>
                    {cat.name} ({cat.count})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <ToggleButtonGroup
              value={viewMode}
              exclusive
              onChange={handleViewChange}
              size='small'
            >
              <ToggleButton value='grid'>
                <SquaresFour />
              </ToggleButton>
              <ToggleButton value='list'>
                <ListIcon />
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>
      </Paper>

      {loading ? (
        <CircularProgress sx={{ mt: 4, mx: 'auto', display: 'block' }} />
      ) : list.length === 0 ? (
        <Typography
          variant='h6'
          textAlign='center'
          color='text.secondary'
          sx={{ mt: 4 }}
        >
          پستی یافت نشد.
        </Typography>
      ) : viewMode === 'grid' ? (
        <Grid container spacing={3}>
          {list.map((post) => (
            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={post._id}>
              <Card
                sx={{
                  bgcolor: 'background.paper',
                  borderRadius: 4,
                  display: 'flex',
                  height: '100%',
                  flexDirection: 'column',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <CardMedia
                  component='img'
                  sx={{ height: 200, objectFit: 'cover' }}
                  image={
                    post.image ||
                    `https://source.unsplash.com/random?movie,cinema&sig=${post._id}`
                  }
                  alt={post.title}
                />
                <CardContent sx={{ flexGrow: 1 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      mb: 1,
                    }}
                  >
                    <Chip
                      label={post.category}
                      size='small'
                      color='primary'
                      variant='outlined'
                    />
                    <Typography variant='caption' color='text.secondary'>
                      {new Date(post.createdAt).toLocaleDateString('fa-IR')}
                    </Typography>
                  </Box>
                  <Typography
                    variant='h6'
                    fontWeight='bold'
                    gutterBottom
                    noWrap
                  >
                    {post.title}
                  </Typography>
                  <Typography
                    variant='body2'
                    color='text.secondary'
                    sx={{ mb: 2 }}
                  >
                    نویسنده:{' '}
                    {post.author?.name || post.author?.username || 'نامشخص'}
                  </Typography>
                </CardContent>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    p: 2,
                    borderTop: '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  <Box>
                    {tabValue === 'archived' ? (
                      <>
                        <IconButton
                          color='info'
                          onClick={() => handleRestore(post._id)}
                          title='بازگردانی'
                        >
                          <ArrowCounterClockwise />
                        </IconButton>
                        <IconButton aria-label='حذف'
                          color='error'
                          onClick={() => handleDelete(post._id, true)}
                          title='حذف دائمی'
                        >
                          <Trash />
                        </IconButton>
                      </>
                    ) : (
                      <>
                        <IconButton aria-label='ویرایش'
                          sx={{ color: '#00F0FF' }}
                          onClick={() => navigate(`/blog/${post._id}/edit`)}
                          title='ویرایش'
                        >
                          <PencilSimple />
                        </IconButton>
                        <IconButton aria-label='حذف'
                          sx={{ color: '#FF1744' }}
                          onClick={() => handleDelete(post._id)}
                          title='حذف'
                        >
                          <Trash />
                        </IconButton>
                      </>
                    )}
                  </Box>
                  <IconButton aria-label='مشاهده' title='مشاهده'>
                    <Eye />
                  </IconButton>
                </Box>
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : (
        <TableContainer component={Paper} sx={{ borderRadius: 4 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>تصویر</TableCell>
                <TableCell>عنوان</TableCell>
                <TableCell>دسته‌بندی</TableCell>
                <TableCell>نویسنده</TableCell>
                <TableCell>تاریخ</TableCell>
                <TableCell>بازدید</TableCell>
                <TableCell align='right'>عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.map((post) => (
                <TableRow key={post._id}>
                  <TableCell>
                    <img
                      src={post.image || '/placeholder.jpg'}
                      alt={post.title}
                      style={{
                        width: 50,
                        height: 50,
                        objectFit: 'cover',
                        borderRadius: 8,
                      }}
                    />
                  </TableCell>
                  <TableCell>{post.title}</TableCell>
                  <TableCell>
                    <Chip label={post.category} size='small' />
                  </TableCell>
                  <TableCell>
                    {post.author?.name || post.author?.username || 'نامشخص'}
                  </TableCell>
                  <TableCell>
                    {new Date(post.createdAt).toLocaleDateString('fa-IR')}
                  </TableCell>
                  <TableCell>{post.views}</TableCell>
                  <TableCell align='right'>
                    {tabValue === 'archived' ? (
                      <>
                        <IconButton
                          color='info'
                          onClick={() => handleRestore(post._id)}
                          title='بازگردانی'
                        >
                          <ArrowCounterClockwise />
                        </IconButton>
                        <IconButton aria-label='حذف'
                          color='error'
                          onClick={() => handleDelete(post._id, true)}
                          title='حذف دائمی'
                        >
                          <Trash />
                        </IconButton>
                      </>
                    ) : (
                      <>
                        <IconButton aria-label='ویرایش'
                          sx={{ color: '#00F0FF' }}
                          onClick={() => navigate(`/blog/${post._id}/edit`)}
                          title='ویرایش'
                        >
                          <PencilSimple />
                        </IconButton>
                        <IconButton aria-label='حذف'
                          sx={{ color: '#FF1744' }}
                          onClick={() => handleDelete(post._id)}
                          title='حذف'
                        >
                          <Trash />
                        </IconButton>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Pagination */}
      {list.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            mt: 4,
            alignItems: 'center',
            gap: 2,
          }}
        >
          {pagination.totalPages > 1 && (
            <Pagination
              count={pagination.totalPages}
              page={page}
              onChange={handlePageChange}
              color='primary'
              shape='rounded'
            />
          )}
          <FormControl size='small'>
            <Select
              value={limit}
              onChange={handleLimitChange}
              sx={{ minWidth: 80, bgcolor: 'background.paper' }}
            >
              <MenuItem value={10}>10</MenuItem>
              <MenuItem value={15}>15</MenuItem>
              <MenuItem value={20}>20</MenuItem>
              <MenuItem value={25}>25</MenuItem>
              <MenuItem value={50}>50</MenuItem>
            </Select>
          </FormControl>
        </Box>
      )}

      <ConfirmModal
        open={confirmModal.open}
        onClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
        loading={actionLoading}
      />
    </Box>
  );
};

export default BlogPage;
