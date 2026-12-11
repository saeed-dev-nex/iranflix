import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  TextField,
  InputAdornment,
  Stack,
  Grid,
  ToggleButton,
  ToggleButtonGroup,
  CircularProgress,
  TablePagination,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Plus,
  Funnel,
  ListIcon,
  SquaresFourIcon,
  MagnifyingGlass,
  FunnelIcon,
} from '@phosphor-icons/react';
import { useAppSelector, useAppDispatch } from '../store/hooks';
import {
  fetchFilms,
  deleteFilm,
  updateFilmStatus,
  setPage,
  setLimit,
} from '../store/slices/filmsSlice';
import { fetchGenres } from '../store/slices/genresSlice';
import ConfirmModal from '../components/shared/ConfirmModal';
import LoadingModal from '../components/shared/LoadingModal';
import { useNavigate } from 'react-router-dom';
import ImportModal from '../components/shared/ImportModal';
import CustomMediaListItem from '../components/shared/CustomMediaListItem';
import CustomCardContent from '../components/shared/CustomMediaCard';
import RefreshButton from '../components/shared/RefreshButton';

const FilmsPage = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { list, loading, page, limit, total } = useAppSelector(
    (state) => state.films
  );
  const { list: genresList } = useAppSelector((state) => state.genres);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [openImport, setOpenImport] = useState(false);
  const [genre, setGenre] = useState('');
  const [currentTab, setCurrentTab] = useState('all');
  const [userId, setUserId] = useState('');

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

  useEffect(() => {
    const status = currentTab === 'all' ? undefined : currentTab;
    dispatch(fetchFilms({ page, limit, genre, status, userId }));
  }, [dispatch, page, limit, genre, currentTab, userId]);

  const mappedList = list.map((film) => ({
    id: film._id,
    titleFa: film.title,
    titleEn: film.slug,
    year: film.release_date ? film.release_date.substring(0, 4) : '',
    genres: [],
    poster: film.poster_path,
    rating: film.vote_average ? Number(film.vote_average.toFixed(1)) : 0,
    status: (film.publication_status ||
      (film.is_active ? 'published' : 'draft')) as
      | 'published'
      | 'draft'
      | 'archived',
    views: 0,
    addedBy: film.added_by
      ? { name: film.added_by.username, avatar: film.added_by.avatar || '' }
      : { name: 'System', avatar: '' },
  }));

  const [adminFilter, setAdminFilter] = useState('');

  const filteredList = mappedList.filter(
    (film) =>
      (film.titleFa.includes(searchTerm) ||
        film.titleEn.toLowerCase().includes(searchTerm.toLowerCase())) &&
      (adminFilter === '' ||
        film.addedBy.name.toLowerCase().includes(adminFilter.toLowerCase()))
  );

  const deleteHandler = (id: string) => {
    const isArchived = currentTab === 'archived';
    setConfirmModal({
      open: true,
      title: isArchived ? 'حذف دائمی فیلم' : 'آرشیو کردن فیلم',
      message: isArchived
        ? 'آیا از حذف دائمی این فیلم مطمئن هستید؟ این عملیات غیرقابل بازگشت است.'
        : 'آیا از انتقال این فیلم به آرشیو مطمئن هستید؟',
      type: isArchived ? 'error' : 'warning',
      onConfirm: async () => {
        setActionLoading(true);
        // @ts-ignore
        const resultAction = await dispatch(
          deleteFilm({ id, force: isArchived })
        );
        if (deleteFilm.rejected.match(resultAction)) {
          // @ts-ignore
          alert('خطا: ' + (resultAction.payload || resultAction.error.message));
        } else {
          setConfirmModal((prev) => ({ ...prev, open: false }));
        }
        setActionLoading(false);
      },
    });
  };

  const editHandler = (id: string) => {
    navigate(`/films/${id}/edit`);
  };

  const changeStatusHandler = (
    id: string,
    status: 'published' | 'draft' | 'archived'
  ) => {
    dispatch(updateFilmStatus({ id, status }));
  };

  const handleChangePage = (_: unknown, newPage: number) => {
    dispatch(setPage(newPage + 1));
  };

  const handleChangeRowsPerPage = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    dispatch(setLimit(parseInt(event.target.value, 10)));
    dispatch(setPage(1));
  };

  const renderGridView = () => (
    <Grid container spacing={3}>
      {filteredList.map((film) => (
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={film.id}>
          <CustomCardContent
            media={film}
            deleteHandler={deleteHandler}
            editHandler={editHandler}
            changeStatusHandler={changeStatusHandler}
            isArchived={currentTab === 'archived'}
          />
        </Grid>
      ))}
    </Grid>
  );

  const renderListView = () => (
    <Stack spacing={2}>
      {filteredList.map((film) => (
        <CustomMediaListItem
          key={film.id}
          media={film}
          deleteHandler={deleteHandler}
          editHandler={editHandler}
          changeStatusHandler={changeStatusHandler}
          isArchived={currentTab === 'archived'}
        />
      ))}
    </Stack>
  );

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
          مدیریت فیلم‌ها
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <RefreshButton
            onClick={() =>
              dispatch(
                fetchFilms({
                  page,
                  limit,
                  genre,
                  status: currentTab === 'all' ? undefined : currentTab,
                  userId,
                })
              )
            }
            loading={loading}
          />
          <Button
            variant='contained'
            startIcon={<Plus weight='bold' />}
            onClick={() => setOpenImport(true)}
            sx={{
              background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
              color: '#fff',
              boxShadow: '0 0 20px rgba(0, 240, 255, 0.4)',
            }}
          >
            افزودن فیلم
          </Button>
        </Box>
      </Box>

      <Tabs
        value={currentTab}
        onChange={(e, v) => setCurrentTab(v)}
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab label='همه فیلم‌ها' value='all' />
        <Tab label='منتشر شده' value='published' />
        <Tab label='پیش‌نویس' value='draft' />
        <Tab label='آرشیو شده' value='archived' />
      </Tabs>

      <Box sx={{ display: 'flex', gap: 2, mb: 4, flexWrap: 'wrap' }}>
        <TextField
          placeholder='جستجو فیلم...'
          variant='outlined'
          size='small'
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{
            flexGrow: 1,
            maxWidth: 300,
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
          placeholder='شناسه کاربر (هوش مصنوعی)'
          variant='outlined'
          size='small'
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          sx={{
            flexGrow: 1,
            maxWidth: 250,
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
          label='ژانر'
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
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
          <option value=''>همه ژانرها</option>
          {genresList.map((g) => (
            <option key={g._id} value={g._id}>
              {g.name}
            </option>
          ))}
        </TextField>

        <Box sx={{ flexGrow: 1 }} />

        <ToggleButtonGroup
          value={viewMode}
          exclusive
          onChange={(e, newMode) => {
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

        <Button
          variant='outlined'
          startIcon={<FunnelIcon />}
          sx={{ borderColor: 'rgba(255,255,255,0.1)', color: 'text.secondary' }}
        >
          فیلتر
        </Button>
      </Box>

      {loading && list.length === 0 ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          {viewMode === 'grid' ? renderGridView() : renderListView()}

          {filteredList.length === 0 && (
            <Box sx={{ textAlign: 'center', py: 8, opacity: 0.5 }}>
              <Typography>هیچ فیلمی یافت نشد.</Typography>
            </Box>
          )}
        </>
      )}

      <TablePagination
        component='div'
        count={total}
        page={page - 1}
        onPageChange={handleChangePage}
        rowsPerPage={limit}
        onRowsPerPageChange={handleChangeRowsPerPage}
        rowsPerPageOptions={[5, 10, 15, 20, 25, 50]}
        labelRowsPerPage='تعداد در صفحه:'
        labelDisplayedRows={({ from, to, count }) =>
          `${from}–${to} از ${count !== -1 ? count : `بیش از ${to}`}`
        }
        sx={{
          mt: 2,
          bgcolor: 'background.paper',
          borderRadius: 2,
          color: 'text.primary',
          '.MuiTablePagination-selectLabel, .MuiTablePagination-displayedRows':
            {
              mb: 0,
            },
          '.MuiTablePagination-actions': {
            color: 'text.primary',
          },
        }}
      />

      <ImportModal
        open={openImport}
        onClose={() => setOpenImport(false)}
        type='movie'
        onSuccess={() => dispatch(fetchFilms({ page, limit }))}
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

export default FilmsPage;
