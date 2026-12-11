// src/components/Header.tsx
import {
  AppBar,
  Toolbar,
  IconButton,
  Box,
  Typography,
  Avatar,
  Stack,
} from '@mui/material';
import { List as ListIcon } from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '../../store/hooks'; // استفاده از هوک‌های خودمان
import { toggleMobileSidebar } from '../../store/slices/uiSlice';

const SIDEBAR_WIDTH = 280;
const COLLAPSED_WIDTH = 80;

const Header = () => {
  const dispatch = useAppDispatch();
  // خواندن وضعیت از ریداکس
  const { collapsed } = useAppSelector((state) => state.ui);

  // محاسبه عرض فعلی
  const currentSidebarWidth = collapsed ? COLLAPSED_WIDTH : SIDEBAR_WIDTH;

  return (
    <AppBar
      position='fixed'
      sx={{
        width: { md: `calc(100% - ${currentSidebarWidth}px)` },
        ml: { md: `${currentSidebarWidth}px` },
        boxShadow: 'none',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        bgcolor: 'background.default',
        backgroundImage: 'none',
        transition: (theme) =>
          theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
      }}
    >
      <Toolbar>
        <IconButton aria-label='منو'
          color='inherit'
          edge='start'
          onClick={() => dispatch(toggleMobileSidebar())} // دیسپچ کردن اکشن
          sx={{ mr: 2, display: { md: 'none' } }}
        >
          <ListIcon />
        </IconButton>

        <Box sx={{ flexGrow: 1 }} />

        <Stack direction='row' spacing={2} alignItems='center'>
          <Box
            sx={{ textAlign: 'right', display: { xs: 'none', sm: 'block' } }}
          >
            <Typography variant='subtitle2'>امیررضا</Typography>
            <Typography variant='caption' color='text.secondary'>
              مدیر کل
            </Typography>
          </Box>
          <Avatar
            src='https://i.pravatar.cc/150?u=a042581f4e29026704d'
            sx={{ border: '2px solid #00F0FF' }}
          />
        </Stack>
      </Toolbar>
    </AppBar>
  );
};

export default Header;
