import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Grid,
  Switch,
  FormControlLabel,
  CircularProgress,
} from '@mui/material';
import axios from '../config/axios';
import RefreshButton from '../components/shared/RefreshButton';

const SettingsPage = () => {
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/settings');
      setSettings(res.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, checked, type } = e.target;
    setSettings((prev: any) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await axios.put('/settings', settings);
      alert('تنظیمات با موفقیت ذخیره شد');
    } catch (error) {
      console.error(error);
      alert('خطا در ذخیره تنظیمات');
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return <CircularProgress sx={{ mt: 4, mx: 'auto', display: 'block' }} />;

  return (
    <Box>
      <Box display='flex' alignItems='center' gap={2} mb={4}>
        <Typography variant='h4' fontWeight='bold'>
          تنظیمات سایت
        </Typography>
        <RefreshButton onClick={fetchSettings} loading={loading} />
      </Box>

      <Paper
        sx={{
          p: 4,
          borderRadius: 4,
          bgcolor: 'background.paper',
          maxWidth: 800,
        }}
      >
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              label='عنوان سایت'
              name='siteTitle'
              value={settings.siteTitle || ''}
              onChange={handleChange}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              label='توضیحات سایت'
              name='siteDescription'
              value={settings.siteDescription || ''}
              onChange={handleChange}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              label='فونت پیش‌فرض'
              name='fontFamily'
              value={settings.fontFamily || ''}
              onChange={handleChange}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              label='رنگ اصلی (Hex)'
              name='primaryColor'
              value={settings.primaryColor || ''}
              onChange={handleChange}
              dir='ltr'
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.maintenanceMode || false}
                  onChange={handleChange}
                  name='maintenanceMode'
                />
              }
              label='حالت تعمیر و نگهداری'
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Button
              variant='contained'
              size='large'
              onClick={handleSave}
              disabled={saving}
              sx={{
                background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
                color: '#fff',
                minWidth: 150,
              }}
            >
              {saving ? (
                <CircularProgress size={24} color='inherit' />
              ) : (
                'ذخیره تغییرات'
              )}
            </Button>
          </Grid>
        </Grid>
      </Paper>
    </Box>
  );
};

export default SettingsPage;
