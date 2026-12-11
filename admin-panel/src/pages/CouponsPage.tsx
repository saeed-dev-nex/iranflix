import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
} from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon } from '@mui/icons-material';
import api from '../config/axios';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import JalaliDatePicker from '../components/shared/JalaliDatePicker';
import RefreshButton from '../components/shared/RefreshButton';
import ConfirmModal from '../components/shared/ConfirmModal';
import type { Coupon, SubscriptionPlan } from '../types';

import { notifyError } from '../utils/notify';
import ListSearchPagination, { usePagedList } from '../components/shared/ListSearchPagination';

const CouponsPage = () => {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const pagedList = usePagedList(coupons, (c) => `${c.code} ${c.description ?? ''}`);

  const fetchCoupons = async () => {
    try {
      const { data } = await api.get('/admin/coupons');
      setCoupons(data.data);
    } catch (err) {
      notifyError(err);
    }
  };

  const fetchPlans = async () => {
    try {
      const { data } = await api.get('/admin/plans');
      setPlans(data.data);
    } catch (err) {
      notifyError(err);
    }
  };

  useEffect(() => {
    fetchCoupons();
    fetchPlans();
  }, []);

  const handleDelete = (id: string) => setDeleteId(id);

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/admin/coupons/${deleteId}`);
      setDeleteId(null);
      fetchCoupons();
    } catch (err) {
      notifyError(err);
    }
  };

  const formik = useFormik({
    initialValues: {
      code: '',
      description: '',
      discountType: 'percent',
      discountValue: 10,
      maxUses: 100,
      expiresAt: '',
      targetPlans: [],
      targetDurations: [],
    },
    validationSchema: Yup.object({
      code: Yup.string().required('کد الزامی است'),
      discountValue: Yup.number().required(),
    }),
    onSubmit: async (values) => {
      try {
        await api.post('/admin/coupons', values);
        setOpen(false);
        fetchCoupons();
      } catch (err) {
        notifyError(err);
      }
    },
  });

  return (
    <Box p={3}>
      <Box display='flex' justifyContent='space-between' mb={2}>
        <Box display='flex' alignItems='center' gap={2}>
          <Typography variant='h4'>مدیریت کدهای تخفیف</Typography>
          <RefreshButton
            onClick={() => {
              fetchCoupons();
              fetchPlans();
            }}
          />
        </Box>
        <Button
          variant='contained'
          color='primary'
          startIcon={<AddIcon />}
          onClick={() => setOpen(true)}
        >
          ساخت کوپن جدید
        </Button>
      </Box>

      <ListSearchPagination
        query={pagedList.query}
        onQueryChange={pagedList.setQuery}
        page={pagedList.page}
        totalPages={pagedList.totalPages}
        onPageChange={pagedList.setPage}
      />
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>کد تخفیف</TableCell>
              <TableCell>مقدار</TableCell>
              <TableCell>محدودیت</TableCell>
              <TableCell>استفاده شده</TableCell>
              <TableCell>تاریخ انقضا</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedList.paged.map((coupon) => (
              <TableRow key={coupon._id}>
                <TableCell>
                  <Typography fontWeight='bold'>{coupon.code}</Typography>
                  <Typography variant='caption' color='textSecondary'>
                    {coupon.description}
                  </Typography>
                </TableCell>
                <TableCell>
                  {coupon.discountValue}{' '}
                  {coupon.discountType === 'percent' ? '%' : 'تومان'}
                </TableCell>
                <TableCell>
                  <Box display='flex' flexDirection='column' gap={0.5}>
                    {(coupon.targetPlans?.length ?? 0) > 0 && (
                      <Typography variant='caption' color='primary'>
                        طرح‌ها: {(coupon.targetPlans ?? []).join(', ')}
                      </Typography>
                    )}
                    {(coupon.targetDurations?.length ?? 0) > 0 && (
                      <Typography variant='caption' color='secondary'>
                        مدت: {(coupon.targetDurations ?? []).join(', ')} ماه
                      </Typography>
                    )}
                    {!coupon.targetPlans?.length &&
                      !coupon.targetDurations?.length && (
                        <Typography variant='caption'>همه پلن‌ها</Typography>
                      )}
                  </Box>
                </TableCell>
                <TableCell>
                  {coupon.usedCount} /{' '}
                  {coupon.maxUses === -1 ? '∞' : coupon.maxUses}
                </TableCell>
                <TableCell>
                  {coupon.expiresAt
                    ? new Date(coupon.expiresAt).toLocaleDateString('fa-IR')
                    : 'نامحدود'}
                </TableCell>
                <TableCell>
                  <Chip
                    label={coupon.isActive ? 'فعال' : 'غیرفعال'}
                    color={coupon.isActive ? 'success' : 'default'}
                    size='small'
                  />
                </TableCell>
                <TableCell>
                  <Button
                    color='error'
                    onClick={() => handleDelete(coupon._id)}
                  >
                    <DeleteIcon />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth='sm'
        fullWidth
      >
        <DialogTitle>ایجاد کوپن جدید</DialogTitle>
        <DialogContent>
          <Box
            component='form'
            mt={2}
            display='flex'
            flexDirection='column'
            gap={2}
          >
            <TextField
              fullWidth
              label='کد تخفیف (مثلا SUMMER1402)'
              {...formik.getFieldProps('code')}
              error={formik.touched.code && Boolean(formik.errors.code)}
              helperText={formik.touched.code && formik.errors.code}
            />
            <TextField
              fullWidth
              label='توضیحات'
              {...formik.getFieldProps('description')}
            />

            <Box display='flex' gap={2}>
              <FormControl fullWidth>
                <InputLabel>نوع تخفیف</InputLabel>
                <Select
                  {...formik.getFieldProps('discountType')}
                  label='نوع تخفیف'
                >
                  <MenuItem value='percent'>درصدی</MenuItem>
                  <MenuItem value='fixed'>مبلغ ثابت</MenuItem>
                </Select>
              </FormControl>
              <TextField
                fullWidth
                label='مقدار تخفیف'
                type='number'
                {...formik.getFieldProps('discountValue')}
              />
            </Box>

            <FormControl fullWidth>
              <InputLabel>طرح‌های مجاز (اختیاری)</InputLabel>
              <Select
                multiple
                {...formik.getFieldProps('targetPlans')}
                value={formik.values.targetPlans}
                onChange={(e) =>
                  formik.setFieldValue('targetPlans', e.target.value)
                }
                label='طرح‌های مجاز (اختیاری)'
                renderValue={(selected) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {selected.map((value) => (
                      <Chip key={value} label={value} size='small' />
                    ))}
                  </Box>
                )}
              >
                {plans.map((plan) => (
                  <MenuItem key={plan.id} value={plan.id}>
                    {plan.name} ({plan.id})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth>
              <InputLabel>مدت‌های مجاز (اختیاری)</InputLabel>
              <Select
                multiple
                {...formik.getFieldProps('targetDurations')}
                value={formik.values.targetDurations}
                onChange={(e) =>
                  formik.setFieldValue('targetDurations', e.target.value)
                }
                label='مدت‌های مجاز (اختیاری)'
                renderValue={(selected) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {selected.map((value) => (
                      <Chip key={value} label={`${value} ماهه`} size='small' />
                    ))}
                  </Box>
                )}
              >
                <MenuItem value={1}>1 ماهه</MenuItem>
                <MenuItem value={3}>3 ماهه</MenuItem>
                <MenuItem value={6}>6 ماهه</MenuItem>
                <MenuItem value={12}>12 ماهه</MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              label='حداکثر تعداد استفاده (منفی 1 برای نامحدود)'
              type='number'
              {...formik.getFieldProps('maxUses')}
            />
            <JalaliDatePicker
              label='تاریخ انقضا'
              value={formik.values.expiresAt}
              onChange={(val: string | Date | null) =>
                formik.setFieldValue('expiresAt', val)
              }
              error={
                formik.touched.expiresAt && Boolean(formik.errors.expiresAt)
              }
              helperText={formik.touched.expiresAt && formik.errors.expiresAt}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>لغو</Button>
          <Button
            onClick={() => formik.handleSubmit()}
            variant='contained'
            color='primary'
          >
            ایجاد
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDelete}
        title='حذف کوپن'
        message='آیا از حذف این کوپن مطمئن هستید؟'
        confirmText='حذف'
        type='error'
      />
    </Box>
  );
};

export default CouponsPage;
