import React from 'react';
import { Card, CardHeader, CardContent, Divider } from '@mui/material';
import type { FormikProps } from 'formik';
import ImageUpload from '../shared/ImageUpload';

interface CoverImageCardProps {
  formik: FormikProps<any>;
}

const CoverImageCard: React.FC<CoverImageCardProps> = ({ formik }) => {
  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardHeader
        title='تصویر شاخص'
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
      />
      <Divider />
      <CardContent>
        <ImageUpload
          label='تصویر شاخص'
          value={formik.values.image || ''}
          onChange={(url) => formik.setFieldValue('image', url)}
        />
      </CardContent>
    </Card>
  );
};

export default CoverImageCard;
