import React from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  Grid,
  TextField,
  Divider,
} from '@mui/material';
import type { FormikProps } from 'formik';

interface VideoSettingsCardProps {
  formik: FormikProps<any>;
}

const VideoSettingsCard: React.FC<VideoSettingsCardProps> = ({ formik }) => {
  if (formik.values.type !== 'video') return null;

  return (
    <Card
      elevation={0}
      sx={{ border: '1px solid', borderColor: 'divider', mt: 3 }}
    >
      <CardHeader
        title='تنظیمات ویدیو'
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
      />
      <Divider />
      <CardContent>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 8 }}>
            <TextField
              fullWidth
              label='لینک ویدیو'
              name='videoUrl'
              value={formik.values.videoUrl}
              onChange={formik.handleChange}
              size='small'
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              label='مدت زمان (مثلا 10:25)'
              name='duration'
              value={formik.values.duration}
              onChange={formik.handleChange}
              size='small'
            />
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
};

export default VideoSettingsCard;
