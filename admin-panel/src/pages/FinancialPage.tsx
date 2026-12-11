import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
} from '@mui/material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import api from '../config/axios';
import RefreshButton from '../components/shared/RefreshButton';
import type { FinancialStats } from '../types';

import { notifyError } from '../utils/notify';

const FinancialPage = () => {
  const [stats, setStats] = useState<FinancialStats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const { data } = await api.get('/admin/financials/stats');
      setStats(data.data);
    } catch (err) {
      notifyError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) return <Box p={3}>در حال بارگذاری...</Box>;

  return (
    <Box p={3}>
      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <Typography variant='h4'>
          داشبورد مالی و درآمد
        </Typography>
        <RefreshButton onClick={fetchStats} loading={loading} />
      </Box>

      <Grid container spacing={3} mb={4}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ bgcolor: 'primary.light', colro: 'white' }}>
            <CardContent>
              <Typography variant='h6' gutterBottom>
                درآمد کل
              </Typography>
              <Typography variant='h3' fontWeight='bold'>
                {stats?.totalRevenue?.toLocaleString()}{' '}
                <span style={{ fontSize: '1rem' }}>تومان</span>
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        {/* Add more KPI cards here if needed */}
      </Grid>

      <Typography variant='h5' mb={2}>
        نمودار رشد درآمد (۶ ماه اخیر)
      </Typography>
      <Paper sx={{ p: 2, mb: 4, height: 400 }}>
        <ResponsiveContainer width='100%' height='100%'>
          <LineChart
            data={stats?.revenueChart || []} // Assuming array of { month: 'Farvardin', count: 500000 }
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray='3 3' />
            <XAxis dataKey='month' />
            <YAxis />
            <Tooltip />
            <Line
              type='monotone'
              dataKey='count'
              stroke='#8884d8'
              name='درآمد'
              strokeWidth={3}
            />
          </LineChart>
        </ResponsiveContainer>
      </Paper>

      <Typography variant='h5' mb={2}>
        آخرین تراکنش‌ها
      </Typography>
      <TableContainer component={Paper}>
        <Table size='small'>
          <TableHead>
            <TableRow>
              <TableCell>شناسه</TableCell>
              <TableCell>کاربر</TableCell>
              <TableCell>مبلغ (تومان)</TableCell>
              <TableCell>پلن</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>تاریخ</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {stats?.recentTransactions?.map((tx) => (
              <TableRow key={tx._id}>
                <TableCell>{tx.refId}</TableCell>
                <TableCell>{tx.user?.username || 'Deleted User'}</TableCell>
                <TableCell>{tx.amount.toLocaleString()}</TableCell>
                <TableCell>{tx.plan}</TableCell>
                <TableCell>
                  <Chip
                    label={tx.status}
                    color={tx.status === 'success' ? 'success' : 'error'}
                    size='small'
                  />
                </TableCell>
                <TableCell>
                  {new Date(tx.createdAt).toLocaleDateString('fa-IR')}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default FinancialPage;
