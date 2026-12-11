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
} from "@mui/material";
import { UploadSimple } from "@phosphor-icons/react";
import axios from "../../config/axios";
import { useFormik } from "formik";
import * as yup from "yup";
import ConfirmModal from "./ConfirmModal";

import { notifyError } from '../../utils/notify';

interface Genre {
  _id: string;
  name: string;
  image?: string;
}

interface GenreModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  genre?: Genre | null;
}

const validationSchema = yup.object({
  name: yup.string().required("نام ژانر الزامی است"),
});

const GenreModal = ({ open, onClose, onSuccess, genre }: GenreModalProps) => {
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
    if (genre) {
      setImageUrl(genre.image || "");
    } else {
      setImageUrl("");
    }
  }, [genre, open]);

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
      name: genre ? genre.name : "",
    },
    enableReinitialize: true,
    validationSchema: validationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const data = { ...values, image: imageUrl };
        if (genre) {
          await axios.put(`/genres/${genre._id}`, data);
        } else {
          await axios.post("/genres", data);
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
      <DialogTitle>{genre ? "ویرایش ژانر" : "افزودن ژانر جدید"}</DialogTitle>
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
              label="نام ژانر"
              name="name"
              value={formik.values.name}
              onChange={formik.handleChange}
              error={formik.touched.name && Boolean(formik.errors.name)}
              helperText={formik.touched.name && formik.errors.name}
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

export default GenreModal;
