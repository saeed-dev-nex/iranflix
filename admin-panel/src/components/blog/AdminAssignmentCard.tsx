import React from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  Stack,
  Autocomplete,
  TextField,
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
} from '@mui/material';
import type { FormikProps } from 'formik';

interface AdminAssignmentCardProps {
  formik: FormikProps<any>;
  admins: any[];
}

const AdminAssignmentCard: React.FC<AdminAssignmentCardProps> = ({
  formik,
  admins,
}) => {
  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardHeader
        title='مدیریت دسترسی'
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
      />
      <Divider />
      <CardContent>
        <Stack spacing={3}>
          <Autocomplete
            options={admins}
            getOptionLabel={(option) => option.username || option.email}
            filterOptions={(options, state) => {
              return options.filter(
                (option) =>
                  (option.username &&
                    option.username
                      .toLowerCase()
                      .includes(state.inputValue.toLowerCase())) ||
                  (option.email &&
                    option.email
                      .toLowerCase()
                      .includes(state.inputValue.toLowerCase())) ||
                  (option.role &&
                    option.role
                      .toLowerCase()
                      .includes(state.inputValue.toLowerCase()))
              );
            }}
            value={
              admins.find((a) => a._id === formik.values.assigned_admin) || null
            }
            onChange={(_, newValue) => {
              formik.setFieldValue(
                'assigned_admin',
                newValue ? newValue._id : null
              );
            }}
            renderOption={(props, option) => {
              const { key, ...otherProps } = props;
              return (
                <li key={key} {...otherProps}>
                  <Box>
                    <Typography variant='body1'>
                      {option.username || option.email}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {option.role}
                    </Typography>
                  </Box>
                </li>
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label='تخصیص ادمین'
                placeholder='جستجو ادمین (نام یا نقش)...'
                size='small'
              />
            )}
          />

          <FormControl fullWidth size='small'>
            <InputLabel>سطح دسترسی</InputLabel>
            <Select
              name='admin_access_level'
              value={formik.values.admin_access_level}
              label='سطح دسترسی'
              onChange={formik.handleChange}
            >
              <MenuItem value='full-access'>
                دسترسی کامل (ویرایش و حذف)
              </MenuItem>
              <MenuItem value='edit-only'>فقط ویرایش</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default AdminAssignmentCard;
