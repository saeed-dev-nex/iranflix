import React, { useState } from 'react';
import {
  Avatar,
  Box,
  Chip,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
  Menu,
  MenuItem,
  Collapse,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
} from '@mui/material';
import type { Film } from '../../types';
import {
  PencilSimpleIcon,
  StarIcon,
  TrashIcon,
  ArrowCounterClockwise,
  CaretDown,
  CaretUp,
} from '@phosphor-icons/react';
import { getStatusColor, getStatusLabel } from '../../utils/helperFunctions';
import { useNavigate } from 'react-router-dom';

interface CollectionListItemProps {
  media: any; // Using any for now to accommodate the items property
  deleteHandler: (id: string) => void;
  editHandler: (id: string) => void;
  changeStatusHandler?: (
    id: string,
    status: 'published' | 'draft' | 'archived'
  ) => void;
  isArchived?: boolean;
}

function CollectionListItem({
  media,
  deleteHandler,
  editHandler,
  changeStatusHandler,
  isArchived = false,
}: CollectionListItemProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const open = Boolean(anchorEl);
  const navigate = useNavigate();

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleStatusChange = (status: 'published' | 'draft' | 'archived') => {
    if (changeStatusHandler) {
      changeStatusHandler(media.id, status);
    }
    handleClose();
  };

  return (
    <Paper
      sx={{
        borderRadius: 3,
        bgcolor: 'background.paper',
        border: '1px solid rgba(255,255,255,0.05)',
        overflow: 'hidden',
        transition: 'all 0.3s ease',
        '&:hover': {
          borderColor: 'rgba(0, 240, 255, 0.3)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
        },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          p: 2,
          cursor: 'pointer',
        }}
        onClick={() => setExpanded(!expanded)}
      >
        {/* Poster */}
        <Avatar
          src={media.poster}
          variant='rounded'
          sx={{ width: 50, height: 75, mr: 3 }}
        />

        {/* Title & Info */}
        <Box sx={{ flexGrow: 1, minWidth: 150 }}>
          <Typography variant='subtitle1' sx={{ fontWeight: 'bold' }}>
            {media.titleFa}
          </Typography>
          <Typography variant='body2' color='text.secondary'>
            {media.titleEn}
          </Typography>
          <Stack
            direction='row'
            spacing={1}
            sx={{ mt: 0.5, display: { xs: 'none', sm: 'flex' } }}
          >
            <Chip
              label={`${media.items?.length || 0} آیتم`}
              size='small'
              variant='outlined'
              sx={{
                height: 20,
                fontSize: '0.7rem',
                borderColor: 'rgba(255,255,255,0.2)',
              }}
            />
          </Stack>
        </Box>

        {/* Admin Info (New Column) */}
        <Box
          sx={{
            display: { xs: 'none', md: 'flex' },
            alignItems: 'center',
            gap: 1.5,
            width: 160,
          }}
        >
          <Avatar src={media.addedBy.avatar} sx={{ width: 32, height: 32 }} />
          <Box>
            <Typography
              variant='caption'
              display='block'
              color='text.secondary'
            >
              افزودن توسط
            </Typography>
            <Typography variant='body2'>{media.addedBy.name}</Typography>
          </Box>
        </Box>

        {/* Rating & Status */}
        <Box
          sx={{
            display: { xs: 'none', lg: 'flex' },
            alignItems: 'center',
            gap: 3,
            mx: 3,
          }}
        >
          <Chip
            label={getStatusLabel(media.status)}
            color={getStatusColor(media.status)}
            variant='outlined'
            size='small'
            onClick={(e) => {
              e.stopPropagation();
              if (changeStatusHandler) handleClick(e);
            }}
            sx={{ cursor: changeStatusHandler ? 'pointer' : 'default' }}
          />
          <Menu
            anchorEl={anchorEl}
            open={open}
            onClose={handleClose}
            MenuListProps={{
              'aria-labelledby': 'basic-button',
            }}
          >
            <MenuItem onClick={() => handleStatusChange('published')}>
              منتشر شده
            </MenuItem>
            <MenuItem onClick={() => handleStatusChange('draft')}>
              پیش‌نویس
            </MenuItem>
            <MenuItem onClick={() => handleStatusChange('archived')}>
              آرشیو
            </MenuItem>
          </Menu>
        </Box>

        {/* Actions */}
        <Stack
          direction='row'
          spacing={1}
          sx={{ ml: 2 }}
          onClick={(e) => e.stopPropagation()}
        >
          {isArchived ? (
            <Tooltip title='بازگردانی'>
              <IconButton
                size='small'
                onClick={() =>
                  changeStatusHandler && changeStatusHandler(media.id, 'draft')
                }
                sx={{ color: 'success.main', bgcolor: 'rgba(0, 255, 0, 0.1)' }}
              >
                <ArrowCounterClockwise size={18} />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip title='ویرایش'>
              <IconButton
                size='small'
                onClick={() => editHandler(media.id)}
                sx={{ color: '#00F0FF', bgcolor: 'rgba(0, 240, 255, 0.1)' }}
              >
                <PencilSimpleIcon size={18} />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={isArchived ? 'حذف دائمی' : 'آرشیو'}>
            <IconButton
              size='small'
              onClick={() => deleteHandler(media.id)}
              sx={{ color: '#FF1744', bgcolor: 'rgba(255, 23, 68, 0.1)' }}
            >
              <TrashIcon size={18} />
            </IconButton>
          </Tooltip>
          <IconButton size='small'>
            {expanded ? <CaretUp /> : <CaretDown />}
          </IconButton>
        </Stack>
      </Box>

      {/* Expanded Content */}
      <Collapse in={expanded} timeout='auto' unmountOnExit>
        <Box
          sx={{
            p: 2,
            bgcolor: 'rgba(0,0,0,0.2)',
            borderTop: '1px solid rgba(255,255,255,0.05)',
          }}
        >
          <Typography
            variant='subtitle2'
            sx={{ mb: 2, color: 'text.secondary' }}
          >
            محتوای کالکشن
          </Typography>
          {media.items && media.items.length > 0 ? (
            <List dense>
              {media.items.map((item: any) => (
                <ListItem
                  key={item._id}
                  sx={{
                    borderRadius: 1,
                    mb: 1,
                    bgcolor: 'rgba(255,255,255,0.02)',
                    '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
                  }}
                >
                  <ListItemAvatar>
                    <Avatar
                      src={item.contentId?.poster_path}
                      variant='rounded'
                      sx={{ width: 40, height: 60 }}
                    />
                  </ListItemAvatar>
                  <ListItemText
                    primary={item.contentId?.title || item.contentId?.name}
                    secondary={`${
                      item.contentId?.release_date?.substring(0, 4) ||
                      item.contentId?.first_air_date?.substring(0, 4) ||
                      ''
                    }`}
                    sx={{ ml: 2 }}
                  />
                  <ListItemSecondaryAction>
                    <Tooltip title='مدیریت در صفحه ویرایش'>
                      <IconButton
                        edge='end'
                        onClick={() => editHandler(media.id)}
                      >
                        <PencilSimpleIcon size={16} />
                      </IconButton>
                    </Tooltip>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography variant='body2' color='text.secondary' align='center'>
              این کالکشن خالی است.
            </Typography>
          )}
          <Box sx={{ mt: 2, textAlign: 'center' }}>
            <Typography
              variant='caption'
              color='text.secondary'
              sx={{ cursor: 'pointer', '&:hover': { color: 'primary.main' } }}
              onClick={() => editHandler(media.id)}
            >
              برای مدیریت کامل (افزودن/حذف) کلیک کنید
            </Typography>
          </Box>
        </Box>
      </Collapse>
    </Paper>
  );
}

export default CollectionListItem;
