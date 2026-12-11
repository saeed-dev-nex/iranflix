import { useState } from 'react';
import { Box, IconButton, useMediaQuery, useTheme } from '@mui/material';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { ListPlusIcon } from '@phosphor-icons/react';
import TranslationProgressBar from '../components/shared/TranslationProgressBar';
import DataImportProgressBar from '../components/shared/DataImportProgressBar';
import { Toaster } from 'react-hot-toast';

const MainLayout = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const sidebarWidth = collapsed ? 80 : 280;

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        bgcolor: 'background.default',
      }}
    >
      {/* Mobile Toggle Button */}
      <IconButton
        color='inherit'
        aria-label='open drawer'
        edge='start'
        onClick={() => setMobileOpen(!mobileOpen)}
        sx={{
          ml: 2,
          display: { md: 'none', sm: mobileOpen ? 'none' : 'block' },
          position: 'fixed',
          top: 16,
          left: 16,
          zIndex: 1300,
          bgcolor: 'rgba(21, 25, 33, 0.8)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.1)',
          color: '#fff',
          '&:hover': {
            bgcolor: 'rgba(21, 25, 33, 0.95)',
          },
        }}
      >
        <ListPlusIcon size={24} />
      </IconButton>

      <Sidebar
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        isMobile={isMobile}
      />

      <Box
        component='main'
        sx={{
          flexGrow: 1,
          ml: { md: `${sidebarWidth}px`, xs: 0 },
          p: 3,
          width: { md: `calc(100% - ${sidebarWidth}px)`, xs: '100%' },
          minHeight: '100vh',
          overflow: 'auto',
          transition: theme.transitions.create(['margin', 'width'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
        }}
      >
        <Outlet />
      </Box>
      <TranslationProgressBar />
      <DataImportProgressBar />
      <Toaster position='top-center' reverseOrder={false} />
    </Box>
  );
};

export default MainLayout;
