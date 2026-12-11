import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  TextField,
  InputAdornment,
  Grid,
  CircularProgress,
  Card,
  CardMedia,
  CardContent,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  Stack,
  Paper,
  Avatar,
  TablePagination,
} from '@mui/material';
import {
  Plus,
  MagnifyingGlass,
  Trash,
  PencilSimple,
  ListIcon,
  SquaresFourIcon,
} from '@phosphor-icons/react';
import { useAppSelector, useAppDispatch } from '../store/hooks';
import {
  fetchActors,
  deleteActor,
  setPage,
  setLimit,
} from '../store/slices/actorsSlice';
import CreateActorModal from '../components/shared/CreateActorModal';
import ConfirmModal from '../components/shared/ConfirmModal';
import RefreshButton from '../components/shared/RefreshButton';
import type { Actor } from '../types/person';

const ActorsPage = () => {
  const dispatch = useAppDispatch();
  const { list, loading, page, limit, total } = useAppSelector(
    (state) => state.actors
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [openCreate, setOpenCreate] = useState(false);
  const [selectedActor, setSelectedActor] = useState<Actor | null>(null);
  const [department, setDepartment] = useState('');

  const [actionLoading, setActionLoading] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  const handleEdit = (actor: Actor) => {
    setSelectedActor(actor);
    setOpenCreate(true);
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      dispatch(fetchActors({ page, limit, search: searchTerm, department }));
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [dispatch, page, limit, searchTerm, department]);

  const filteredList = list; // List is already filtered by backend

  const deleteHandler = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'حذف بازیگر',
      message: 'آیا از حذف این بازیگر مطمئن هستید؟',
      type: 'error',
      onConfirm: async () => {
        setActionLoading(true);
        await dispatch(deleteActor(id));
        setActionLoading(false);
        setConfirmModal((prev) => ({ ...prev, open: false }));
      },
    });
  };

  const handleChangePage = (_: unknown, newPage: number) => {
    dispatch(setPage(newPage + 1)); // MUI is 0-indexed, backend is 1-indexed
  };

  const handleChangeRowsPerPage = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    dispatch(setLimit(parseInt(event.target.value, 10)));
    dispatch(setPage(1));
  };

  const renderGridView = () => (
    <Grid container spacing={3}>
      {filteredList.map((actor) => (
        <Grid size={{ xs: 6, sm: 4, md: 3, lg: 2 }} key={actor._id}>
          <Card
            sx={{
              bgcolor: 'background.paper',
              borderRadius: 4,
              position: 'relative',
              '&:hover .actions': { opacity: 1 },
            }}
          >
            <CardMedia
              component='img'
              image={
                actor.profile_path ||
                'https://res.cloudinary.com/dr0j8l8k0/image/upload/v1765481230/irflix/assets/default_actor_placeholder.jpg'
              }
              alt={actor.name}
              sx={{ height: 250, objectFit: 'cover' }}
            />
            <CardContent sx={{ textAlign: 'center', p: 1 }}>
              <Typography variant='subtitle1' fontWeight='bold' noWrap>
                {actor.name}
              </Typography>
            </CardContent>

            {/* Hover Actions */}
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
                onClick={() => handleEdit(actor)}
                sx={{ color: '#00F0FF', bgcolor: 'rgba(255,255,255,0.1)' }}
              >
                <PencilSimple />
              </IconButton>
              <IconButton aria-label='حذف'
                size='small'
                sx={{ color: '#FF1744', bgcolor: 'rgba(255,255,255,0.1)' }}
                onClick={() => deleteHandler(actor._id)}
              >
                <Trash />
              </IconButton>
            </Box>
          </Card>
        </Grid>
      ))}
    </Grid>
  );

  const renderListView = () => (
    <Stack spacing={2}>
      {filteredList.map((actor) => (
        <Paper
          key={actor._id}
          sx={{
            display: 'flex',
            alignItems: 'center',
            p: 2,
            borderRadius: 3,
            bgcolor: 'background.paper',
          }}
        >
          <Avatar
            src={actor.profile_path}
            variant='rounded'
            sx={{ width: 50, height: 75, mr: 2 }}
          />
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant='subtitle1' fontWeight='bold'>
              {actor.name}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {actor.original_name}
            </Typography>
          </Box>
          <Stack direction='row' spacing={1}>
            <IconButton aria-label='ویرایش'
              size='small'
              onClick={() => handleEdit(actor)}
              sx={{ color: '#00F0FF', bgcolor: 'rgba(0, 240, 255, 0.1)' }}
            >
              <PencilSimple />
            </IconButton>
            <IconButton aria-label='حذف'
              size='small'
              onClick={() => deleteHandler(actor._id)}
              sx={{ color: '#FF1744', bgcolor: 'rgba(255, 23, 68, 0.1)' }}
            >
              <Trash />
            </IconButton>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );

  if (loading && list.length === 0) {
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
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Typography variant='h4' sx={{ fontWeight: 'bold' }}>
          مدیریت بازیگران و عوامل
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <RefreshButton
            onClick={() =>
              dispatch(
                fetchActors({ page, limit, search: searchTerm, department })
              )
            }
            loading={loading}
          />
          <Button
            variant='contained'
            startIcon={<Plus weight='bold' />}
            onClick={() => {
              setSelectedActor(null);
              setOpenCreate(true);
            }}
            sx={{
              background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
              color: '#fff',
              boxShadow: '0 0 20px rgba(0, 240, 255, 0.4)',
            }}
          >
            افزودن شخص
          </Button>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 4 }}>
        <TextField
          placeholder='جستجو بازیگر...'
          variant='outlined'
          size='small'
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{
            flexGrow: 1,
            maxWidth: 400,
            bgcolor: 'background.paper',
            borderRadius: 2,
            '& fieldset': { border: 'none' },
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position='start'>
                <MagnifyingGlass color='#B0B3B8' />
              </InputAdornment>
            ),
          }}
        />

        <TextField
          select
          label='شغل'
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          size='small'
          sx={{
            minWidth: 150,
            bgcolor: 'background.paper',
            borderRadius: 2,
            '& fieldset': { border: 'none' },
          }}
          SelectProps={{
            native: true,
          }}
        >
          <option value=''>همه</option>
          <option value='Acting'>بازیگر</option>
          <option value='Directing'>کارگردان</option>
          <option value='Writing'>نویسنده</option>
          <option value='Production'>تهیه‌کننده</option>
          <option value='Editing'>تدوین‌گر</option>
          <option value='Camera'>فیلم‌بردار</option>
          <option value='Sound'>صداگذار</option>
          <option value='Art'>طراح صحنه</option>
          <option value='Costume & Make-Up'>گریم و لباس</option>
          <option value='Visual Effects'>جلوه‌های ویژه</option>
          <option value='Lighting'>نورپرداز</option>
          <option value='Crew'>سایر عوامل</option>
        </TextField>

        <Box sx={{ flexGrow: 1 }} />
        <ToggleButtonGroup
          value={viewMode}
          exclusive
          onChange={(_e, newMode) => {
            if (newMode) setViewMode(newMode);
          }}
          aria-label='view mode'
          sx={{
            bgcolor: 'background.paper',
            height: 40,
            '& .MuiToggleButton-root': {
              border: 'none',
              color: 'text.secondary',
              borderRadius: 2,
              mx: 0.5,
              '&.Mui-selected': {
                bgcolor: 'rgba(0, 240, 255, 0.1)',
                color: '#00F0FF',
              },
            },
          }}
        >
          <ToggleButton value='list' aria-label='list view'>
            <ListIcon size={22} />
          </ToggleButton>
          <ToggleButton value='grid' aria-label='grid view'>
            <SquaresFourIcon size={22} />
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {viewMode === 'grid' ? renderGridView() : renderListView()}

      {filteredList.length === 0 && !loading && (
        <Box sx={{ textAlign: 'center', py: 8, opacity: 0.5 }}>
          <Typography>هیچ بازیگری یافت نشد.</Typography>
        </Box>
      )}

      {/* Pagination */}
      <TablePagination
        component='div'
        count={total}
        page={page - 1} // MUI is 0-indexed
        onPageChange={handleChangePage}
        rowsPerPage={limit}
        onRowsPerPageChange={handleChangeRowsPerPage}
        rowsPerPageOptions={[10, 20, 50]}
        labelRowsPerPage='تعداد در صفحه:'
        labelDisplayedRows={({ from, to, count }) =>
          `${from}–${to} از ${count !== -1 ? count : `بیش از ${to}`}`
        }
        sx={{
          mt: 2,
          bgcolor: 'background.paper',
          borderRadius: 2,
          '.MuiTablePagination-selectLabel, .MuiTablePagination-displayedRows':
            {
              mb: 0,
            },
        }}
      />

      <CreateActorModal
        open={openCreate}
        onClose={() => {
          setOpenCreate(false);
          setSelectedActor(null);
        }}
        onSuccess={() => dispatch(fetchActors({ page, limit }))}
        actor={selectedActor}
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

export default ActorsPage;
