import React, { useState } from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  Stack,
  FormControl,
  FormLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  Autocomplete,
  TextField,
  Typography,
  Divider,
  CircularProgress,
} from '@mui/material';
import type { FormikProps } from 'formik';
import axios from '../../config/axios';

import { notifyError } from '../../utils/notify';

interface LinkedContentCardProps {
  formik: FormikProps<any>;
}

const LinkedContentCard: React.FC<LinkedContentCardProps> = ({ formik }) => {
  const [searchOptions, setSearchOptions] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const handleSearch = async (_event: any, newInputValue: string) => {
    if (!newInputValue) return;
    setSearchLoading(true);
    try {
      const endpoint =
        formik.values.linkedContent.kind === 'Movie' ? '/movies' : '/series';
      const res = await axios.get(
        `${endpoint}?page=1&limit=20&search=${newInputValue}`
      );
      setSearchOptions(res.data.data);
    } catch (err) {
      notifyError(err);
    } finally {
      setSearchLoading(false);
    }
  };

  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardHeader
        title='مرتبط با'
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
      />
      <Divider />
      <CardContent>
        <Stack spacing={2}>
          <FormControl component='fieldset'>
            <FormLabel component='legend'>نوع محتوا</FormLabel>
            <RadioGroup
              row
              name='linkedContent.kind'
              value={formik.values.linkedContent?.kind || 'Movie'}
              onChange={(e) => {
                formik.setFieldValue('linkedContent.kind', e.target.value);
                formik.setFieldValue('linkedContent.item', null);
                setSearchOptions([]);
              }}
            >
              <FormControlLabel
                value='Movie'
                control={<Radio />}
                label='فیلم'
              />
              <FormControlLabel
                value='TVSeries'
                control={<Radio />}
                label='سریال'
              />
            </RadioGroup>
          </FormControl>

          <Autocomplete
            options={searchOptions}
            loading={searchLoading}
            getOptionLabel={(option) => option.title || option.name || ''}
            filterOptions={(x) => x}
            onInputChange={handleSearch}
            onChange={(_event, newValue) => {
              formik.setFieldValue('linkedContent.item', newValue?._id || null);
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label='جستجو...'
                size='small'
                InputProps={{
                  ...params.InputProps,
                  endAdornment: (
                    <React.Fragment>
                      {searchLoading ? (
                        <CircularProgress color='inherit' size={20} />
                      ) : null}
                      {params.InputProps.endAdornment}
                    </React.Fragment>
                  ),
                }}
              />
            )}
          />
          {formik.values.linkedContent?.item && (
            <Typography variant='caption' color='success.main'>
              محتوا انتخاب شد
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};

export default LinkedContentCard;
