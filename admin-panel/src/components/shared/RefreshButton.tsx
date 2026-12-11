import React from 'react';
import { Button, Tooltip } from '@mui/material';
import { ArrowCounterClockwise } from '@phosphor-icons/react';

interface RefreshButtonProps {
  onClick: () => void;
  loading?: boolean;
}

const RefreshButton: React.FC<RefreshButtonProps> = ({
  onClick,
  loading = false,
}) => {
  return (
    <Tooltip title='بازخوانی داده‌ها'>
      <Button
        variant='outlined'
        onClick={onClick}
        disabled={loading}
        sx={{
          minWidth: 40,
          width: 40,
          height: 40,
          p: 0,
          borderRadius: '50%',
          borderColor: 'rgba(255, 255, 255, 0.1)',
          color: 'text.secondary',
          '&:hover': {
            borderColor: 'primary.main',
            color: 'primary.main',
            bgcolor: 'rgba(0, 240, 255, 0.05)',
          },
        }}
      >
        <ArrowCounterClockwise
          size={20}
          className={loading ? 'spin-animation' : ''}
        />
        <style>
          {`
            @keyframes spin {
              from { transform: rotate(0deg); }
              to { transform: rotate(360deg); }
            }
            .spin-animation {
              animation: spin 1s linear infinite;
            }
          `}
        </style>
      </Button>
    </Tooltip>
  );
};

export default RefreshButton;
