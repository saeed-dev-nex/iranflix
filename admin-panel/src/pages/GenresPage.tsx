import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  Grid,
  Card,
  CardMedia,
  CardContent,
  IconButton,
  CircularProgress,
} from '@mui/material';
import { Plus, PencilSimple, Trash, ImageSquare } from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchGenres, deleteGenre } from '../store/slices/genresSlice';
import GenreModal from '../components/shared/GenreModal';
import ConfirmModal from '../components/shared/ConfirmModal';
import RefreshButton from '../components/shared/RefreshButton';
import ListSearchPagination, { usePagedList } from '../components/shared/ListSearchPagination';

const GenresPage = () => {
  const dispatch = useAppDispatch();
  const { list, loading } = useAppSelector((state) => state.genres);
  const pagedList = usePagedList(list, (g) => `${g.name ?? ''}`);
  const [openModal, setOpenModal] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState<any>(null);

  const [actionLoading, setActionLoading] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  useEffect(() => {
    dispatch(fetchGenres());
  }, [dispatch]);

  const handleDelete = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'حذف ژانر',
      message: 'آیا از حذف این ژانر مطمئن هستید؟',
      type: 'error',
      onConfirm: async () => {
        setActionLoading(true);
        await dispatch(deleteGenre(id));
        setActionLoading(false);
        setConfirmModal((prev) => ({ ...prev, open: false }));
      },
    });
  };

  const handleEdit = (genre: any) => {
    setSelectedGenre(genre);
    setOpenModal(true);
  };

  const handleAdd = () => {
    setSelectedGenre(null);
    setOpenModal(true);
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 4,
        }}
      >
        <Box display='flex' alignItems='center' gap={2}>
          <Typography variant='h4' sx={{ fontWeight: 'bold' }}>
            مدیریت ژانرها
          </Typography>
          <RefreshButton
            onClick={() => dispatch(fetchGenres())}
            loading={loading}
          />
        </Box>
        <Button
          variant='contained'
          startIcon={<Plus weight='bold' />}
          onClick={handleAdd}
          sx={{
            background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
            color: '#fff',
            boxShadow: '0 0 20px rgba(0, 240, 255, 0.4)',
          }}
        >
          افزودن ژانر
        </Button>
      </Box>

      <ListSearchPagination
        query={pagedList.query}
        onQueryChange={pagedList.setQuery}
        page={pagedList.page}
        totalPages={pagedList.totalPages}
        onPageChange={pagedList.setPage}
      />
      <Grid container spacing={3}>
        {pagedList.paged.map((genre) => (
          <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={genre._id}>
            <Card
              sx={{
                bgcolor: 'background.paper',
                borderRadius: 4,
                position: 'relative',
                '&:hover .actions': { opacity: 1 },
              }}
            >
              {genre.image ? (
                <CardMedia
                  component='img'
                  image={genre.image}
                  alt={genre.name}
                  sx={{ height: 150, objectFit: 'cover' }}
                />
              ) : (
                <Box
                  sx={{
                    height: 150,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: 'rgba(255, 255, 255, 0.05)',
                    color: 'text.secondary',
                  }}
                >
                  <ImageSquare size={48} weight='duotone' />
                </Box>
              )}
              <CardContent sx={{ textAlign: 'center', p: 1 }}>
                <Typography variant='subtitle1' fontWeight='bold'>
                  {genre.name}
                </Typography>
              </CardContent>

              <Box
                className='actions'
                sx={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  bgcolor: 'rgba(0,0,0,0.7)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 1,
                  opacity: 0,
                  transition: 'opacity 0.2s',
                }}
              >
                <IconButton aria-label='ویرایش'
                  size='small'
                  sx={{ color: '#00F0FF', bgcolor: 'rgba(255,255,255,0.1)' }}
                  onClick={() => handleEdit(genre)}
                >
                  <PencilSimple />
                </IconButton>
                <IconButton aria-label='حذف'
                  size='small'
                  sx={{ color: '#FF1744', bgcolor: 'rgba(255,255,255,0.1)' }}
                  onClick={() => handleDelete(genre._id)}
                >
                  <Trash />
                </IconButton>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      <GenreModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        onSuccess={() => dispatch(fetchGenres())}
        genre={selectedGenre}
      />

      <ConfirmModal
        open={confirmModal.open}
        onClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
        loading={actionLoading}
      />
    </Box>
  );
};

export default GenresPage;
