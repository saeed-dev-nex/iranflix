import React from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  Stack,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
} from '@mui/material';
import type { FormikProps } from 'formik';

interface TaxonomyCardProps {
  formik: FormikProps<any>;
}

const TaxonomyCard: React.FC<TaxonomyCardProps> = ({ formik }) => {
  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardHeader
        title='دسته‌بندی و نوع'
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
      />
      <Divider />
      <CardContent>
        <Stack spacing={3}>
          <FormControl fullWidth size='small'>
            <InputLabel>نوع پست</InputLabel>
            <Select
              name='type'
              value={formik.values.type}
              label='نوع پست'
              onChange={formik.handleChange}
            >
              <MenuItem value='standard'>استاندارد</MenuItem>
              <MenuItem value='video'>ویدیو</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth size='small'>
            <InputLabel>دسته‌بندی</InputLabel>
            <Select
              name='category'
              value={formik.values.category}
              label='دسته‌بندی'
              onChange={formik.handleChange}
            >
              <MenuItem value='اخبار سینما'>اخبار سینما</MenuItem>
              <MenuItem value='نقد فیلم'>نقد فیلم</MenuItem>
              <MenuItem value='معرفی سریال'>معرفی سریال</MenuItem>
              <MenuItem value='تحلیل'>تحلیل</MenuItem>
              <MenuItem value='مصاحبه'>مصاحبه</MenuItem>
              <MenuItem value='باکس آفیس'>باکس آفیس</MenuItem>
              <MenuItem value='مقاله'>مقاله</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default TaxonomyCard;
