import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  CircularProgress,
  Button,
  TextField,
  MenuItem,
  Stack,
} from '@mui/material';
import { Trash, Eye } from '@phosphor-icons/react';
import axios from '../config/axios';
import ConfirmModal from '../components/shared/ConfirmModal';
import RefreshButton from '../components/shared/RefreshButton';

import { notifyError } from '../utils/notify';
import ListSearchPagination, { usePagedList } from '../components/shared/ListSearchPagination';

interface Request {
  _id: string;
  user: { name: string; username: string; email: string };
  title: string;
  imdbLink?: string;
  type: 'Movie' | 'Series';
  status: 'pending' | 'in-progress' | 'done' | 'rejected';
  adminResponse?: string;
  createdAt: string;
}

const RequestsPage = () => {
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');

  // For Admin Response
  const [selectedReq, setSelectedReq] = useState<string | null>(null);
  const [adminResponse, setAdminResponse] = useState('');

  const [actionLoading, setActionLoading] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/requests');
      setRequests(res.data.data);
    } catch (error) {
      notifyError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleStatusUpdate = async (
    id: string,
    status: 'in-progress' | 'done' | 'rejected' | 'pending',
    response?: string
  ) => {
    try {
      setActionLoading(true);
      await axios.put(`/requests/${id}`, { status, adminResponse: response });
      fetchRequests();
      setSelectedReq(null);
      setAdminResponse('');
    } catch (error) {
      notifyError(error);
      setConfirmModal({
        open: true,
        title: 'خطا',
        message: 'خطا در تغییر وضعیت',
        type: 'error',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setConfirmModal({
      open: true,
      title: 'حذف درخواست',
      message: 'آیا از حذف این درخواست مطمئن هستید؟',
      type: 'error',
      onConfirm: async () => {
        setActionLoading(true);
        try {
          await axios.delete(`/requests/${id}`);
          fetchRequests();
          setConfirmModal((prev) => ({ ...prev, open: false }));
        } catch (error) {
          notifyError(error);
          setConfirmModal({
            open: true,
            title: 'خطا',
            message: 'خطا در حذف درخواست',
            type: 'error',
            onConfirm: () =>
              setConfirmModal((prev) => ({ ...prev, open: false })),
          });
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  const filteredRequests = requests.filter((req) =>
    filterStatus === 'all' ? true : req.status === filterStatus
  );
  const pagedList = usePagedList(filteredRequests, (r) => `${r.title ?? ''} ${r.user?.username ?? ''} ${r.status ?? ''}`);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in-progress':
        return 'info';
      case 'done':
        return 'success';
      case 'rejected':
        return 'error';
      default:
        return 'warning';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'in-progress':
        return 'در حال انجام';
      case 'done':
        return 'تکمیل شده';
      case 'rejected':
        return 'رد شده';
      default:
        return 'در انتظار';
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 4 }}>
        <Box display='flex' alignItems='center' gap={2}>
          <Typography variant='h4' fontWeight='bold'>
            مدیریت درخواست‌ها
          </Typography>
          <RefreshButton onClick={fetchRequests} loading={loading} />
        </Box>
        <TextField
          select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          size='small'
          sx={{ width: 150 }}
        >
          <MenuItem value='all'>همه</MenuItem>
          <MenuItem value='pending'>در انتظار</MenuItem>
          <MenuItem value='in-progress'>در حال انجام</MenuItem>
          <MenuItem value='done'>تکمیل شده</MenuItem>
          <MenuItem value='rejected'>رد شده</MenuItem>
        </TextField>
      </Box>

      <ListSearchPagination
        query={pagedList.query}
        onQueryChange={pagedList.setQuery}
        page={pagedList.page}
        totalPages={pagedList.totalPages}
        onPageChange={pagedList.setPage}
      />
      <TableContainer component={Paper} sx={{ borderRadius: 4 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>کاربر</TableCell>
              <TableCell>عنوان درخواستی</TableCell>
              <TableCell>نوع</TableCell>
              <TableCell>لینک IMDB</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>تاریخ</TableCell>
              <TableCell align='center'>عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedList.paged.map((req) => (
              <React.Fragment key={req._id}>
                <TableRow>
                  <TableCell>
                    <Typography variant='body2' fontWeight='bold'>
                      {req.user?.name || req.user?.username || 'کاربر حذف شده'}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {req.user?.email}
                    </Typography>
                  </TableCell>
                  <TableCell>{req.title}</TableCell>
                  <TableCell>
                    {req.type === 'Movie' ? 'فیلم' : 'سریال'}
                  </TableCell>
                  <TableCell>
                    {req.imdbLink ? (
                      <a
                        href={req.imdbLink}
                        target='_blank'
                        rel='noopener noreferrer'
                        style={{ color: '#00F0FF' }}
                      >
                        مشاهده
                      </a>
                    ) : (
                      '-'
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={getStatusLabel(req.status)}
                      color={getStatusColor(req.status) as any}
                      size='small'
                    />
                  </TableCell>
                  <TableCell>
                    {new Date(req.createdAt).toLocaleDateString('fa-IR')}
                  </TableCell>
                  <TableCell align='center'>
                    <Stack direction='row' spacing={1} justifyContent='center'>
                      <IconButton aria-label='مشاهده'
                        color='primary'
                        onClick={() => {
                          setSelectedReq(
                            selectedReq === req._id ? null : req._id
                          );
                          setAdminResponse(req.adminResponse || '');
                        }}
                        title='پاسخ و تغییر وضعیت'
                      >
                        <Eye />
                      </IconButton>
                      <IconButton aria-label='حذف'
                        color='error'
                        onClick={() => handleDelete(req._id)}
                        title='حذف'
                      >
                        <Trash />
                      </IconButton>
                    </Stack>
                  </TableCell>
                </TableRow>

                {/* Response / Quick Action Row */}
                {selectedReq === req._id && (
                  <TableRow sx={{ bg: 'rgba(255,255,255,0.02)' }}>
                    <TableCell colSpan={7}>
                      <Box
                        sx={{
                          p: 2,
                          display: 'flex',
                          gap: 2,
                          alignItems: 'flex-start',
                        }}
                      >
                        <TextField
                          fullWidth
                          label='پاسخ ادمین'
                          value={adminResponse}
                          onChange={(e) => setAdminResponse(e.target.value)}
                          size='small'
                          multiline
                        />
                        <Stack direction='row' spacing={1}>
                          <Button
                            variant='contained'
                            color='info'
                            size='small'
                            onClick={() =>
                              handleStatusUpdate(
                                req._id,
                                'in-progress',
                                adminResponse
                              )
                            }
                            disabled={actionLoading}
                          >
                            در حال انجام
                          </Button>
                          <Button
                            variant='contained'
                            color='success'
                            size='small'
                            onClick={() =>
                              handleStatusUpdate(req._id, 'done', adminResponse)
                            }
                            disabled={actionLoading}
                          >
                            تکمیل
                          </Button>
                          <Button
                            variant='contained'
                            color='error'
                            size='small'
                            onClick={() =>
                              handleStatusUpdate(
                                req._id,
                                'rejected',
                                adminResponse
                              )
                            }
                            disabled={actionLoading}
                          >
                            رد کردن
                          </Button>
                        </Stack>
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            ))}
            {filteredRequests.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} align='center' sx={{ py: 4 }}>
                  هیچ درخواستی یافت نشد.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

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

export default RequestsPage;
