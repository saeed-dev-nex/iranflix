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
  Grid,
  IconButton,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Divider,
  Switch,
  Tooltip,
} from '@mui/material';
import {
  Edit as EditIcon,
  Save as SaveIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import api from '../config/axios';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import RefreshButton from '../components/shared/RefreshButton';
import type { SubscriptionPlan, PlanContentAccess, PlanBonus } from '../types';

import { notifyError, toast } from '../utils/notify';

interface PlanFormValues {
  name: string;
  description: string;
  price: {
    monthly: number;
    quarterly: number;
    semiannual: number;
    annual: number;
  };
  constraints: {
    quality: string;
    concurrentStreams: number;
    maxPlaylists: number;
    maxItems: number;
    contentAccess: PlanContentAccess[];
    adsEnabled: boolean;
    downloadEnabled: boolean;
  };
  bonuses: PlanBonus[];
}

const PlansPage = () => {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [editPlan, setEditPlan] = useState<(Omit<SubscriptionPlan, 'constraints'> & { constraints: SubscriptionPlan['constraints'] & { contentAccess: PlanContentAccess[] } }) | null>(null);
  const [open, setOpen] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchPlans = async () => {
    try {
      const { data } = await api.get('/admin/plans');
      setPlans(data.data);
    } catch (err) {
      notifyError(err);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const handleEdit = (plan: SubscriptionPlan) => {
    // Normalize contentAccess to objects if strictly strings (legacy data support)
    const normalizedContentAccess = (plan.constraints.contentAccess || []).map(
      (c): PlanContentAccess => (typeof c === 'string' ? { value: c, label: c } : c)
    );

    setEditPlan({
      ...plan,
      constraints: {
        ...plan.constraints,
        contentAccess: normalizedContentAccess,
      },
    });
    setOpen(true);
  };

  // Active/inactive toggle. Deactivating hides the plan from the public
  // list and blocks new purchases; existing subscribers keep access.
  // Free is the system fallback and cannot be deactivated (the backend
  // rejects it too).
  const handleToggleActive = async (plan: SubscriptionPlan) => {
    const nextActive = !(plan.isActive ?? true);
    setTogglingId(plan.id);
    // Optimistic update, rolled back on failure.
    setPlans((prev) =>
      prev.map((p) => (p.id === plan.id ? { ...p, isActive: nextActive } : p))
    );
    try {
      await api.put(`/admin/plans/${plan.id}`, { isActive: nextActive });
      toast.success(
        nextActive
          ? `پلن ${plan.name} فعال شد`
          : `پلن ${plan.name} غیرفعال شد؛ مشترکان فعلی دسترسی خود را حفظ می‌کنند`
      );
    } catch (err) {
      setPlans((prev) =>
        prev.map((p) =>
          p.id === plan.id ? { ...p, isActive: plan.isActive } : p
        )
      );
      notifyError(err);
    } finally {
      setTogglingId(null);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setEditPlan(null);
  };

  const formik = useFormik<PlanFormValues>({
    initialValues: {
      name: editPlan?.name || '',
      description: editPlan?.description || '',
      price: {
        monthly: editPlan?.price?.monthly || 0,
        quarterly: editPlan?.price?.quarterly || 0,
        semiannual: editPlan?.price?.semiannual || 0,
        annual: editPlan?.price?.annual || 0,
      },
      constraints: {
        quality: editPlan?.constraints?.quality || '480p',
        concurrentStreams: editPlan?.constraints?.concurrentStreams || 1,
        maxPlaylists: editPlan?.constraints?.maxPlaylists || 2,
        maxItems: editPlan?.constraints?.maxItems || 50,
        contentAccess: editPlan?.constraints?.contentAccess || [], // Normalized in handleEdit
        adsEnabled: editPlan?.constraints?.adsEnabled ?? true,
        downloadEnabled: editPlan?.constraints?.downloadEnabled ?? false,
      },
      bonuses: editPlan?.bonuses || [],
    },
    enableReinitialize: true,
    validationSchema: Yup.object({
      name: Yup.string().required('نام پلن الزامی است'),
      price: Yup.object({
        monthly: Yup.number().required(),
      }),
    }),
    onSubmit: async (values) => {
      try {
        if (!editPlan) return;
        await api.put(`/admin/plans/${editPlan.id}`, values);
        fetchPlans();
        handleClose();
      } catch (err) {
        notifyError(err);
      }
    },
  });

  return (
    <Box p={3}>
      <Box display='flex' alignItems='center' gap={2} mb={2}>
        <Typography variant='h4'>مدیریت پلن‌های اشتراک</Typography>
        <RefreshButton onClick={fetchPlans} />
      </Box>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>نام پلن</TableCell>
              <TableCell>قیمت ماهانه (تومان)</TableCell>
              <TableCell>کیفیت</TableCell>
              <TableCell>همزمان</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {plans.map((plan) => {
              const isActive = plan.isActive ?? true;
              const isFree = plan.id === 'Free';
              return (
              <TableRow
                key={plan._id}
                sx={isActive ? undefined : { opacity: 0.55 }}
              >
                <TableCell>
                  <Chip
                    label={plan.name}
                    color={isActive ? 'primary' : 'default'}
                    variant='outlined'
                  />
                </TableCell>
                <TableCell>{plan.price.monthly.toLocaleString()} T</TableCell>
                <TableCell>{plan.constraints.quality}</TableCell>
                <TableCell>{plan.constraints.concurrentStreams}</TableCell>
                <TableCell>
                  <Box display='flex' alignItems='center' gap={1}>
                    <Tooltip
                      title={
                        isFree
                          ? 'پلن رایگان پلن پیش‌فرض سیستم است و قابل غیرفعال‌سازی نیست'
                          : isActive
                            ? 'غیرفعال‌کردن: از لیست عمومی و خرید حذف می‌شود؛ مشترکان فعلی دسترسی را حفظ می‌کنند'
                            : 'فعال‌کردن پلن'
                      }
                    >
                      <span>
                        <Switch
                          checked={isActive}
                          disabled={isFree || togglingId === plan.id}
                          onChange={() => handleToggleActive(plan)}
                          inputProps={{
                            'aria-label': `وضعیت فعال بودن پلن ${plan.name}`,
                          }}
                        />
                      </span>
                    </Tooltip>
                    <Chip
                      size='small'
                      label={isActive ? 'فعال' : 'غیرفعال'}
                      color={isActive ? 'success' : 'default'}
                      variant={isActive ? 'filled' : 'outlined'}
                    />
                  </Box>
                </TableCell>
                <TableCell>
                  <Button
                    startIcon={<EditIcon />}
                    onClick={() => handleEdit(plan)}
                  >
                    ویرایش
                  </Button>
                </TableCell>
              </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} maxWidth='md' fullWidth>
        <DialogTitle>ویرایش پلن {editPlan?.name}</DialogTitle>
        <DialogContent dividers>
          <Box component='form' mt={1}>
            <Grid container spacing={3}>
              {/* General Info */}
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  fullWidth
                  label='نام پلن'
                  {...formik.getFieldProps('name')}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  fullWidth
                  label='توضیحات'
                  {...formik.getFieldProps('description')}
                />
              </Grid>

              {/* Pricing */}
              <Grid size={{ xs: 12 }}>
                <Typography variant='h6' gutterBottom>
                  قیمت‌گذاری (تومان)
                </Typography>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 6, md: 3 }}>
                    <TextField
                      fullWidth
                      label='ماهانه'
                      type='number'
                      {...formik.getFieldProps('price.monthly')}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, md: 3 }}>
                    <TextField
                      fullWidth
                      label='سه‌ماهه'
                      type='number'
                      {...formik.getFieldProps('price.quarterly')}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, md: 3 }}>
                    <TextField
                      fullWidth
                      label='شش‌ماهه'
                      type='number'
                      {...formik.getFieldProps('price.semiannual')}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, md: 3 }}>
                    <TextField
                      fullWidth
                      label='سالانه'
                      type='number'
                      {...formik.getFieldProps('price.annual')}
                    />
                  </Grid>
                </Grid>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Divider />
              </Grid>

              {/* Constraints */}
              <Grid size={{ xs: 12 }}>
                <Typography variant='h6' gutterBottom>
                  محدودیت‌ها و ویژگی‌ها
                </Typography>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <FormControl fullWidth>
                      <InputLabel>کیفیت پخش</InputLabel>
                      <Select
                        label='کیفیت پخش'
                        {...formik.getFieldProps('constraints.quality')}
                      >
                        <MenuItem value='480p'>480p</MenuItem>
                        <MenuItem value='720p'>720p</MenuItem>
                        <MenuItem value='1080p'>1080p</MenuItem>
                        <MenuItem value='4k_hdr'>4K HDR</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField
                      fullWidth
                      label='تعداد کاربر همزمان'
                      type='number'
                      {...formik.getFieldProps('constraints.concurrentStreams')}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField
                      fullWidth
                      label='حداکثر لیست پخش (-1 نامحدود)'
                      type='number'
                      {...formik.getFieldProps('constraints.maxPlaylists')}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField
                      fullWidth
                      label='ظرفیت کتابخانه (-1 نامحدود)'
                      type='number'
                      {...formik.getFieldProps('constraints.maxItems')}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          {...formik.getFieldProps('constraints.adsEnabled')}
                          checked={formik.values.constraints.adsEnabled}
                        />
                      }
                      label='نمایش تبلیغات'
                    />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          {...formik.getFieldProps(
                            'constraints.downloadEnabled'
                          )}
                          checked={formik.values.constraints.downloadEnabled}
                        />
                      }
                      label='قابلیت دانلود'
                    />
                  </Grid>
                </Grid>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Divider />
              </Grid>

              {/* Content Access (Dynamic List) */}
              <Grid size={{ xs: 12 }}>
                <Box
                  display='flex'
                  justifyContent='space-between'
                  alignItems='center'
                  mb={1}
                >
                  <Typography variant='h6'>
                    سطح دسترسی (Content Access)
                  </Typography>
                  <Button
                    startIcon={<AddIcon />}
                    variant='outlined'
                    size='small'
                    onClick={() => {
                      const newAccess = [
                        ...(formik.values.constraints.contentAccess || []),
                        { value: '', label: '' },
                      ];
                      formik.setFieldValue(
                        'constraints.contentAccess',
                        newAccess
                      );
                    }}
                  >
                    افزودن
                  </Button>
                </Box>
                {formik.values.constraints.contentAccess?.map((item, index) => (
                  <Box
                    key={index}
                    display='flex'
                    gap={2}
                    mb={1}
                    alignItems='center'
                  >
                    <TextField
                      label='مقدار (Value)'
                      size='small'
                      fullWidth
                      value={item.value}
                      onChange={(e) =>
                        formik.setFieldValue(
                          `constraints.contentAccess[${index}].value`,
                          e.target.value
                        )
                      }
                    />
                    <TextField
                      label='عنوان نمایشی (Label)'
                      size='small'
                      fullWidth
                      value={item.label}
                      onChange={(e) =>
                        formik.setFieldValue(
                          `constraints.contentAccess[${index}].label`,
                          e.target.value
                        )
                      }
                    />
                    <IconButton aria-label='حذف'
                      color='error'
                      onClick={() => {
                        const newAccess = [
                          ...formik.values.constraints.contentAccess,
                        ];
                        newAccess.splice(index, 1);
                        formik.setFieldValue(
                          'constraints.contentAccess',
                          newAccess
                        );
                      }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                ))}
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Divider />
              </Grid>

              {/* Bonuses */}
              <Grid size={{ xs: 12 }}>
                <Typography variant='h6' gutterBottom>
                  جوایز و بونوس‌ها
                </Typography>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      fullWidth
                      label='هدیه خرید ۶ ماهه (ماه)'
                      type='number'
                      value={
                                        formik.values.bonuses?.find(
                          (b) => b.purchaseDuration === 6
                        )?.rewardMonths || 0
                      }
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                                        let newBonuses = [...(formik.values.bonuses || [])];
                        const idx = newBonuses.findIndex(
                          (b) => b.purchaseDuration === 6
                        );
                        if (idx > -1) {
                          if (val > 0) newBonuses[idx].rewardMonths = val;
                          else newBonuses.splice(idx, 1);
                        } else if (val > 0) {
                          newBonuses.push({
                            purchaseDuration: 6,
                            rewardMonths: val,
                          });
                        }
                        formik.setFieldValue('bonuses', newBonuses);
                      }}
                    />
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      fullWidth
                      label='هدیه خرید ۱۲ ماهه (ماه)'
                      type='number'
                      value={
                                        formik.values.bonuses?.find(
                          (b) => b.purchaseDuration === 12
                        )?.rewardMonths || 0
                      }
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                                        let newBonuses = [...(formik.values.bonuses || [])];
                        const idx = newBonuses.findIndex(
                          (b) => b.purchaseDuration === 12
                        );
                        if (idx > -1) {
                          if (val > 0) newBonuses[idx].rewardMonths = val;
                          else newBonuses.splice(idx, 1);
                        } else if (val > 0) {
                          newBonuses.push({
                            purchaseDuration: 12,
                            rewardMonths: val,
                          });
                        }
                        formik.setFieldValue('bonuses', newBonuses);
                      }}
                    />
                  </Grid>
                </Grid>
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>لغو</Button>
          <Button
            onClick={() => formik.handleSubmit()}
            variant='contained'
            color='primary'
            startIcon={<SaveIcon />}
          >
            ذخیره
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PlansPage;
