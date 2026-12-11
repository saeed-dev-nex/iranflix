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

import { toast, notifyError } from '../utils/notify';

interface SiteSettings {
  siteTitle: string;
  siteDescription: string;
  fontFamily: string;
  primaryColor: string;
  maintenanceMode: boolean;
}

const EMPTY_SETTINGS: SiteSettings = {
  siteTitle: '',
  siteDescription: '',
  fontFamily: '',
  primaryColor: '',
  maintenanceMode: false,
};

/** Keep only the known, editable fields — never echo the whole document back. */
const pickKnown = (data: Partial<SiteSettings>): SiteSettings => ({
  siteTitle: data.siteTitle ?? '',
  siteDescription: data.siteDescription ?? '',
  fontFamily: data.fontFamily ?? '',
  primaryColor: data.primaryColor ?? '',
  maintenanceMode: data.maintenanceMode ?? false,
});

const SettingsPage = () => {
  const [settings, setSettings] = useState<SiteSettings>(EMPTY_SETTINGS);
  const [original, setOriginal] = useState<SiteSettings>(EMPTY_SETTINGS);
  const [errors, setErrors] = useState<Partial<Record<keyof SiteSettings, string>>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/settings');
      const known = pickKnown(res.data.data);
      setSettings(known);
      setOriginal(known);
    } catch (error) {
      notifyError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, checked, type } = e.target;
    setSettings((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof SiteSettings, string>> = {};
    if (!settings.siteTitle.trim()) next.siteTitle = 'عنوان سایت الزامی است';
    if (settings.siteTitle.length > 120)
      next.siteTitle = 'عنوان سایت حداکثر ۱۲۰ نویسه است';
    if (settings.siteDescription.length > 500)
      next.siteDescription = 'توضیحات حداکثر ۵۰۰ نویسه است';
    if (
      settings.primaryColor &&
      !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(settings.primaryColor)
    )
      next.primaryColor = 'رنگ باید به قالب Hex باشد، مثل #00F0FF';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    // Send only fields that actually changed.
    const changed: Partial<SiteSettings> = {};
    (Object.keys(settings) as (keyof SiteSettings)[]).forEach((key) => {
      if (settings[key] !== original[key]) {
        (changed as Record<string, unknown>)[key] = settings[key];
      }
    });
    if (Object.keys(changed).length === 0) {
      toast('تغییری برای ذخیره وجود ندارد');
      return;
    }
    try {
      setSaving(true);
      await axios.put('/settings', changed);
      setOriginal(settings);
      toast.success('تنظیمات با موفقیت ذخیره شد');
    } catch (error) {
      notifyError(error, 'خطا در ذخیره تنظیمات');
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
              value={settings.siteTitle}
              error={!!errors.siteTitle}
              helperText={errors.siteTitle}
              onChange={handleChange}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              label='توضیحات سایت'
              name='siteDescription'
              value={settings.siteDescription}
              error={!!errors.siteDescription}
              helperText={errors.siteDescription}
              onChange={handleChange}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              label='فونت پیش‌فرض'
              name='fontFamily'
              value={settings.fontFamily}
              error={!!errors.fontFamily}
              helperText={errors.fontFamily}
              onChange={handleChange}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              label='رنگ اصلی (Hex)'
              name='primaryColor'
              value={settings.primaryColor}
              error={!!errors.primaryColor}
              helperText={errors.primaryColor}
              onChange={handleChange}
              dir='ltr'
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.maintenanceMode}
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
