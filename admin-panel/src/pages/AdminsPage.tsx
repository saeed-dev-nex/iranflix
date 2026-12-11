import { useState, useEffect } from 'react';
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
  Avatar,
  Chip,
  CircularProgress,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
} from '@mui/material';
import { Plus, Trash, Prohibit, CheckCircle } from '@phosphor-icons/react';
import axios from '../config/axios';
import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';

import ConfirmModal from '../components/shared/ConfirmModal';
import RefreshButton from '../components/shared/RefreshButton';

import { notifyError } from '../utils/notify';
import ListSearchPagination, { usePagedList } from '../components/shared/ListSearchPagination';

const AdminsPage = () => {
  const { user } = useAppSelector((state) => state.auth);
  const [admins, setAdmins] = useState<any[]>([]);
  const pagedList = usePagedList(admins, (a) => `${a.username ?? ''} ${a.email ?? ''} ${a.role ?? ''}`);
  const [loading, setLoading] = useState(false);
  const [openInvite, setOpenInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [selectedRole, setSelectedRole] = useState('admin');

  const [actionLoading, setActionLoading] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  const fetchAdmins = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/users/admins');
      setAdmins(res.data.data);
    } catch (error) {
      notifyError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'superadmin') {
      fetchAdmins();
    }
  }, [user]);

  const getPermissionsForRole = (role: string) => {
    switch (role) {
      case 'movie_admin':
        return ['manage_movies', 'manage_actors', 'manage_genres'];
      case 'series_admin':
        return ['manage_series', 'manage_episodes', 'manage_genres'];
      case 'blog_admin':
        return ['manage_blog'];
      case 'comment_admin':
        return ['manage_comments'];
      case 'admin':
      default:
        return [
          'manage_movies',
          'manage_series',
          'manage_blog',
          'manage_comments',
          'manage_users',
          'manage_genres',
        ];
    }
  };

  const getDutyLabel = (admin: any) => {
    if (admin.role === 'superadmin') return 'مدیر کل';

    // Check specific roles first
    if (admin.role === 'admin') return 'ادمین کامل';
    if (admin.role === 'movie_admin') return 'ادمین فیلم‌ها';
    if (admin.role === 'series_admin') return 'ادمین سریال‌ها';
    if (admin.role === 'blog_admin') return 'ادمین بلاگ';
    if (admin.role === 'comment_admin') return 'ادمین نظرات';

    // Fallback based on perms (legacy support)
    const perms = admin.permissions || [];
    if (perms.includes('manage_users')) return 'ادمین کامل';
    if (perms.includes('manage_movies') && !perms.includes('manage_series'))
      return 'ادمین فیلم‌ها';
    if (perms.includes('manage_series') && !perms.includes('manage_movies'))
      return 'ادمین سریال‌ها';
    if (perms.includes('manage_blog')) return 'ادمین بلاگ';
    if (perms.includes('manage_comments')) return 'ادمین نظرات';
    return 'ادمین';
  };

  const handleInvite = async () => {
    try {
      const permissions = getPermissionsForRole(selectedRole);
      // Send selectedRole as specificRole to backend
      await axios.post('/auth/invite', {
        email: inviteEmail,
        permissions,
        specificRole: selectedRole,
      });
      setOpenInvite(false);
      setInviteEmail('');
      setSelectedRole('admin');
      setConfirmModal({
        open: true,
        title: 'موفقیت',
        message: 'دعوت‌نامه ارسال شد',
        type: 'success',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    } catch (error: any) {
      notifyError(error);
      const message = error.response?.data?.message || 'خطا در ارسال دعوت‌نامه';
      setConfirmModal({
        open: true,
        title: 'خطا',
        message: message,
        type: 'error',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'active' ? 'banned' : 'active';
      await axios.put(`/users/admin/${id}`, { status: newStatus });
      fetchAdmins();
    } catch (error) {
      notifyError(error);
      setConfirmModal({
        open: true,
        title: 'خطا',
        message: 'خطا در تغییر وضعیت',
        type: 'error',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    }
  };

  const handleDeleteAdmin = async (id: string) => {
    setConfirmModal({
      open: true,
      title: 'حذف ادمین',
      message: 'آیا از حذف این ادمین اطمینان دارید؟',
      type: 'error',
      onConfirm: async () => {
        setActionLoading(true);
        try {
          await axios.delete(`/users/admin/${id}`);
          fetchAdmins();
          setConfirmModal((prev) => ({ ...prev, open: false }));
        } catch (error) {
          notifyError(error);
          setConfirmModal({
            open: true,
            title: 'خطا',
            message: 'خطا در حذف ادمین',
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

  if (user?.role !== 'superadmin') {
    return <Navigate to='/' replace />;
  }

  if (loading)
    return <CircularProgress sx={{ mt: 4, mx: 'auto', display: 'block' }} />;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 4 }}>
        <Box display='flex' alignItems='center' gap={2}>
          <Typography variant='h4' fontWeight='bold'>
            مدیریت ادمین‌ها
          </Typography>
          <RefreshButton onClick={fetchAdmins} loading={loading} />
        </Box>
        <Button
          variant='contained'
          startIcon={<Plus />}
          onClick={() => setOpenInvite(true)}
          sx={{ background: 'linear-gradient(45deg, #00F0FF, #7000FF)' }}
        >
          دعوت ادمین جدید
        </Button>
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
              <TableCell>ایمیل</TableCell>
              <TableCell>وظیفه</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedList.paged.map((admin) => (
              <TableRow key={admin._id}>
                <TableCell
                  sx={{ display: 'flex', alignItems: 'center', gap: 2 }}
                >
                  <Avatar src={admin.avatar} />
                  <Box>
                    <Typography variant='body2'>
                      {admin.firstName || admin.lastName
                        ? `${admin.firstName || ''} ${admin.lastName || ''}`
                        : admin.username}
                    </Typography>
                    {(admin.firstName || admin.lastName) && (
                      <Typography variant='caption' color='text.secondary'>
                        {admin.username}
                      </Typography>
                    )}
                  </Box>
                </TableCell>
                <TableCell>{admin.email}</TableCell>
                <TableCell>
                  <Chip
                    label={getDutyLabel(admin)}
                    color={
                      admin.role === 'superadmin' ? 'secondary' : 'primary'
                    }
                    size='small'
                  />
                </TableCell>
                <TableCell>
                  <Chip
                    label={admin.status === 'active' ? 'فعال' : 'غیرفعال'}
                    color={admin.status === 'active' ? 'success' : 'error'}
                    size='small'
                    variant='outlined'
                  />
                </TableCell>
                <TableCell>
                  {admin.role !== 'superadmin' && (
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <IconButton aria-label='مسدود کردن'
                        color={
                          admin.status === 'active' ? 'warning' : 'success'
                        }
                        onClick={() =>
                          handleToggleStatus(admin._id, admin.status)
                        }
                        title={
                          admin.status === 'active'
                            ? 'غیرفعال کردن'
                            : 'فعال کردن'
                        }
                      >
                        {admin.status === 'active' ? (
                          <Prohibit />
                        ) : (
                          <CheckCircle />
                        )}
                      </IconButton>
                      <IconButton aria-label='حذف'
                        color='error'
                        onClick={() => handleDeleteAdmin(admin._id)}
                        title='حذف'
                      >
                        <Trash />
                      </IconButton>
                    </Box>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={openInvite} onClose={() => setOpenInvite(false)}>
        <DialogTitle>دعوت ادمین جدید</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin='dense'
            label='ایمیل'
            type='email'
            fullWidth
            variant='outlined'
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            sx={{ mb: 2 }}
          />
          <FormControl fullWidth>
            <InputLabel id='role-select-label'>وظیفه ادمین</InputLabel>
            <Select
              labelId='role-select-label'
              value={selectedRole}
              label='وظیفه ادمین'
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              <MenuItem value='admin'>ادمین کامل</MenuItem>
              <MenuItem value='movie_admin'>ادمین فیلم‌ها</MenuItem>
              <MenuItem value='series_admin'>ادمین سریال‌ها</MenuItem>
              <MenuItem value='blog_admin'>ادمین بلاگ</MenuItem>
              <MenuItem value='comment_admin'>ادمین نظرات</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenInvite(false)}>لغو</Button>
          <Button onClick={handleInvite} variant='contained'>
            ارسال دعوت‌نامه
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
        loading={actionLoading}
      />
    </Box>
  );
};

export default AdminsPage;
