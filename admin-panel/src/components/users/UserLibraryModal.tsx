import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  IconButton,
  Typography,
  Collapse,
  Box,
  CircularProgress,
  Chip,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import axios from '../../config/axios';
import { toast } from 'react-hot-toast';
import ConfirmModal from '../shared/ConfirmModal';

interface UserLibraryModalProps {
  open: boolean;
  onClose: () => void;
  userId: string | null;
  username: string;
}

const UserLibraryModal = ({
  open,
  onClose,
  userId,
  username,
}: UserLibraryModalProps) => {
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedPlaylist, setExpandedPlaylist] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (open && userId) {
      fetchUserPlaylists();
    }
  }, [open, userId]);

  const fetchUserPlaylists = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`/playlists/user/${userId}`);
      if (res.data.success) {
        setPlaylists(res.data.data);
      }
    } catch (error) {
      toast.error('خطا در دریافت لیست پخش کاربر');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePlaylist = (playlistId: string) => setDeleteId(playlistId);

  const confirmDeletePlaylist = async () => {
    if (!deleteId) return;
    try {
      await axios.delete(`/playlists/admin/${deleteId}`);
      setDeleteId(null);
      toast.success('لیست پخش حذف شد');
      fetchUserPlaylists();
    } catch (err) {
      toast.error('خطا در حذف لیست پخش');
    }
  };

  const handleExpand = (id: string) => {
    setExpandedPlaylist(expandedPlaylist === id ? null : id);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth='md' fullWidth dir='rtl'>
      <DialogTitle>کتابخانه شخصی: {username}</DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Box display='flex' justifyContent='center' p={4}>
            <CircularProgress />
          </Box>
        ) : playlists.length === 0 ? (
          <Typography align='center' color='textSecondary'>
            این کاربر هیچ لیست پخشی ندارد.
          </Typography>
        ) : (
          <List>
            {playlists.map((playlist) => (
              <Box
                key={playlist._id}
                sx={{
                  mb: 2,
                  border: '1px solid #333',
                  borderRadius: 2,
                  overflow: 'hidden',
                }}
              >
                <ListItem
                  disablePadding
                  secondaryAction={
                    <IconButton
                      edge='end'
                      aria-label='delete'
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePlaylist(playlist._id);
                      }}
                    >
                      <DeleteIcon color='error' />
                    </IconButton>
                  }
                >
                  <ListItemButton
                    onClick={() => handleExpand(playlist._id)}
                  >
                  <ListItemText
                    primary={playlist.name}
                    secondary={`${playlist.items?.length || 0} آیتم - ${
                      playlist.isPublic ? 'عمومی' : 'خصوصی'
                    }`}
                    sx={{ textAlign: 'right' }}
                  />
                  {expandedPlaylist === playlist._id ? (
                    <ExpandLessIcon />
                  ) : (
                    <ExpandMoreIcon />
                  )}
                  </ListItemButton>
                </ListItem>
                <Collapse
                  in={expandedPlaylist === playlist._id}
                  timeout='auto'
                  unmountOnExit
                >
                  <Box sx={{ p: 2, bgcolor: 'background.default' }}>
                    {playlist.items && playlist.items.length > 0 ? (
                      <div className='grid grid-cols-1 md:grid-cols-2 gap-2'>
                        {playlist.items.map((item: any) => (
                          <div
                            key={item._id}
                            className='flex items-center gap-2 p-2 border border-gray-700 rounded'
                          >
                            {/* Assuming contentId is populated */}
                            <img
                              src={
                                item.contentId?.poster_path
                                  ? `https://image.tmdb.org/t/p/w200${item.contentId.poster_path}`
                                  : '/placeholder.jpg'
                              }
                              alt='پوستر محتوا'
                              className='w-10 h-14 object-cover rounded'
                            />
                            <div>
                              <Typography variant='body2' noWrap>
                                {item.contentId?.title ||
                                  item.contentId?.name ||
                                  'محتوای حذف شده'}
                              </Typography>
                              <Chip
                                label={
                                  item.contentType === 'TVSeries'
                                    ? 'سریال'
                                    : 'فیلم'
                                }
                                size='small'
                                sx={{ height: 20, fontSize: '0.6rem' }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Typography variant='body2' color='textSecondary'>
                        لیست خالی است.
                      </Typography>
                    )}
                  </Box>
                </Collapse>
              </Box>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color='primary'>
          بستن
        </Button>
      </DialogActions>
      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDeletePlaylist}
        title='حذف لیست پخش'
        message='آیا از حذف این لیست اطمینان دارید؟'
        confirmText='حذف'
        type='error'
      />
    </Dialog>
  );
};

export default UserLibraryModal;
