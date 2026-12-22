import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  CircularProgress,
  Box,
  InputAdornment,
} from '@mui/material';
import axios from '../../config/axios';
import AITranslateButton from './AITranslateButton';
import ImageUpload from './ImageUpload';
import { useFormik } from 'formik';
import * as yup from 'yup';
import ConfirmModal from './ConfirmModal';
import PersonBioSearchDialog, {
  type PersonBioResult,
} from './PersonBioSearchDialog';
import { MagnifyingGlass } from '@phosphor-icons/react';
import type { Actor } from '../../types/person';

import { notifyError, toast } from '../../utils/notify';

interface CreateActorModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  actor?: Actor | null;
}

const validationSchema = yup.object({
  name: yup.string().required('نام الزامی است'),
  original_name: yup.string(),
  biography: yup.string(),
  profile_path: yup.string(),
});

const CreateActorModal = ({
  open,
  onClose,
  onSuccess,
  actor,
}: CreateActorModalProps) => {
  const [loading, setLoading] = useState(false);
  const [bioSearchOpen, setBioSearchOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  // handleTranslate removed

  const formik = useFormik({
    initialValues: {
      name: actor?.name || actor?.original_name || '',
      original_name: actor?.original_name || actor?.name || '',
      biography: actor?.biography || '',
      profile_path: actor?.profile_path || '',
    },
    enableReinitialize: true,
    validationSchema: validationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        if (actor) {
          await axios.put(`/persons/${actor._id}`, values);
        } else {
          await axios.post('/persons', values);
        }
        onSuccess();
        onClose();
        formik.resetForm();
      } catch (error) {
        notifyError(error);
        setConfirmModal({
          open: true,
          title: 'خطا',
          message: 'خطا در ایجاد بازیگر',
          type: 'error',
          onConfirm: () =>
            setConfirmModal((prev) => ({ ...prev, open: false })),
        });
      } finally {
        setLoading(false);
      }
    },
  });

  const applyPersonBio = (person: PersonBioResult) => {
    const fill = () => {
      if (person.biography) {
        formik.setFieldValue('biography', person.biography);
      }
      if (person.profileUrl) {
        formik.setFieldValue('profile_path', person.profileUrl);
      }
      if (!formik.values.original_name && person.originalName) {
        formik.setFieldValue('original_name', person.originalName);
      }
      if (person.generated) {
        toast(
          'بیوگرافی با هوش مصنوعی از اطلاعات موجود نوشته شد؛ قبل از ذخیره بازبینی کنید',
          { icon: '⚠️' }
        );
      } else if (person.warning === 'ai_failed') {
        toast(
          person.biography
            ? 'ترجمه هوش مصنوعی ناموفق بود؛ بیوگرافی انگلیسی قرار گرفت'
            : 'بیوگرافی پیدا نشد؛ فقط عکس قرار گرفت',
          { icon: '⚠️' }
        );
      } else {
        toast.success('بیوگرافی و عکس در فرم قرار گرفت؛ قبل از ذخیره بازبینی کنید');
      }
    };
    if (formik.values.biography.trim()) {
      setConfirmModal({
        open: true,
        title: 'جایگزینی بیوگرافی',
        message:
          'بیوگرافی فعلی با نتیجه جستجو جایگزین شود؟ تا ذخیره نکنید چیزی در دیتابیس عوض نمی‌شود.',
        type: 'warning',
        onConfirm: () => {
          setConfirmModal((prev) => ({ ...prev, open: false }));
          fill();
        },
      });
    } else {
      fill();
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth='sm' fullWidth>
      <DialogTitle>
        {actor ? 'ویرایش بازیگر' : 'افزودن بازیگر جدید'}
      </DialogTitle>
      <form onSubmit={formik.handleSubmit}>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              fullWidth
              label='نام (فارسی)'
              name='name'
              value={formik.values.name}
              onChange={formik.handleChange}
              error={formik.touched.name && Boolean(formik.errors.name)}
              helperText={formik.touched.name && formik.errors.name}
              InputProps={{
                endAdornment: (
                  <InputAdornment position='end'>
                    <AITranslateButton
                      text={formik.values.original_name || formik.values.name}
                      onTranslate={(text) => formik.setFieldValue('name', text)}
                      tooltip='ترجمه نام به فارسی'
                      edge='end'
                    />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              fullWidth
              label='نام اصلی (انگلیسی)'
              name='original_name'
              value={formik.values.original_name}
              onChange={formik.handleChange}
            />
            <Button
              variant='outlined'
              startIcon={<MagnifyingGlass weight='bold' />}
              onClick={() => setBioSearchOpen(true)}
              disabled={
                !formik.values.original_name.trim() &&
                !formik.values.name.trim()
              }
            >
              جستجوی بیوگرافی و عکس
            </Button>
            <ImageUpload
              label='تصویر بازیگر'
              value={formik.values.profile_path}
              onChange={(url) => formik.setFieldValue('profile_path', url)}
            />
            <TextField
              fullWidth
              multiline
              rows={4}
              label='بیوگرافی'
              name='biography'
              value={formik.values.biography}
              onChange={formik.handleChange}
              InputProps={{
                endAdornment: (
                  <InputAdornment position='end'>
                    <AITranslateButton
                      text={formik.values.biography}
                      onTranslate={(text) =>
                        formik.setFieldValue('biography', text)
                      }
                      tooltip='ترجمه بیوگرافی به فارسی'
                      edge='end'
                    />
                  </InputAdornment>
                ),
              }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} color='inherit'>
            انصراف
          </Button>
          <Button type='submit' variant='contained' disabled={loading}>
            {loading ? <CircularProgress size={24} /> : 'ذخیره'}
          </Button>
        </DialogActions>
      </form>

      <PersonBioSearchDialog
        open={bioSearchOpen}
        initialName={formik.values.original_name || formik.values.name}
        onClose={() => setBioSearchOpen(false)}
        onSelect={applyPersonBio}
      />

      <ConfirmModal
        open={confirmModal.open}
        onClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
      />
    </Dialog>
  );
};

export default CreateActorModal;
