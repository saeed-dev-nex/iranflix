import React, { useState } from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  Stack,
  FormControlLabel,
  Switch,
  Divider,
  Button,
} from '@mui/material';
import type { FormikProps } from 'formik';

interface SettingsCardProps {
  formik: FormikProps<any>;
}

const SettingsCard: React.FC<SettingsCardProps> = ({ formik }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardHeader
        title='تنظیمات نمایش'
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
        action={
          <Button size='small' onClick={() => setExpanded(!expanded)}>
            {expanded ? 'پنهان' : 'نمایش'}
          </Button>
        }
      />
      <Divider />
      {expanded && (
        <CardContent>
          <Stack spacing={1}>
            <FormControlLabel
              control={
                <Switch
                  checked={formik.values.isFeatured}
                  onChange={formik.handleChange}
                  name='isFeatured'
                />
              }
              label='پست ویژه (Featured)'
            />
            <FormControlLabel
              control={
                <Switch
                  checked={formik.values.isBreaking}
                  onChange={formik.handleChange}
                  name='isBreaking'
                />
              }
              label='خبر فوری (Ticker)'
            />
            <FormControlLabel
              control={
                <Switch
                  checked={formik.values.isSpecial}
                  onChange={formik.handleChange}
                  name='isSpecial'
                />
              }
              label='نشان ویژه'
            />
          </Stack>
        </CardContent>
      )}
    </Card>
  );
};

export default SettingsCard;
