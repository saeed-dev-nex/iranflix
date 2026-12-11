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
  MagnifyingGlass,
  Funnel,
  ListIcon,
  SquaresFourIcon,
} from '@phosphor-icons/react';
import { useAppSelector, useAppDispatch } from '../store/hooks';
import {
  fetchSeries,
  deleteSeries,
  updateSeriesStatus,
  setPage,
  setLimit,
} from '../store/slices/seriesSlice';
import { fetchGenres } from '../store/slices/genresSlice';
import ConfirmModal from '../components/shared/ConfirmModal';
import LoadingModal from '../components/shared/LoadingModal';
import { useNavigate } from 'react-router-dom';
import ImportModal from '../components/shared/ImportModal';
import CustomMediaListItem from '../components/shared/CustomMediaListItem';
import CustomCardContent from '../components/shared/CustomMediaCard';
import RefreshButton from '../components/shared/RefreshButton';

const SeriesPage = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { list, loading, page, limit, total } = useAppSelector(
    (state) => state.series
  );
  const { list: genresList } = useAppSelector((state) => state.genres);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [openImport, setOpenImport] = useState(false);
  const [genre, setGenre] = useState('');
  const [currentTab, setCurrentTab] = useState('all');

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
    dispatch(fetchSeries({ page, limit, genre, status }));
  }, [dispatch, page, limit, genre, currentTab]);

  const mappedList = list.map((item) => ({
    id: item._id,
    titleFa: item.name,
    titleEn: item.slug,
    year: item.first_air_date ? item.first_air_date.substring(0, 4) : '',
    genres: [],
    poster: item.poster_path,
    rating: item.vote_average ? Number(item.vote_average.toFixed(1)) : 0,
    status: (item.publication_status ||
      (item.is_active ? 'published' : 'draft')) as
      | 'published'
      | 'draft'
      | 'archived',
    views: 0,
    seasons: item.number_of_seasons || 0,
    episodes: item.number_of_episodes || 0,
    addedBy: item.added_by
      ? { name: item.added_by.username, avatar: item.added_by.avatar || '' }
      : { name: 'System', avatar: '' },
  }));

  const [adminFilter, setAdminFilter] = useState('');

  const filteredList = mappedList.filter(
    (item) =>
      (item.titleFa.includes(searchTerm) ||
        item.titleEn.toLowerCase().includes(searchTerm.toLowerCase())) &&
      (adminFilter === '' ||
        item.addedBy.name.toLowerCase().includes(adminFilter.toLowerCase()))
  );

  const editHandler = (id: string) => {
    navigate(`/series/${id}/edit`);
  };

  const deleteHandler = (id: string) => {
    const isArchived = currentTab === 'archived';
    setConfirmModal({
      open: true,
      title: isArchived ? 'حذف دائمی سریال' : 'آرشیو کردن سریال',
      message: isArchived
        ? 'آیا از حذف دائمی این سریال مطمئن هستید؟ این عملیات غیرقابل بازگشت است.'
        : 'آیا از انتقال این سریال به آرشیو مطمئن هستید؟',
      type: isArchived ? 'error' : 'warning',
      onConfirm: async () => {
        setActionLoading(true);
        // @ts-ignore
        const resultAction = await dispatch(
          deleteSeries({ id, force: isArchived })
        );
        if (deleteSeries.rejected.match(resultAction)) {
          // @ts-ignore
          alert('خطا: ' + (resultAction.payload || resultAction.error.message));
        } else {
          setConfirmModal((prev) => ({ ...prev, open: false }));
        }
        setActionLoading(false);
      },
    });
  };

  const changeStatusHandler = (
    id: string,
    status: 'published' | 'draft' | 'archived'
  ) => {
    dispatch(updateSeriesStatus({ id, status }));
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
      {filteredList.map((item) => (
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={item.id}>
          <CustomCardContent
            media={item}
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
      {filteredList.map((item) => (
        <CustomMediaListItem
          key={item.id}
          media={item}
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
          مدیریت سریال‌ها
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <RefreshButton
            onClick={() =>
              dispatch(
                fetchSeries({
                  page,
                  limit,
                  genre,
                  status: currentTab === 'all' ? undefined : currentTab,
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
            افزودن سریال
          </Button>
        </Box>
      </Box>

      <Tabs
        value={currentTab}
        onChange={(e, v) => setCurrentTab(v)}
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab label='همه سریال‌ها' value='all' />
        <Tab label='منتشر شده' value='published' />
        <Tab label='پیش‌نویس' value='draft' />
        <Tab label='آرشیو شده' value='archived' />
      </Tabs>

      <Box sx={{ display: 'flex', gap: 2, mb: 4, flexWrap: 'wrap' }}>
        <TextField
          placeholder='جستجو سریال...'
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

        <TextField
          placeholder='فیلتر ادمین...'
          variant='outlined'
          size='small'
          value={adminFilter}
          onChange={(e) => setAdminFilter(e.target.value)}
          sx={{
            maxWidth: 200,
            bgcolor: 'background.paper',
            borderRadius: 2,
            '& fieldset': { border: 'none' },
          }}
        />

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
          startIcon={<Funnel />}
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
              <Typography>هیچ سریالی یافت نشد.</Typography>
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
        type='series'
        onSuccess={() => dispatch(fetchSeries({ page, limit }))}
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

export default SeriesPage;
