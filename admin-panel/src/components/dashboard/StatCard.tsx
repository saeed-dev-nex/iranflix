import React from 'react';
import { Box, Paper, Typography, useTheme, alpha } from '@mui/material';
import {
  Users,
  CurrencyDollar,
  FilmStrip,
  WarningCircle,
  Upload,
  Hourglass,
  XCircle,
  Chat,
  Flag,
  Clock,
  TrendUp,
  TrendDown,
  Minus,
  Television,
  Newspaper,
  PlusCircle,
  UserPlus,
  FileDashed,
  CheckCircle,
  Star,
  User,
} from '@phosphor-icons/react';

const iconMap: Record<string, any> = {
  Users,
  CurrencyDollar,
  FilmStrip,
  WarningCircle,
  Upload,
  Hourglass,
  XCircle,
  Chat,
  Flag,
  Clock,
  Television,
  Newspaper,
  PlusCircle,
  UserPlus,
  FileDashed,
  CheckCircle,
  Star,
  User,
};

// Define color schemas for different card types
const getColorSchema = (icon: string, theme: any, alert?: boolean) => {
  if (alert)
    return {
      main: theme.palette.error.main,
      bg: alpha(theme.palette.error.main, 0.1),
      gradient: `linear-gradient(135deg, ${theme.palette.error.main} 0%, ${theme.palette.error.dark} 100%)`,
    };

  switch (icon) {
    case 'Users':
    case 'UserPlus':
      return {
        main: theme.palette.info.main,
        bg: alpha(theme.palette.info.main, 0.1),
        gradient: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)', // Cyan to Blue
      };
    case 'FilmStrip':
    case 'Television':
      return {
        main: theme.palette.secondary.main,
        bg: alpha(theme.palette.secondary.main, 0.1),
        gradient: 'linear-gradient(135deg, #8b5cf6 0%, #d946ef 100%)', // Violet to Fuchsia
      };
    case 'Chat':
    case 'Newspaper':
      return {
        main: theme.palette.warning.main,
        bg: alpha(theme.palette.warning.main, 0.1),
        gradient: 'linear-gradient(135deg, #f59e0b 0%, #f97316 100%)', // Amber to Orange
      };
    case 'CheckCircle':
    case 'Star':
      return {
        main: theme.palette.success.main,
        bg: alpha(theme.palette.success.main, 0.1),
        gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', // Emerald
      };
    default:
      return {
        main: theme.palette.primary.main,
        bg: alpha(theme.palette.primary.main, 0.1),
        gradient: `linear-gradient(135deg, ${theme.palette.primary.light} 0%, ${theme.palette.primary.main} 100%)`,
      };
  }
};

interface StatCardProps {
  label: string;
  value: number;
  trend?: number;
  trendDirection?: 'up' | 'down' | 'neutral';
  icon: string;
  alert?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  trend,
  trendDirection,
  icon,
  alert,
}) => {
  const theme = useTheme();
  const IconComponent = iconMap[icon] || Users;
  const colors = getColorSchema(icon, theme, alert);

  const trendColor =
    trendDirection === 'up'
      ? theme.palette.success.main
      : trendDirection === 'down'
      ? theme.palette.error.main
      : theme.palette.text.secondary;

  const TrendIcon =
    trendDirection === 'up'
      ? TrendUp
      : trendDirection === 'down'
      ? TrendDown
      : Minus;

  return (
    <Paper
      elevation={0}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        p: 3,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderRadius: 4,
        background: theme.palette.background.paper,
        boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.05)',
        border: '1px solid',
        borderColor: 'divider',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        '&:hover': {
          transform: 'translateY(-5px)',
          boxShadow: '0px 12px 30px rgba(0, 0, 0, 0.1)',
          borderColor: colors.main,
          '& .icon-bg': {
            transform: 'scale(1.1) rotate(5deg)',
            opacity: 0.2,
          },
        },
      }}
    >
      {/* Decorative Background Icon */}
      <Box
        className='icon-bg'
        sx={{
          position: 'absolute',
          right: -20,
          top: -20,
          opacity: 0.1,
          transform: 'rotate(0deg)',
          transition: 'all 0.5s ease',
          color: colors.main,
          zIndex: 0,
        }}
      >
        <IconComponent size={120} weight='fill' />
      </Box>

      <Box sx={{ position: 'relative', zIndex: 1 }}>
        <Box
          display='flex'
          justifyContent='space-between'
          alignItems='flex-start'
          mb={3}
        >
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: 3,
              background: colors.gradient,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              boxShadow: `0 4px 12px ${alpha(colors.main, 0.4)}`,
            }}
          >
            <IconComponent size={24} weight='fill' />
          </Box>

          {trend !== undefined && trend !== 0 && (
            <Box
              display='flex'
              alignItems='center'
              gap={0.5}
              sx={{
                bgcolor: alpha(trendColor, 0.1),
                px: 1,
                py: 0.5,
                borderRadius: 2,
              }}
            >
              <TrendIcon size={16} weight='bold' color={trendColor} />
              <Typography
                variant='caption'
                fontWeight='bold'
                color={trendColor}
              >
                {Math.abs(trend)}%
              </Typography>
            </Box>
          )}
        </Box>

        <Box>
          <Typography
            variant='h3'
            fontWeight={800}
            sx={{
              fontSize: '2rem',
              background:
                theme.palette.mode === 'dark'
                  ? 'linear-gradient(to right, #fff, #ccc)'
                  : 'linear-gradient(to right, #333, #666)',
              WebkitBackgroundClip: 'text',
              // WebkitTextFillColor: 'transparent', // Optional: for gradient text
              mb: 0.5,
            }}
          >
            {value.toLocaleString('fa-IR')}
          </Typography>
          <Typography
            variant='body2'
            color='text.secondary'
            fontWeight={600}
            sx={{ opacity: 0.8 }}
          >
            {label}
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
};

export default StatCard;
