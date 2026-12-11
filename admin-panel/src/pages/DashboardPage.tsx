import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Grid,
  CircularProgress,
  Alert,
  Fade,
  Container,
} from '@mui/material';
import axios from '../config/axios';
import StatCard from '../components/dashboard/StatCard';
import AnalyticsChart from '../components/dashboard/AnalyticsChart';
import DashboardTables from '../components/dashboard/DashboardTables';
import RefreshButton from '../components/shared/RefreshButton';

import { notifyError } from '../utils/notify';

// Define types corresponding to the API response
interface DashboardData {
  meta: {
    role: string;
    timestamp: string;
  };
  data: {
    kpi_cards: any[];
    charts: {
      main_chart: any;
    };
    recent_activity: any;
    tabs?: {
      movies: any[];
      series: any[];
      posts: any[];
    };
    inbox: any[];
  };
}

const DashboardPage = () => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/admin/dashboard');
      setData(res.data);
    } catch (err: any) {
      notifyError(err);
      setError(
        err.response?.data?.message || 'دریافت اطلاعات داشبورد با خطا مواجه شد.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <Box
        display='flex'
        justifyContent='center'
        alignItems='center'
        height='80vh'
      >
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box p={4}>
        <Alert severity='error'>{error}</Alert>
      </Box>
    );
  }

  if (!data?.data) {
    return (
      <Box p={4}>
        <Alert severity='warning'>هیچ داشبوردی برای نقش شما یافت نشد.</Alert>
      </Box>
    );
  }

  const { kpi_cards, charts, recent_activity, tabs } = data.data;

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'superadmin':
        return 'مدیر کل';
      case 'admin':
        return 'ادمین سیستم';
      case 'movie_admin':
        return 'ادمین فیلم‌ها';
      case 'series_admin':
        return 'ادمین سریال‌ها';
      case 'blog_admin':
        return 'ادمین بلاگ';
      case 'comment_admin':
        return 'ادمین نظرات';
      default:
        return 'ادمین';
    }
  };

  return (
    <Fade in={!loading}>
      <Container maxWidth='xl' sx={{ mt: 2, mb: 4 }}>
        {/* Header Section */}
        <Box
          mb={4}
          display='flex'
          justifyContent='space-between'
          alignItems='center'
        >
          <Box>
            <Typography variant='h4' fontWeight='bold' gutterBottom>
              داشبورد مدیریتی
            </Typography>
            <Typography variant='body1' color='text.secondary'>
              به پنل مدیریت خوش آمدید. نقش شما:{' '}
              <strong>
                {data?.meta?.role ? getRoleLabel(data.meta.role) : ''}
              </strong>
            </Typography>
          </Box>
          <RefreshButton onClick={fetchDashboardData} loading={loading} />
        </Box>

        <Grid container spacing={3}>
          {/* KPI Cards */}
          {kpi_cards?.map((stat: any) => (
            <Grid size={{ xs: 12, sm: 6, md: 3, lg: 2.8 }} key={stat.id}>
              <StatCard
                label={stat.label}
                value={stat.value}
                trend={stat.trend}
                trendDirection={stat.trend_direction}
                icon={stat.icon}
                alert={stat.alert}
              />
            </Grid>
          ))}

          {/* Main Chart */}
          {charts?.main_chart && (
            <Grid size={{ xs: 12, lg: 8 }}>
              <AnalyticsChart data={charts.main_chart} />
            </Grid>
          )}

          {/* Recent Activity / Tables */}
          {recent_activity && (
            <Grid size={{ xs: 12, lg: 4 }}>
              <DashboardTables data={recent_activity} />
            </Grid>
          )}

          {/* Separate Grid item for Tabs if they exist (Super Admin) - Full Width */}
          {tabs && (
            <Grid size={{ xs: 12 }}>
              <DashboardTables
                data={{
                  type: 'tabs',
                  title: 'آخرین محتوای افزوده شده',
                  items: [],
                }}
                tabs={tabs}
              />
            </Grid>
          )}
        </Grid>
      </Container>
    </Fade>
  );
};

export default DashboardPage;
