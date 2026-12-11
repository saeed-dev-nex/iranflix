import React from 'react';
import DatePicker, { DateObject } from 'react-multi-date-picker';
import persian from 'react-date-object/calendars/persian';
import persian_fa from 'react-date-object/locales/persian_fa';
import { TextField } from '@mui/material';
import type { TextFieldProps } from '@mui/material';
import { useTheme } from '@mui/material/styles';

interface JalaliDatePickerProps {
  label: string;
  value: string | Date | null;
  onChange: (value: Date | string | null) => void;
  error?: boolean;
  helperText?: string | false;
  fullWidth?: boolean;
  disabled?: boolean;
}

const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
  label,
  value,
  onChange,
  error,
  helperText,
  fullWidth = true,
  disabled = false,
}) => {
  const theme = useTheme();

  // Convert string (ISO) to DateObject for picker
  const initValue = value ? new Date(value) : null;

  return (
    <DatePicker
      value={initValue}
      onChange={(date: DateObject | null) => {
        if (date) {
          // Convert to JS Date and then ISO string potentially, or just keep as Date
          // Usually formik expects a value.
          // Converting to standard JS Date object (Gregorian) for backend consistency
          const jsDate = date.toDate();
          // We usually want to store as ISO string YYYY-MM-DD
          // But javascript Date.toISOString() returns UTC.
          // Let's return the JS Date object and let the form handler decide format,
          // OR return YYYY-MM-DD string.
          // standard HTML date input returns "2023-01-01" string.
          // Let's replicate that.
          const year = jsDate.getFullYear();
          const month = String(jsDate.getMonth() + 1).padStart(2, '0');
          const day = String(jsDate.getDate()).padStart(2, '0');
          onChange(`${year}-${month}-${day}`);
        } else {
          onChange(null);
        }
      }}
      calendar={persian}
      locale={persian_fa}
      disabled={disabled}
      calendarPosition='bottom-right'
      render={(value, openCalendar) => {
        return (
          <TextField
            label={label}
            value={value}
            onClick={openCalendar}
            error={error}
            helperText={helperText}
            fullWidth={fullWidth}
            disabled={disabled}
            slotProps={{
              input: {
                readOnly: true,
                style: { cursor: 'pointer' },
              },
            }}
          />
        );
      }}
      containerStyle={{
        width: fullWidth ? '100%' : 'auto',
      }}
      style={{
        backgroundColor: theme.palette.background.paper,
        color: theme.palette.text.primary,
        borderRadius: '8px',
        padding: '20px',
      }}
    />
  );
};

export default JalaliDatePicker;
