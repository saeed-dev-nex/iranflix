import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  Tab,
  Tabs,
  Grid,
  Typography,
  CircularProgress,
  TextField,

} from "@mui/material";
import {
  CloudArrowUp,
  Image as ImageIcon,
  CheckCircle,
} from "@phosphor-icons/react";
import axios from "../config/axios";

import { notifyError } from '../utils/notify';

interface ImagePickerProps {
  value: string;
  onChange: (url: string) => void;
}

const ImagePicker: React.FC<ImagePickerProps> = ({ value, onChange }) => {
  const [tab, setTab] = useState(0);
  const [images, setImages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  useEffect(() => {
    if (tab === 1 && images.length === 0) {
      fetchImages();
    }
  }, [tab]);

  const fetchImages = async (cursor?: string) => {
    setLoading(true);
    try {
      const res = await axios.get(
        `/upload${cursor ? `?next_cursor=${cursor}` : ""}`
      );
      if (cursor) {
        setImages((prev) => [...prev, ...res.data.images]);
      } else {
        setImages(res.data.images);
      }
      setNextCursor(res.data.next_cursor);
    } catch (err) {
      notifyError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append("image", file);

    setUploading(true);
    try {
      const res = await axios.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      onChange(res.data.url);
      setTab(1); // Switch to library to show it (optional, or just refresh)
      fetchImages(); // Refresh library
    } catch (err) {
      notifyError(err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Box sx={{ border: "1px solid #ddd", borderRadius: 2, p: 2 }}>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth">
        <Tab icon={<CloudArrowUp size={24} />} label="آپلود تصویر" />
        <Tab icon={<ImageIcon size={24} />} label="انتخاب از گالری" />
      </Tabs>

      <Box sx={{ mt: 2 }}>
        {/* Tab 0: Upload */}
        {tab === 0 && (
          <Box
            display="flex"
            flexDirection="column"
            alignItems="center"
            gap={2}
            p={4}
            sx={{
              border: "2px dashed #ccc",
              borderRadius: 2,
              bgcolor: "#f9f9f9",
            }}
          >
            {value && (
              <Box mb={2} position="relative">
                <img
                  src={value}
                  alt='تصویر انتخاب‌شده'
                  style={{ maxHeight: 200, maxWidth: "100%", borderRadius: 8 }}
                />
                <Typography variant="caption" display="block" align="center">
                  تصویر فعلی
                </Typography>
              </Box>
            )}

            <Button
              variant="contained"
              component="label"
              startIcon={
                uploading ? (
                  <CircularProgress size={20} color="inherit" />
                ) : (
                  <CloudArrowUp size={24} />
                )
              }
              disabled={uploading}
            >
              {uploading ? "در حال آپلود..." : "انتخاب فایل و آپلود"}
              <input
                type="file"
                hidden
                accept="image/*"
                onChange={handleUpload}
              />
            </Button>

            <Typography variant="caption" color="textSecondary">
              فرمت‌های مجاز: JPG, PNG, WEBP
            </Typography>
          </Box>
        )}

        {/* Tab 1: Library */}
        {tab === 1 && (
          <Box>
            {loading && images.length === 0 ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : (
              <>
                <Grid
                  container
                  spacing={2}
                  sx={{ maxHeight: 400, overflowY: "auto" }}
                >
                  {images.map((img) => (
                    <Grid size={{ xs: 3, sm: 2 }} key={img.public_id}>
                      <Box
                        onClick={() => onChange(img.secure_url)}
                        sx={{
                          position: "relative",
                          cursor: "pointer",
                          border:
                            value === img.secure_url
                              ? "3px solid #1976d2"
                              : "1px solid #eee",
                          borderRadius: 2,
                          overflow: "hidden",
                          aspectRatio: "1/1",
                          "&:hover": { opacity: 0.8 },
                        }}
                      >
                        <img
                          src={img.secure_url}
                          alt='تصویر کتابخانه رسانه'
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                          }}
                        />
                        {value === img.secure_url && (
                          <Box
                            sx={{
                              position: "absolute",
                              top: 4,
                              right: 4,
                              bgcolor: "white",
                              color: "primary.main",
                            }}
                          >
                            <CheckCircle size={24} weight="fill" />
                          </Box>
                        )}
                      </Box>
                    </Grid>
                  ))}
                </Grid>
                {nextCursor && (
                  <Button
                    fullWidth
                    onClick={() => fetchImages(nextCursor)}
                    disabled={loading}
                    sx={{ mt: 2 }}
                  >
                    {loading ? "در حال بارگذاری..." : "بارگذاری بیشتر"}
                  </Button>
                )}
              </>
            )}
          </Box>
        )}
      </Box>

      {/* Manual URL Input Fallback */}
      <Box mt={2}>
        <TextField
          label="یا آدرس تصویر را وارد کنید"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          fullWidth
          size="small"
          dir="ltr"
        />
      </Box>
    </Box>
  );
};

export default ImagePicker;
