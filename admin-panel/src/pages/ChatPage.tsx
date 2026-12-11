import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Typography,
  Paper,
  TextField,
  IconButton,
  Avatar,
  Stack,
  List,
  ListItem,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Divider,
  Badge,
} from '@mui/material';
import { PaperPlaneRight } from '@phosphor-icons/react';
import { useAppSelector } from '../store/hooks';
import axios from '../config/axios';

import { useSocket } from '../context/SocketContext';
import RefreshButton from '../components/shared/RefreshButton';

import { notifyError } from '../utils/notify';

interface Message {
  _id: string;
  sender: { _id: string; username: string; avatar: string };
  message: string;
  createdAt: string;
}

interface User {
  _id: string;
  username: string;
  avatar: string;
  role: string;
  firstName?: string;
  lastName?: string;
}

const ChatPage = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [admins, setAdmins] = useState<User[]>([]);
  const [contactSearch, setContactSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const messagesEndRef = useRef<null | HTMLDivElement>(null);
  const { user } = useAppSelector((state) => state.auth);
  const {
    onlineUsers,
    resetUnreadCount,
    unreadCounts,
    resetUnreadCountForUser,
  } = useSocket();

  const isSuperAdmin = user?.role === 'superadmin';

  useEffect(() => {
    if (!isSuperAdmin) {
      resetUnreadCount();
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (selectedUser) {
      resetUnreadCountForUser(selectedUser._id);
    }
  }, [selectedUser, unreadCounts]);

  // Contacts: admins + regular users (backend lets superadmin message anyone).
  const fetchAdmins = async () => {
    try {
      const [adminRes, userRes] = await Promise.all([
        axios.get('/users/admins', { params: { page: 1, limit: 100 } }),
        axios.get('/users', { params: { page: 1, limit: 100 } }),
      ]);
      const merged = new Map<string, User>();
      [...adminRes.data.data, ...userRes.data.data].forEach((u: User) => {
        if (u._id !== user?._id) merged.set(u._id, u);
      });
      setAdmins([...merged.values()]);
    } catch (error) {
      notifyError(error);
    }
  };

  const visibleContacts = contactSearch.trim()
    ? admins.filter((u) =>
        `${u.username} ${u.firstName ?? ''} ${u.lastName ?? ''} ${u.role}`
          .toLowerCase()
          .includes(contactSearch.trim().toLowerCase())
      )
    : admins;

  const fetchMessages = async () => {
    try {
      if (isSuperAdmin && !selectedUser) return;

      const url = isSuperAdmin ? `/chat?userId=${selectedUser?._id}` : '/chat';
      const res = await axios.get(url);
      setMessages(res.data.data);
    } catch (error) {
      notifyError(error);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) {
      fetchAdmins();
    } else {
      fetchMessages();
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (selectedUser || !isSuperAdmin) {
      fetchMessages();
      const interval = setInterval(fetchMessages, 5000);
      return () => clearInterval(interval);
    }
  }, [selectedUser, isSuperAdmin]);

  const handleRefresh = () => {
    if (isSuperAdmin) fetchAdmins();
    if (selectedUser || !isSuperAdmin) fetchMessages();
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    try {
      const data: { message: string; receiver?: string } = { message: newMessage };
      if (isSuperAdmin && selectedUser) {
        data.receiver = selectedUser._id;
      }

      await axios.post('/chat', data);
      setNewMessage('');
      fetchMessages();
    } catch (error) {
      notifyError(error);
    }
  };

  return (
    <Box sx={{ height: 'calc(100vh - 100px)', display: 'flex', gap: 3 }}>
      {isSuperAdmin && (
        <Paper
          sx={{
            width: 300,
            bgcolor: 'background.paper',
            borderRadius: 4,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box sx={{ p: 2, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <Typography variant='h6' fontWeight='bold'>
              مخاطب‌ها (ادمین‌ها و کاربران)
            </Typography>
            <TextField
              size='small'
              fullWidth
              label='جستجوی مخاطب'
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              inputProps={{ 'aria-label': 'جستجوی مخاطب' }}
              sx={{ mt: 1 }}
            />
          </Box>
          <List sx={{ flexGrow: 1, overflowY: 'auto' }}>
            {visibleContacts.map((admin) => {
              const isOnline = onlineUsers.includes(admin._id);
              const unread = unreadCounts[admin._id] || 0;

              return (
                <React.Fragment key={admin._id}>
                  <ListItem disablePadding>
                    <ListItemButton
                      selected={selectedUser?._id === admin._id}
                      onClick={() => {
                        setSelectedUser(admin);
                        resetUnreadCountForUser(admin._id);
                      }}
                    >
                    <ListItemAvatar>
                      <Box sx={{ position: 'relative' }}>
                        <Avatar src={admin.avatar} />
                        <Box
                          sx={{
                            position: 'absolute',
                            bottom: 0,
                            right: 0,
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            bgcolor: isOnline ? 'success.main' : 'grey.500',
                            border: '2px solid',
                            borderColor: 'background.paper',
                            zIndex: 1,
                          }}
                        />
                      </Box>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Box
                          display='flex'
                          alignItems='center'
                          justifyContent='space-between'
                        >
                          <Typography variant='body1'>
                            {admin.firstName || admin.lastName
                              ? `${admin.firstName || ''} ${
                                  admin.lastName || ''
                                }`.trim()
                              : admin.username}
                          </Typography>
                          {unread > 0 && (
                            <Badge badgeContent={unread} color='error' />
                          )}
                        </Box>
                      }
                      secondary={admin.role}
                    />
                    </ListItemButton>
                  </ListItem>
                  <Divider component='li' />
                </React.Fragment>
              );
            })}
          </List>
        </Paper>
      )}

      <Paper
        sx={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.paper',
          borderRadius: 4,
          overflow: 'hidden',
          border: '1px solid rgba(255,255,255,0.05)',
        }}
      >
        {/* Header */}
        <Box
          sx={{
            p: 2,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Typography variant='h6' fontWeight='bold'>
            {isSuperAdmin
              ? selectedUser
                ? `چت با ${
                    selectedUser.firstName || selectedUser.lastName
                      ? `${selectedUser.firstName || ''} ${
                          selectedUser.lastName || ''
                        }`.trim()
                      : selectedUser.username
                  }`
                : 'یک مخاطب را انتخاب کنید'
              : 'چت با سوپر ادمین'}
          </Typography>
          <RefreshButton onClick={handleRefresh} />
        </Box>

        {/* Messages Area */}
        <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 3 }}>
          {(!isSuperAdmin || selectedUser) && (
            <Stack spacing={2}>
              {messages.map((msg) => {
                const isMe = msg.sender._id === user?._id;
                return (
                  <Box
                    key={msg._id}
                    sx={{
                      display: 'flex',
                      justifyContent: isMe ? 'flex-end' : 'flex-start',
                      gap: 1,
                    }}
                  >
                    {!isMe && (
                      <Avatar
                        src={msg.sender.avatar}
                        sx={{ width: 32, height: 32 }}
                      />
                    )}
                    <Box
                      sx={{
                        bgcolor: isMe
                          ? 'primary.main'
                          : 'rgba(255,255,255,0.1)',
                        color: isMe ? '#000' : '#fff',
                        p: 1.5,
                        borderRadius: 2,
                        maxWidth: '70%',
                        borderTopRightRadius: isMe ? 0 : 2,
                        borderTopLeftRadius: !isMe ? 0 : 2,
                      }}
                    >
                      {!isMe && (
                        <Typography
                          variant='caption'
                          color='text.secondary'
                          display='block'
                          sx={{ mb: 0.5 }}
                        >
                          {msg.sender.username}
                        </Typography>
                      )}
                      <Typography variant='body1'>{msg.message}</Typography>
                      <Typography
                        variant='caption'
                        sx={{
                          opacity: 0.7,
                          display: 'block',
                          textAlign: 'right',
                          mt: 0.5,
                        }}
                      >
                        {new Date(msg.createdAt).toLocaleTimeString('fa-IR')}
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
              <div ref={messagesEndRef} />
            </Stack>
          )}
        </Box>

        {/* Input Area */}
        <Box
          component='form'
          onSubmit={handleSend}
          sx={{
            p: 2,
            bgcolor: 'rgba(0,0,0,0.2)',
            display: 'flex',
            gap: 1,
            borderTop: '1px solid rgba(255,255,255,0.05)',
          }}
        >
          <TextField
            fullWidth
            placeholder='پیام خود را بنویسید...'
            variant='outlined'
            size='small'
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            disabled={isSuperAdmin && !selectedUser}
            sx={{
              bgcolor: 'background.default',
              borderRadius: 2,
              '& fieldset': { border: 'none' },
            }}
          />
          <IconButton aria-label='ارسال'
            type='submit'
            disabled={isSuperAdmin && !selectedUser}
            sx={{
              bgcolor: 'primary.main',
              color: '#000',
              '&:hover': { bgcolor: 'primary.dark' },
              '&.Mui-disabled': { bgcolor: 'action.disabledBackground' },
            }}
          >
            <PaperPlaneRight weight='fill' />
          </IconButton>
        </Box>
      </Paper>
    </Box>
  );
};

export default ChatPage;
