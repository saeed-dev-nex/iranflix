import React from 'react';
import {
  Box,
  TextField,
  IconButton,
  MenuItem,
  Grid,
  Button,
  Typography,
  FormControlLabel,
  Switch,
} from '@mui/material';
import { Trash, Plus } from '@phosphor-icons/react';

export type StreamLink = {
  quality: '480p' | '720p' | '1080p' | '2k' | '4k';
  url: string;
  is_dubbed?: boolean;
  is_default: boolean;
};

interface StreamLinksInputProps {
  value: StreamLink[];
  onChange: (value: StreamLink[]) => void;
}

const StreamLinksInput: React.FC<StreamLinksInputProps> = ({
  value = [],
  onChange,
}) => {
  const handleAdd = () => {
    onChange([
      ...value,
      { quality: '1080p', url: '', is_dubbed: false, is_default: false },
    ]);
  };

  const handleRemove = (index: number) => {
    const newValue = [...value];
    newValue.splice(index, 1);
    onChange(newValue);
  };

  const handleChange = (
    index: number,
    field: keyof StreamLink,
    val: string | boolean
  ) => {
    const newValue = [...value];
    newValue[index] = { ...newValue[index], [field]: val };
    onChange(newValue);
  };

  return (
    <Box
      sx={{
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: 1,
        p: 2,
        mt: 2,
      }}
    >
      <Box
        display='flex'
        justifyContent='space-between'
        alignItems='center'
        mb={2}
      >
        <Typography variant='subtitle1'>لینک‌های پخش (Stream Links)</Typography>
        <Button
          startIcon={<Plus />}
          size='small'
          variant='outlined'
          onClick={handleAdd}
        >
          افزودن لینک
        </Button>
      </Box>

      {value.map((link, index) => (
        <Grid
          container
          spacing={2}
          key={index}
          sx={{ mb: 2 }}
          alignItems='center'
        >
          <Grid size={{ xs: 2 }}>
            <TextField
              select
              fullWidth
              size='small'
              label='کیفیت'
              value={link.quality}
              onChange={(e) => handleChange(index, 'quality', e.target.value)}
            >
              <MenuItem value='480p'>480p</MenuItem>
              <MenuItem value='720p'>720p</MenuItem>
              <MenuItem value='1080p'>1080p</MenuItem>
              <MenuItem value='2k'>2k</MenuItem>
              <MenuItem value='4k'>4k</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 6 }}>
            <TextField
              fullWidth
              size='small'
              label='لینک مستقیم ویدیو/m3u8'
              value={link.url}
              onChange={(e) => handleChange(index, 'url', e.target.value)}
              placeholder='https://...'
              dir='ltr'
            />
          </Grid>
          <Grid size={{ xs: 3 }} display='flex' alignItems='center' gap={1}>
            <FormControlLabel
              control={
                <Switch
                  size='small'
                  checked={link.is_dubbed || false}
                  onChange={(e) =>
                    handleChange(index, 'is_dubbed', e.target.checked)
                  }
                />
              }
              label='دوبله فارسی'
              sx={{ '& .MuiTypography-root': { fontSize: '0.75rem' } }}
            />
            <FormControlLabel
              control={
                <Switch
                  size='small'
                  checked={link.is_default || false}
                  onChange={(e) =>
                    handleChange(index, 'is_default', e.target.checked)
                  }
                />
              }
              label='پیش‌فرض'
              sx={{ '& .MuiTypography-root': { fontSize: '0.75rem' } }}
            />
          </Grid>
          <Grid size={{ xs: 1 }}>
            <IconButton aria-label='حذف' color='error' onClick={() => handleRemove(index)}>
              <Trash />
            </IconButton>
          </Grid>
        </Grid>
      ))}

      {value.length === 0 && (
        <Typography variant='body2' color='text.secondary' textAlign='center'>
          هنوز لینکی اضافه نشده است.
        </Typography>
      )}
    </Box>
  );
};

export default StreamLinksInput;
