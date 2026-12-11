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
  ListIcon,
  SquaresFourIcon,
  MagnifyingGlass,
  FunnelIcon,
} from '@phosphor-icons/react';
import { useAppSelector, useAppDispatch } from '../store/hooks';
import {
  fetchCollections,
  deleteCollection,
  updateCollectionStatus,
  setPage,
  setLimit,
} from '../store/slices/collectionsSlice';
import ConfirmModal from '../components/shared/ConfirmModal';
import { useNavigate } from 'react-router-dom';

import CustomCardContent from '../components/shared/CustomMediaCard';
import CollectionListItem from '../components/shared/CollectionListItem';
import RefreshButton from '../components/shared/RefreshButton';

const CollectionsPage = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { list, loading, page, limit, total } = useAppSelector(
    (state) => state.collections
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [currentTab, setCurrentTab] = useState('all');
  const [typeFilter, setTypeFilter] = useState('');

  const [actionLoading, setActionLoading] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  useEffect(() => {
    const status = currentTab === 'all' ? undefined : currentTab;
    dispatch(fetchCollections({ page, limit, type: typeFilter, status }));
  }, [dispatch, page, limit, typeFilter, currentTab]);

  const mappedList = list.map((collection) => ({
    id: collection._id,
    titleFa: collection.name,
    titleEn: collection.slug,
    year: '',
    genres: [],
    poster:
      collection.thumbnail ||
      (typeof collection.items[0]?.contentId === 'object'
        ? collection.items[0].contentId.poster_path
        : '') ||
      '',
    rating: 0,
    status: (collection.publication_status ||
      (collection.is_active ? 'published' : 'draft')) as
      | 'published'
      | 'draft'
      | 'archived',
    views: 0,
    addedBy: collection.created_by
      ? {
          name: collection.created_by.username,
          avatar: collection.created_by.avatar || '',
        }
      : { name: 'System', avatar: '' },
    items: collection.items,
  }));

  const filteredList = mappedList.filter(
    (item) =>
      item.titleFa.includes(searchTerm) ||
      item.titleEn.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const deleteHandler = (id: string) => {
    const isArchived = currentTab === 'archived';
    setConfirmModal({
      open: true,
      title: isArchived ? 'حذف دائمی کالکشن' : 'آرشیو کردن کالکشن',
      message: isArchived
        ? 'آیا از حذف دائمی این کالکشن مطمئن هستید؟ این عملیات غیرقابل بازگشت است.'
        : 'آیا از انتقال این کالکشن به آرشیو مطمئن هستید؟',
      type: isArchived ? 'error' : 'warning',
      onConfirm: async () => {
        setActionLoading(true);

        await dispatch(deleteCollection({ id, force: isArchived }));
        setActionLoading(false);
        setConfirmModal((prev) => ({ ...prev, open: false }));
      },
    });
  };

  const editHandler = (id: string) => {
    navigate(`/collections/${id}/edit`);
  };

  const changeStatusHandler = (
    id: string,
    status: 'published' | 'draft' | 'archived'
  ) => {
    dispatch(updateCollectionStatus({ id, status }));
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
        <CollectionListItem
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
          مدیریت کالکشن‌ها
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <RefreshButton
            onClick={() =>
              dispatch(
                fetchCollections({
                  page,
                  limit,
                  type: typeFilter,
                  status: currentTab === 'all' ? undefined : currentTab,
                })
              )
            }
            loading={loading}
          />
          <Button
            variant='contained'
            startIcon={<Plus weight='bold' />}
            onClick={() => navigate('/collections/new')}
            sx={{
              background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
              color: '#fff',
              boxShadow: '0 0 20px rgba(0, 240, 255, 0.4)',
            }}
          >
            افزودن کالکشن
          </Button>
        </Box>
      </Box>

      <Tabs
        value={currentTab}
        onChange={(_e, v) => setCurrentTab(v)}
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab label='همه کالکشن‌ها' value='all' />
        <Tab label='منتشر شده' value='published' />
        <Tab label='پیش‌نویس' value='draft' />
        <Tab label='آرشیو شده' value='archived' />
      </Tabs>

      <Box sx={{ display: 'flex', gap: 2, mb: 4, flexWrap: 'wrap' }}>
        <TextField
          placeholder='جستجو کالکشن...'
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
          label='نوع'
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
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
          <option value='movie'>فیلم</option>
          <option value='series'>سریال</option>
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
              <Typography>هیچ کالکشنی یافت نشد.</Typography>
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

export default CollectionsPage;
