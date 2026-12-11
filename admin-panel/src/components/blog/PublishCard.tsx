import React from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  Stack,
  Box,
  Button,
  Typography,
  Divider,
  CircularProgress,
} from '@mui/material';
import { FloppyDisk, Eye, PaperPlaneRight } from '@phosphor-icons/react';
import type { FormikProps } from 'formik';

interface PublishCardProps {
  formik: FormikProps<any>;
  loading: boolean;
  uploading: boolean;
}

const PublishCard: React.FC<PublishCardProps> = ({
  formik,
  loading,
  uploading,
}) => {
  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardHeader
        title='انتشار'
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
      />
      <Divider />
      <CardContent>
        <Stack spacing={2}>
          <Box
            sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}
          >
            <Button
              variant='outlined'
              color='inherit'
              size='small'
              startIcon={<FloppyDisk />}
              onClick={() => {
                formik.setFieldValue('isPublished', false);
                formik.handleSubmit();
              }}
              fullWidth
            >
              پیش‌نویس
            </Button>
            <Button
              variant='outlined'
              color='inherit'
              size='small'
              startIcon={<Eye />}
              fullWidth
            >
              پیش‌نمایش
            </Button>
          </Box>

          <Typography variant='body2' color='text.secondary'>
            وضعیت:{' '}
            <Box
              component='span'
              sx={{
                fontWeight: 'bold',
                color: formik.values.isPublished
                  ? 'success.main'
                  : 'warning.main',
              }}
            >
              {formik.values.isPublished ? 'منتشر شده' : 'پیش‌نویس'}
            </Box>
          </Typography>

          <Button
            variant='contained'
            color='primary'
            startIcon={<PaperPlaneRight />}
            onClick={() => {
              formik.setFieldValue('isPublished', true);
              formik.handleSubmit();
            }}
            disabled={loading || uploading}
            fullWidth
            size='large'
          >
            {loading ? (
              <CircularProgress size={24} color='inherit' />
            ) : (
              'انتشار نهایی'
            )}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default PublishCard;
