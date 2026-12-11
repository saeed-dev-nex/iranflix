import React, { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  CircularProgress,
  MenuItem,
} from "@mui/material";
import axios from "../../config/axios";

import { toast } from '../../utils/notify';

interface CreatePostModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const CreatePostModal = ({
  open,
  onClose,
  onSuccess,
}: CreatePostModalProps) => {
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    category: "news",
    image: "",
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      await axios.post("/blog", formData);
      onSuccess();
      onClose();
      setFormData({ title: "", content: "", category: "news", image: "" });
      toast.success("پست با موفقیت ایجاد شد");
    } catch (error) {
      toast.error("خطا در ایجاد پست");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>نوشتن پست جدید</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          margin="dense"
          label="عنوان"
          name="title"
          fullWidth
          variant="outlined"
          value={formData.title}
          onChange={handleChange}
          sx={{ mb: 2 }}
        />
        <TextField
          select
          margin="dense"
          label="دسته‌بندی"
          name="category"
          fullWidth
          variant="outlined"
          value={formData.category}
          onChange={handleChange}
          sx={{ mb: 2 }}
        >
          <MenuItem value="news">اخبار</MenuItem>
          <MenuItem value="article">مقاله</MenuItem>
          <MenuItem value="review">نقد و بررسی</MenuItem>
        </TextField>
        <TextField
          margin="dense"
          label="لینک تصویر"
          name="image"
          fullWidth
          variant="outlined"
          value={formData.image}
          onChange={handleChange}
          sx={{ mb: 2 }}
        />
        <TextField
          margin="dense"
          label="محتوا"
          name="content"
          fullWidth
          multiline
          rows={4}
          variant="outlined"
          value={formData.content}
          onChange={handleChange}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          لغو
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={loading}
          sx={{ background: "linear-gradient(45deg, #00F0FF, #7000FF)" }}
        >
          {loading ? <CircularProgress size={24} color="inherit" /> : "انتشار"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CreatePostModal;
