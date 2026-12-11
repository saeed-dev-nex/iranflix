import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Avatar,
  Divider,
  Drawer,
  IconButton,
  Tooltip,
  Badge,
} from '@mui/material';
import {
  UserGearIcon,
  GearIcon,
  ChatCircleDotsIcon,
  UsersIcon,
  ListChecksIcon,
  ChatsIcon,
  ArticleIcon,
  TagIcon,
  MaskHappyIcon,
  TelevisionIcon,
  FilmStripIcon,
  HouseIcon,
  LayoutIcon,
  SignOutIcon,
  CaretRightIcon,
  CaretLeftIcon,
  MegaphoneIcon,
} from '@phosphor-icons/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../store/slices/authSlice';
import { hasPermission } from '../utils/auth';
import type { RootState } from '../store';
import { useSocket } from '../context/SocketContext';
import logo from '../assets/LOGO.png';
import logoIcon from '../assets/LOGO_ICON.png';

interface SidebarProps {
  mobileOpen?: boolean;
  setMobileOpen?: (open: boolean) => void;
  collapsed?: boolean;
  setCollapsed?: (collapsed: boolean) => void;
  isMobile?: boolean;
}

const Sidebar = ({
  mobileOpen = false,
  setMobileOpen = () => {},
  collapsed = false,
  setCollapsed = () => {},
  isMobile = false,
}: SidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state: RootState) => state.auth);
  const { unreadCount } = useSocket();

  const allMenuItems = [
    {
      text: 'داشبورد',
      icon: <HouseIcon size={24} />,
      path: '/',
      permission: 'always',
    },
    {
      text: 'فیلم‌ها',
      icon: <FilmStripIcon size={24} />,
      path: '/films',
      permission: 'manage_movies',
    },
    {
      text: 'سریال‌ها',
      icon: <TelevisionIcon size={24} />,
      path: '/series',
      permission: 'manage_series',
    },
    {
      text: 'بازیگران و عوامل',
      icon: <MaskHappyIcon size={24} />,
      path: '/actors',
      permission: 'manage_actors',
    },
    {
      text: 'ژانرها',
      icon: <TagIcon size={24} />,
      path: '/genres',
      permission: 'manage_genres',
    },
    {
      text: 'کالکشن‌ها',
      icon: <ListChecksIcon size={24} />,
      path: '/collections',
      permission: 'manage_movies',
    },
    {
      text: 'وبلاگ',
      icon: <ArticleIcon size={24} />,
      path: '/blog',
      permission: 'manage_blog',
    },
    {
      text: 'تبلیغات',
      icon: <MegaphoneIcon size={24} />,
      path: '/ads',
      permission: 'manage_blog',
    },
    {
      text: 'نظرات',
      icon: <ChatsIcon size={24} />,
      path: '/comments',
      permission: 'manage_comments',
    },
    {
      text: 'درخواست‌ها',
      icon: <ListChecksIcon size={24} />,
      path: '/requests',
      permission: 'manage_movies',
    },
    {
      text: 'مدیریت کاربران',
      icon: <UsersIcon size={24} />,
      path: '/users',
      permission: 'manage_users',
    },
    {
      text: 'چت ادمین‌ها',
      icon: <ChatCircleDotsIcon size={24} />,
      path: '/chat',
      permission: 'always',
    },
    {
      text: 'مدیریت ادمین‌ها',
      icon: <UserGearIcon size={24} />,
      path: '/admins',
      permission: 'superadmin_only',
    },
    {
      text: 'صفحه‌ساز',
      icon: <LayoutIcon size={24} />,
      path: '/homepage-builder',
      permission: 'always',
    },
    {
      text: 'تنظیمات',
      icon: <GearIcon size={24} />,
      path: '/settings',
      permission: 'admin_only',
    },
    {
      text: 'اشتراک‌ها',
      icon: <ListChecksIcon size={24} />,
      path: '/plans',
      permission: 'superadmin_only',
    },
    {
      text: 'کد‌های تخفیف',
      icon: <TagIcon size={24} />,
      path: '/coupons',
      permission: 'superadmin_only',
    },
    {
      text: 'امور مالی',
      icon: <LayoutIcon size={24} />, // Reusing distinct icon or import new one if available like ChartLineUp
      path: '/financial',
      permission: 'superadmin_only',
    },
  ];

  // Same permission model as the route guards (utils/auth), so the menu
  // and direct-URL access can never disagree.
  const menuItems = allMenuItems.filter((item) =>
    hasPermission(user, item.permission)
  );

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const sidebarContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: isMobile ? 'background.paper' : 'transparent',
      }}
    >
      {/* Logo / Header */}
      <Box
        sx={{
          p: collapsed ? 2 : 3,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'flex-start',
          gap: 2,
          transition: 'all 0.3s ease',
        }}
      >
        <Box
          sx={{
            width: 40,
            height: 40,
            display: collapsed ? 'block' : 'none',
          }}
        >
          <img src={logoIcon} alt='IRFLIX' style={{ width: 40, height: 40 }} />
        </Box>
        {!collapsed && (
          <Typography variant='h5' fontWeight='bold' sx={{ color: '#fff' }}>
            <img src={logo} alt='IRFLIX' />
          </Typography>
        )}
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />

      {/* User Info */}
      {!collapsed ? (
        <Box
          onClick={() => navigate('/profile')}
          sx={{
            p: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            mb: 1,
            cursor: 'pointer',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
            borderRadius: 2,
            mx: 1,
          }}
        >
          <Avatar src={user?.avatar} alt={user?.username} />
          <Box>
            <Typography variant='subtitle2' color='text.primary'>
              {user?.firstName || user?.lastName
                ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
                : user?.username || 'کاربر'}
            </Typography>
            <Typography variant='caption' color='text.secondary'>
              {user?.role === 'superadmin' ? 'مدیر کل' : 'ادمین'}
            </Typography>
          </Box>
        </Box>
      ) : (
        <Box
          onClick={() => navigate('/profile')}
          sx={{
            p: 2,
            display: 'flex',
            justifyContent: 'center',
            mb: 1,
            cursor: 'pointer',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
            borderRadius: 2,
            mx: 1,
          }}
        >
          <Avatar
            src={user?.avatar}
            alt={user?.username}
            sx={{ width: 32, height: 32 }}
          />
        </Box>
      )}

      {/* Menu */}
      <List
        sx={{
          flex: 1,
          px: collapsed ? 1 : 2,
          overflowY: 'auto',
          scrollbarWidth: 'none', // Firefox
          '&::-webkit-scrollbar': {
            display: 'none', // Chrome, Safari, Opera
          },
        }}
      >
        {menuItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <ListItem key={item.path} disablePadding sx={{ mb: 1 }}>
              <Tooltip title={collapsed ? item.text : ''} placement='left'>
                <ListItemButton
                  onClick={() => {
                    navigate(item.path);
                    if (isMobile) setMobileOpen(false);
                  }}
                  sx={{
                    borderRadius: 2,
                    justifyContent: collapsed ? 'center' : 'initial',
                    bgcolor: isActive
                      ? 'rgba(0, 240, 255, 0.1)'
                      : 'transparent',
                    color: isActive ? 'primary.main' : 'text.secondary',
                    px: collapsed ? 1 : 2,
                    '&:hover': {
                      bgcolor: 'rgba(0, 240, 255, 0.05)',
                      color: 'primary.main',
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      color: isActive ? 'primary.main' : 'text.secondary',
                      minWidth: 0,
                      ml: collapsed ? 0 : 2,
                      justifyContent: 'center',
                    }}
                  >
                    {item.path === '/chat' ? (
                      <Badge badgeContent={unreadCount} color='error'>
                        {item.icon}
                      </Badge>
                    ) : (
                      item.icon
                    )}
                  </ListItemIcon>
                  {!collapsed && (
                    <ListItemText
                      primary={item.text}
                      primaryTypographyProps={{
                        fontWeight: isActive ? 600 : 400,
                        noWrap: true,
                      }}
                    />
                  )}
                </ListItemButton>
              </Tooltip>
            </ListItem>
          );
        })}
      </List>

      {/* Collapse Toggle (Desktop) */}
      {!isMobile && (
        <Box
          sx={{
            p: 1,
            display: 'flex',
            justifyContent: collapsed ? 'center' : 'flex-end',
          }}
        >
          <IconButton aria-label='بعدی'
            onClick={() => setCollapsed(!collapsed)}
            sx={{ color: 'text.secondary' }}
          >
            {collapsed ? (
              <CaretRightIcon size={20} />
            ) : (
              <CaretLeftIcon size={20} />
            )}
          </IconButton>
        </Box>
      )}

      {/* Logout */}
      <Box sx={{ p: 2 }}>
        <Tooltip title={collapsed ? 'خروج' : ''} placement='right'>
          <ListItemButton
            onClick={handleLogout}
            sx={{
              borderRadius: 2,
              color: 'error.main',
              justifyContent: collapsed ? 'center' : 'initial',
              px: collapsed ? 1 : 2,
              '&:hover': {
                bgcolor: 'rgba(255, 23, 68, 0.1)',
              },
            }}
          >
            <ListItemIcon
              sx={{
                color: 'error.main',
                minWidth: 0,
                mr: collapsed ? 0 : 2,
                justifyContent: 'center',
              }}
            >
              <SignOutIcon size={24} />
            </ListItemIcon>
            {!collapsed && <ListItemText primary='خروج' />}
          </ListItemButton>
        </Tooltip>
      </Box>
    </Box>
  );

  if (isMobile) {
    return (
      <Drawer
        variant='temporary'
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width: 280,
            bgcolor: 'background.paper',
            backgroundImage: 'none',
          },
        }}
      >
        {sidebarContent}
      </Drawer>
    );
  }

  return (
    <Box
      sx={{
        width: collapsed ? 80 : 280,
        height: '100vh',
        background: 'rgba(21, 25, 33, 0.95)',
        backdropFilter: 'blur(20px)',
        borderLeft: '1px solid rgba(255, 255, 255, 0.05)',
        display: { xs: 'none', md: 'flex' },
        flexDirection: 'column',
        position: 'fixed',
        left: 0,
        top: 0,
        zIndex: 1200,
        transition: 'width 0.3s ease',
      }}
    >
      {sidebarContent}
    </Box>
  );
};

export default Sidebar;
