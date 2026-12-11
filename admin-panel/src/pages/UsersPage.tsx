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
  Chip,
  CircularProgress,
  TableRow,
  Avatar,
} from '@mui/material';
import axios from '../config/axios';
import UserLibraryModal from '../components/users/UserLibraryModal';
import { IconButton, Tooltip } from '@mui/material';
import VideoLibrary from '@mui/icons-material/VideoLibrary';
import RefreshButton from '../components/shared/RefreshButton';

interface User {
  _id: string;
  username: string;
  email: string;
  role: string;
  avatar?: string;
  subscription?: {
    plan: string;
  };
}

const UsersPage = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/users');
      setUsers(res.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  if (loading)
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
          مدیریت کاربران
        </Typography>
        <RefreshButton onClick={fetchUsers} loading={loading} />
      </Box>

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
              <TableCell>وضعیت اشتراک</TableCell>
              <TableCell align='center'>عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user._id}>
                <TableCell
                  sx={{ display: 'flex', alignItems: 'center', gap: 2 }}
                >
                  <Avatar src={user.avatar} />
                  {user.username}
                </TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{user.role}</TableCell>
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
                      user.subscription?.plan === 'Free' ? 'outlined' : 'filled'
                    }
                  />
                </TableCell>
                <TableCell align='center'>
                  <Tooltip title='کتابخانه شخصی'>
                    <IconButton
                      color='primary'
                      onClick={() =>
                        setSelectedUser({ id: user._id, name: user.username })
                      }
                    >
                      <VideoLibrary />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <UserLibraryModal
        open={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        userId={selectedUser?.id || null}
        username={selectedUser?.name || ''}
      />
    </Box>
  );
};

export default UsersPage;
