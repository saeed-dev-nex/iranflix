import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  direction: 'rtl', // جهت کل سیستم
  typography: {
    fontFamily: 'Vazirmatn, sans-serif', // فونت کل پروژه
  },
  palette: {
    mode: 'dark',
    background: {
      default: '#0B0E14', // رنگ پس‌زمینه اصلی (خیلی تیره)
      paper: '#151921', // رنگ کارت‌ها و پنل‌ها
    },
    primary: {
      main: '#00F0FF', // رنگ اصلی (آبی نئونی)
      contrastText: '#000000',
    },
    secondary: {
      main: '#7000FF', // رنگ دوم (بنفش)
    },
    text: {
      primary: '#FFFFFF',
      secondary: '#B0B3B8',
    },
    // تعریف رنگ‌های وضعیت طبق تحلیل
    success: {
      main: '#00E676',
    },
    error: {
      main: '#FF1744',
    },
    warning: {
      main: '#FFC400',
    },
  },
  components: {
    // شخصی‌سازی کامپوننت‌های پیش‌فرض MUI
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarColor: '#6b6b6b #2b2b2b',
          '&::-webkit-scrollbar, & *::-webkit-scrollbar': {
            backgroundColor: '#2b2b2b',
            width: 8,
          },
          '&::-webkit-scrollbar-thumb, & *::-webkit-scrollbar-thumb': {
            borderRadius: 8,
            backgroundColor: '#6b6b6b',
            minHeight: 24,
            border: '2px solid #2b2b2b',
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8, // گوشه‌های گرد دکمه‌ها
          textTransform: 'none',
          fontSize: '1rem',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none', // حذف گرادینت پیش‌فرض MUI در حالت دارک
        },
      },
    },
  },
});

export default theme;
