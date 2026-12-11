import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Chip,
  CircularProgress,
} from '@mui/material';
import { Plus, PencilSimple, Trash } from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchAds, deleteAd } from '../store/slices/adsSlice';
import AdModal from '../components/shared/AdModal';
import ConfirmModal from '../components/shared/ConfirmModal';
import RefreshButton from '../components/shared/RefreshButton';
import ListSearchPagination, { usePagedList } from '../components/shared/ListSearchPagination';

const AdsPage = () => {
  const dispatch = useAppDispatch();
  const { list, loading } = useAppSelector((state) => state.ads);
  const pagedList = usePagedList(list, (a) => `${a.title ?? ''} ${a.position ?? ''}`);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedAd, setSelectedAd] = useState<any>(null);

  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  useEffect(() => {
    dispatch(fetchAds());
  }, [dispatch]);

  const handleEdit = (ad: any) => {
    setSelectedAd(ad);
    setModalOpen(true);
  };

  const handleDelete = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'حذف تبلیغ',
      message: 'آیا از حذف این تبلیغ مطمئن هستید؟',
      type: 'error',
      onConfirm: async () => {
        await dispatch(deleteAd(id));
        setConfirmModal((prev) => ({ ...prev, open: false }));
      },
    });
  };

  const handleCreate = () => {
    setSelectedAd(null);
    setModalOpen(true);
  };

  return (
    <Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          mb: 4,
          alignItems: 'center',
        }}
      >
        <Box display='flex' alignItems='center' gap={2}>
          <Typography variant='h4' fontWeight='bold'>
            مدیریت تبلیغات
          </Typography>
          <RefreshButton
            onClick={() => dispatch(fetchAds())}
            loading={loading}
          />
        </Box>
        <Button
          variant='contained'
          startIcon={<Plus />}
          onClick={handleCreate}
          sx={{ background: 'linear-gradient(45deg, #00F0FF, #7000FF)' }}
        >
          افزودن تبلیغ جدید
        </Button>
      </Box>

      <ListSearchPagination
        query={pagedList.query}
        onQueryChange={pagedList.setQuery}
        page={pagedList.page}
        totalPages={pagedList.totalPages}
        onPageChange={pagedList.setPage}
      />
      {loading ? (
        <CircularProgress sx={{ mt: 4, mx: 'auto', display: 'block' }} />
      ) : list.length === 0 ? (
        <Typography
          variant='h6'
          textAlign='center'
          color='text.secondary'
          sx={{ mt: 4 }}
        >
          تبلیغی یافت نشد.
        </Typography>
      ) : (
        <TableContainer component={Paper} sx={{ borderRadius: 4 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>تصویر</TableCell>
                <TableCell>عنوان</TableCell>
                <TableCell>لینک</TableCell>
                <TableCell>موقعیت</TableCell>
                <TableCell>وضعیت</TableCell>
                <TableCell align='right'>عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedList.paged.map((ad) => (
                <TableRow key={ad._id}>
                  <TableCell>
                    <img
                      src={ad.image}
                      alt={ad.title}
                      style={{
                        width: 100,
                        height: 60,
                        objectFit: 'cover',
                        borderRadius: 8,
                      }}
                    />
                  </TableCell>
                  <TableCell>{ad.title}</TableCell>
                  <TableCell>
                    <a
                      href={ad.link}
                      target='_blank'
                      rel='noopener noreferrer'
                      style={{ color: '#00F0FF' }}
                    >
                      {ad.link}
                    </a>
                  </TableCell>
                  <TableCell>{ad.position}</TableCell>
                  <TableCell>
                    <Chip
                      label={ad.isActive ? 'فعال' : 'غیرفعال'}
                      color={ad.isActive ? 'success' : 'default'}
                      size='small'
                    />
                  </TableCell>
                  <TableCell align='right'>
                    <IconButton aria-label='ویرایش'
                      sx={{ color: '#00F0FF' }}
                      onClick={() => handleEdit(ad)}
                    >
                      <PencilSimple />
                    </IconButton>
                    <IconButton aria-label='حذف'
                      sx={{ color: '#FF1744' }}
                      onClick={() => handleDelete(ad._id)}
                    >
                      <Trash />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <AdModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => dispatch(fetchAds())}
        ad={selectedAd}
      />

      <ConfirmModal
        open={confirmModal.open}
        onClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
      />
    </Box>
  );
};

export default AdsPage;
