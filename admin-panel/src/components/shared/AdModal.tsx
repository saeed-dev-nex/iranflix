import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  CircularProgress,
  Box,
  Avatar,
  IconButton,
  FormControlLabel,
  Switch,
} from "@mui/material";
import { UploadSimple } from "@phosphor-icons/react";
import axios from "../../config/axios";
import { useFormik } from "formik";
import * as yup from "yup";
import ConfirmModal from "./ConfirmModal";

import { notifyError } from '../../utils/notify';

interface Ad {
  _id: string;
  title: string;
  image: string;
  link: string;
  isActive: boolean;
  position: number;
}

interface AdModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  ad?: Ad | null;
}

const validationSchema = yup.object({
  title: yup.string().required("عنوان تبلیغ الزامی است"),
  link: yup.string().url("لینک معتبر نیست").required("لینک تبلیغ الزامی است"),
  position: yup.number().required("موقعیت الزامی است"),
});

const AdModal = ({ open, onClose, onSuccess, ad }: AdModalProps) => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState("");

  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: "",
    message: "",
    type: "warning" as "warning" | "error" | "info" | "success",
    onConfirm: () => {},
  });

  useEffect(() => {
    if (ad) {
      setImageUrl(ad.image || "");
    } else {
      setImageUrl("");
    }
  }, [ad, open]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const formData = new FormData();
      formData.append("image", file);

      setUploading(true);
      try {
        const res = await axios.post("/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setImageUrl(res.data.url);
      } catch (error) {
        notifyError(error);
        setConfirmModal({
          open: true,
          title: "خطا",
          message: "خطا در آپلود تصویر",
          type: "error",
          onConfirm: () =>
            setConfirmModal((prev) => ({ ...prev, open: false })),
        });
      } finally {
        setUploading(false);
      }
    }
  };

  const formik = useFormik({
    initialValues: {
      title: ad ? ad.title : "",
      link: ad ? ad.link : "",
      position: ad ? ad.position : 0,
      isActive: ad ? ad.isActive : true,
    },
    enableReinitialize: true,
    validationSchema: validationSchema,
    onSubmit: async (values) => {
      if (!imageUrl) {
        setConfirmModal({
          open: true,
          title: "خطا",
          message: "لطفا یک تصویر انتخاب کنید",
          type: "error",
          onConfirm: () =>
            setConfirmModal((prev) => ({ ...prev, open: false })),
        });
        return;
      }

      setLoading(true);
      try {
        const data = { ...values, image: imageUrl };
        if (ad) {
          await axios.put(`/ads/${ad._id}`, data);
        } else {
          await axios.post("/ads", data);
        }
        onSuccess();
        onClose();
        formik.resetForm();
        setImageUrl("");
      } catch (error) {
        notifyError(error);
        setConfirmModal({
          open: true,
          title: "خطا",
          message: "خطا در ذخیره سازی",
          type: "error",
          onConfirm: () =>
            setConfirmModal((prev) => ({ ...prev, open: false })),
        });
      } finally {
        setLoading(false);
      }
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{ad ? "ویرایش تبلیغ" : "افزودن تبلیغ جدید"}</DialogTitle>
      <form onSubmit={formik.handleSubmit}>
        <DialogContent>
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: 3,
              alignItems: "center",
            }}
          >
            <Box sx={{ position: "relative" }}>
              <Avatar
                src={imageUrl}
                sx={{ width: 100, height: 100, mb: 2 }}
                variant="rounded"
              />
              <IconButton
                component="label"
                sx={{
                  position: "absolute",
                  bottom: 16,
                  right: -8,
                  bgcolor: "primary.main",
                  color: "white",
                  "&:hover": { bgcolor: "primary.dark" },
                }}
              >
                <input
                  hidden
                  accept="image/*"
                  type="file"
                  onChange={handleUpload}
                />
                {uploading ? (
                  <CircularProgress size={20} color="inherit" />
                ) : (
                  <UploadSimple />
                )}
              </IconButton>
            </Box>

            <TextField
              fullWidth
              label="عنوان"
              name="title"
              value={formik.values.title}
              onChange={formik.handleChange}
              error={formik.touched.title && Boolean(formik.errors.title)}
              helperText={formik.touched.title && formik.errors.title}
            />

            <TextField
              fullWidth
              label="لینک"
              name="link"
              value={formik.values.link}
              onChange={formik.handleChange}
              error={formik.touched.link && Boolean(formik.errors.link)}
              helperText={formik.touched.link && formik.errors.link}
            />

            <TextField
              fullWidth
              label="موقعیت (اولویت نمایش)"
              name="position"
              type="number"
              value={formik.values.position}
              onChange={formik.handleChange}
              error={formik.touched.position && Boolean(formik.errors.position)}
              helperText={formik.touched.position && formik.errors.position}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={formik.values.isActive}
                  onChange={formik.handleChange}
                  name="isActive"
                />
              }
              label="فعال"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} color="inherit">
            انصراف
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={loading || uploading}
          >
            {loading ? <CircularProgress size={24} /> : "ذخیره"}
          </Button>
        </DialogActions>
      </form>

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

export default AdModal;
