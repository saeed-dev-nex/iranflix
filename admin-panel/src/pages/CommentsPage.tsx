import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Chip,
  CircularProgress,
  Avatar,
  Stack,
  Tabs,
  Tab,
  Badge,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Rating,
  Card,
  CardMedia,
  CardContent,
  Grid,
  Tooltip,
} from '@mui/material';
import { Check, X, Trash, Eye } from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  fetchComments,
  deleteComment,
  updateCommentStatus,
} from '../store/slices/commentsSlice';
import ConfirmModal from '../components/shared/ConfirmModal';
import RefreshButton from '../components/shared/RefreshButton';
import ListSearchPagination, { usePagedList } from '../components/shared/ListSearchPagination';

const CommentsPage = () => {
  const dispatch = useAppDispatch();
  const { list, loading } = useAppSelector((state) => state.comments);

  const [tabValue, setTabValue] = useState(0);
  const [actionLoading, setActionLoading] = useState(false);
  const [viewModal, setViewModal] = useState<{
    open: boolean;
    comment: any | null;
  }>({
    open: false,
    comment: null,
  });
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  useEffect(() => {
    dispatch(fetchComments());
  }, [dispatch]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleStatus = async (id: string, status: string) => {
    await dispatch(updateCommentStatus({ id, status }));
    if (viewModal.open && viewModal.comment?._id === id) {
      setViewModal((prev) => ({
        ...prev,
        comment: { ...prev.comment, status },
      }));
    }
  };

  const handleDelete = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'حذف نظر',
      message: 'آیا مطمئن هستید؟',
      type: 'error',
      onConfirm: async () => {
        setActionLoading(true);
        await dispatch(deleteComment(id));
        setActionLoading(false);
        setConfirmModal((prev) => ({ ...prev, open: false }));
        if (viewModal.open) setViewModal({ open: false, comment: null });
      },
    });
  };

  const getFilteredComments = () => {
    switch (tabValue) {
      case 0:
        return list.filter((c) => c.targetModel === 'Movie');
      case 1:
        return list.filter((c) => c.targetModel === 'TVSeries');
      case 2:
        return list.filter((c) => c.targetModel === 'Blog');
      default:
        return list;
    }
  };
  const pagedList = usePagedList(getFilteredComments(), (c) => `${c.content ?? ''} ${c.user?.username ?? ''}`);

  const getUnreadCount = (model: string) => {
    return list.filter((c) => c.targetModel === model && c.status === 'pending')
      .length;
  };

  const getTargetName = (comment: any) => {
    if (!comment.targetId) return 'نامشخص';
    return comment.targetId.title || comment.targetId.name || 'بدون عنوان';
  };

  const getTargetImage = (comment: any) => {
    if (!comment.targetId) return '';
    return comment.targetId.poster_path || comment.targetId.image || '';
  };

  if (loading && list.length === 0)
    return <CircularProgress sx={{ mt: 4, mx: 'auto', display: 'block' }} />;

  return (
    <Box>
      <Box
        display='flex'
        justifyContent='space-between'
        alignItems='center'
        mb={4}
      >
        <Typography variant='h4' fontWeight='bold'>
          مدیریت نظرات
        </Typography>
        <RefreshButton
          onClick={() => dispatch(fetchComments())}
          loading={loading}
        />
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab
            label={
              <Badge
                badgeContent={getUnreadCount('Movie')}
                color='error'
                sx={{ pl: 1 }}
              >
                فیلم‌ها
              </Badge>
            }
          />
          <Tab
            label={
              <Badge
                badgeContent={getUnreadCount('TVSeries')}
                color='error'
                sx={{ pl: 1 }}
              >
                سریال‌ها
              </Badge>
            }
          />
          <Tab
            label={
              <Badge
                badgeContent={getUnreadCount('Blog')}
                color='error'
                sx={{ pl: 1 }}
              >
                وبلاگ
              </Badge>
            }
          />
        </Tabs>
      </Box>

      <ListSearchPagination
        query={pagedList.query}
        onQueryChange={pagedList.setQuery}
        page={pagedList.page}
        totalPages={pagedList.totalPages}
        onPageChange={pagedList.setPage}
      />
      <TableContainer
        component={Paper}
        sx={{ bgcolor: 'background.paper', borderRadius: 4 }}
      >
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>کاربر</TableCell>
              <TableCell>مربوط به</TableCell>
              <TableCell>خلاصه نظر</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell align='left'>عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedList.paged.map((comment) => (
              <TableRow key={comment._id}>
                <TableCell>
                  <Stack direction='row' spacing={2} alignItems='center'>
                    <Avatar
                      src={comment.user?.avatar}
                      alt={comment.user?.username}
                    />
                    <Box>
                      <Typography variant='body2' fontWeight='bold'>
                        {comment.user?.username || 'کاربر ناشناس'}
                      </Typography>
                      <Typography variant='caption' color='text.secondary'>
                        {new Date(comment.createdAt).toLocaleDateString(
                          'fa-IR'
                        )}
                      </Typography>
                    </Box>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Typography variant='body2' fontWeight='medium'>
                    {getTargetName(comment)}
                  </Typography>
                  <Typography variant='caption' color='text.secondary'>
                    {comment.targetModel === 'Movie'
                      ? 'فیلم'
                      : comment.targetModel === 'TVSeries'
                      ? 'سریال'
                      : 'پست'}
                  </Typography>
                </TableCell>
                <TableCell sx={{ maxWidth: 300 }}>
                  <Typography noWrap variant='body2'>
                    {comment.content}
                  </Typography>
                  {comment.rating && (
                    <Rating
                      value={comment.rating}
                      readOnly
                      size='small'
                      sx={{ mt: 0.5 }}
                    />
                  )}
                </TableCell>
                <TableCell>
                  <Chip
                    label={
                      comment.status === 'approved'
                        ? 'تایید شده'
                        : comment.status === 'rejected'
                        ? 'رد شده'
                        : 'در انتظار'
                    }
                    color={
                      comment.status === 'approved'
                        ? 'success'
                        : comment.status === 'rejected'
                        ? 'error'
                        : 'warning'
                    }
                    size='small'
                  />
                </TableCell>
                <TableCell align='left'>
                  <Tooltip title='مشاهده کامل'>
                    <IconButton aria-label='مشاهده'
                      color='info'
                      onClick={() =>
                        setViewModal({ open: true, comment: comment })
                      }
                    >
                      <Eye />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title='تایید'>
                    <IconButton aria-label='تأیید'
                      color='success'
                      onClick={() => handleStatus(comment._id, 'approved')}
                      disabled={comment.status === 'approved'}
                    >
                      <Check />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title='رد کردن'>
                    <IconButton
                      color='warning'
                      onClick={() => handleStatus(comment._id, 'rejected')}
                      disabled={comment.status === 'rejected'}
                    >
                      <X />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title='حذف'>
                    <IconButton aria-label='حذف'
                      color='error'
                      onClick={() => handleDelete(comment._id)}
                    >
                      <Trash />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
            {getFilteredComments().length === 0 && (
              <TableRow>
                <TableCell colSpan={5} align='center' sx={{ py: 8 }}>
                  <Typography color='text.secondary'>
                    هیچ نظری یافت نشد
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* View Modal */}
      <Dialog
        open={viewModal.open}
        onClose={() => setViewModal({ open: false, comment: null })}
        maxWidth='md'
        fullWidth
      >
        {viewModal.comment && (
          <>
            <DialogTitle sx={{ borderBottom: 1, borderColor: 'divider' }}>
              جزئیات نظر
            </DialogTitle>
            <DialogContent sx={{ mt: 2 }}>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Card variant='outlined'>
                    {getTargetImage(viewModal.comment) && (
                      <CardMedia
                        component='img'
                        height='200'
                        image={getTargetImage(viewModal.comment)}
                        alt={getTargetName(viewModal.comment)}
                        sx={{ objectFit: 'cover' }}
                      />
                    )}
                    <CardContent>
                      <Typography variant='h6' gutterBottom>
                        {getTargetName(viewModal.comment)}
                      </Typography>
                      <Chip
                        label={viewModal.comment.targetModel}
                        size='small'
                        color='primary'
                        variant='outlined'
                      />
                    </CardContent>
                  </Card>
                </Grid>
                <Grid size={{ xs: 12, md: 8 }}>
                  <Stack spacing={3}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                        p: 2,
                        bgcolor: 'action.hover',
                        borderRadius: 2,
                      }}
                    >
                      <Avatar
                        src={viewModal.comment.user?.avatar}
                        sx={{ width: 56, height: 56 }}
                      />
                      <Box>
                        <Typography variant='subtitle1' fontWeight='bold'>
                          {viewModal.comment.user?.username}
                        </Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {new Date(viewModal.comment.createdAt).toLocaleString(
                            'fa-IR'
                          )}
                        </Typography>
                      </Box>
                      {viewModal.comment.rating && (
                        <Box sx={{ ml: 'auto' }}>
                          <Rating
                            value={viewModal.comment.rating}
                            readOnly
                            size='medium'
                          />
                        </Box>
                      )}
                    </Box>

                    <Paper variant='outlined' sx={{ p: 3, minHeight: 150 }}>
                      <Typography
                        variant='body1'
                        sx={{ whiteSpace: 'pre-wrap' }}
                      >
                        {viewModal.comment.content}
                      </Typography>
                    </Paper>

                    <Box>
                      <Typography variant='subtitle2' gutterBottom>
                        وضعیت فعلی:
                      </Typography>
                      <Chip
                        label={
                          viewModal.comment.status === 'approved'
                            ? 'تایید شده'
                            : viewModal.comment.status === 'rejected'
                            ? 'رد شده'
                            : 'در انتظار بررسی'
                        }
                        color={
                          viewModal.comment.status === 'approved'
                            ? 'success'
                            : viewModal.comment.status === 'rejected'
                            ? 'error'
                            : 'warning'
                        }
                      />
                    </Box>
                  </Stack>
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions sx={{ p: 3, borderTop: 1, borderColor: 'divider' }}>
              <Button
                onClick={() => handleDelete(viewModal.comment._id)}
                color='error'
                startIcon={<Trash />}
              >
                حذف
              </Button>
              <Box sx={{ flexGrow: 1 }} />
              <Button
                onClick={() => handleStatus(viewModal.comment._id, 'rejected')}
                color='warning'
                variant='outlined'
                startIcon={<X />}
                disabled={viewModal.comment.status === 'rejected'}
              >
                رد کردن
              </Button>
              <Button
                onClick={() => handleStatus(viewModal.comment._id, 'approved')}
                color='success'
                variant='contained'
                startIcon={<Check />}
                disabled={viewModal.comment.status === 'approved'}
              >
                تایید کردن
              </Button>
              <Button
                onClick={() => setViewModal({ open: false, comment: null })}
              >
                بستن
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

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

export default CommentsPage;
