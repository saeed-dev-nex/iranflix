import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  Chip,
  CircularProgress,
  TableRow,
  Avatar,
  TextField,
  Pagination,
  IconButton,
  Tooltip,
} from '@mui/material';
import VideoLibrary from '@mui/icons-material/VideoLibrary';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import axios from '../config/axios';
import UserLibraryModal from '../components/users/UserLibraryModal';
import RefreshButton from '../components/shared/RefreshButton';
import ConfirmModal from '../components/shared/ConfirmModal';
import { notifyError, toast } from '../utils/notify';

interface User {
  _id: string;
  username: string;
  email: string;
  role: string;
  status?: 'active' | 'pending' | 'banned';
  avatar?: string;
  subscription?: {
    plan: string;
  };
}

const PAGE_SIZE = 20;

const statusChip = (status?: User['status']) => {
  switch (status) {
    case 'banned':
      return <Chip label='مسدود' color='error' size='small' />;
    case 'pending':
      return <Chip label='در انتظار تأیید' color='warning' size='small' />;
    default:
      return <Chip label='فعال' color='success' size='small' variant='outlined' />;
  }
};

const UsersPage = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [statusTarget, setStatusTarget] = useState<User | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get('/users', {
        params: { page, limit: PAGE_SIZE },
      });
      setUsers(res.data.data);
      setTotalPages(res.data.totalPages || 1);
    } catch (error) {
      notifyError(error);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const toggleStatus = async () => {
    if (!statusTarget) return;
    const next = statusTarget.status === 'banned' ? 'active' : 'banned';
    try {
      await axios.put(`/users/${statusTarget._id}/status`, { status: next });
      toast.success(
        next === 'banned' ? 'کاربر مسدود شد' : 'مسدودیت کاربر برداشته شد'
      );
      setStatusTarget(null);
      fetchUsers();
    } catch (error) {
      notifyError(error);
    }
  };

  const visible = search.trim()
    ? users.filter(
        (u) =>
          u.username.toLowerCase().includes(search.trim().toLowerCase()) ||
          u.email.toLowerCase().includes(search.trim().toLowerCase())
      )
    : users;

  return (
    <Box>
      <Box
        display='flex'
        justifyContent='space-between'
        alignItems='center'
        mb={4}
        flexWrap='wrap'
        gap={2}
      >
        <Typography variant='h4' fontWeight='bold'>
          مدیریت کاربران
        </Typography>
        <Box display='flex' gap={2} alignItems='center'>
          <TextField
            size='small'
            label='جستجو در این صفحه'
            placeholder='نام کاربری یا ایمیل'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            inputProps={{ 'aria-label': 'جستجوی کاربر' }}
          />
          <RefreshButton onClick={fetchUsers} loading={loading} />
        </Box>
      </Box>

      {loading ? (
        <CircularProgress sx={{ mt: 4, mx: 'auto', display: 'block' }} />
      ) : (
        <TableContainer
          component={Paper}
          sx={{ bgcolor: 'background.paper', borderRadius: 4 }}
        >
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>کاربر</TableCell>
                <TableCell>ایمیل</TableCell>
                <TableCell>نقش</TableCell>
                <TableCell>وضعیت</TableCell>
                <TableCell>وضعیت اشتراک</TableCell>
                <TableCell align='center'>عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((user) => (
                <TableRow key={user._id}>
                  <TableCell
                    sx={{ display: 'flex', alignItems: 'center', gap: 2 }}
                  >
                    <Avatar src={user.avatar} alt={user.username} />
                    {user.username}
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.role}</TableCell>
                  <TableCell>{statusChip(user.status)}</TableCell>
                  <TableCell>
                    <Chip
                      label={user.subscription?.plan || 'رایگان'}
                      color={
                        user.subscription?.plan === 'Diamond'
                          ? 'secondary'
                          : user.subscription?.plan === 'Gold'
                            ? 'warning'
                            : 'default'
                      }
                      size='small'
                      variant={
                        user.subscription?.plan === 'Free'
                          ? 'outlined'
                          : 'filled'
                      }
                    />
                  </TableCell>
                  <TableCell align='center'>
                    <Tooltip title='کتابخانه شخصی'>
                      <IconButton
                        color='primary'
                        aria-label={`کتابخانه شخصی ${user.username}`}
                        onClick={() =>
                          setSelectedUser({ id: user._id, name: user.username })
                        }
                      >
                        <VideoLibrary />
                      </IconButton>
                    </Tooltip>
                    <Tooltip
                      title={
                        user.status === 'banned'
                          ? 'رفع مسدودیت'
                          : 'مسدود کردن کاربر'
                      }
                    >
                      <IconButton
                        color={user.status === 'banned' ? 'success' : 'error'}
                        aria-label={
                          user.status === 'banned'
                            ? `رفع مسدودیت ${user.username}`
                            : `مسدود کردن ${user.username}`
                        }
                        onClick={() => setStatusTarget(user)}
                      >
                        {user.status === 'banned' ? (
                          <CheckCircleIcon />
                        ) : (
                          <BlockIcon />
                        )}
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
              {visible.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align='center'>
                    کاربری یافت نشد.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {totalPages > 1 && (
        <Box display='flex' justifyContent='center' mt={3}>
          <Pagination
            count={totalPages}
            page={page}
            onChange={(_, p) => setPage(p)}
            color='primary'
            aria-label='صفحه‌بندی کاربران'
          />
        </Box>
      )}

      <UserLibraryModal
        open={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        userId={selectedUser?.id || null}
        username={selectedUser?.name || ''}
      />

      <ConfirmModal
        open={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        onConfirm={toggleStatus}
        title={
          statusTarget?.status === 'banned'
            ? 'رفع مسدودیت کاربر'
            : 'مسدود کردن کاربر'
        }
        message={
          statusTarget?.status === 'banned'
            ? `آیا مسدودیت «${statusTarget?.username}» برداشته شود؟`
            : `آیا «${statusTarget?.username}» مسدود شود؟ نشست‌های فعال او باطل می‌شوند.`
        }
        confirmText={
          statusTarget?.status === 'banned' ? 'رفع مسدودیت' : 'مسدود کن'
        }
        type={statusTarget?.status === 'banned' ? 'success' : 'error'}
      />
    </Box>
  );
};

export default UsersPage;
