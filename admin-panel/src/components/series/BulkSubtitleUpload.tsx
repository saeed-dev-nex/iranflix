import React, { useState, useRef } from 'react';
import {
  Box,
  Button,
  Typography,
  Alert,
  CircularProgress,
  Chip,
  IconButton,
  Collapse,
} from '@mui/material';
import {
  UploadSimple,
  FileText,
  CheckCircle,
  XCircle,
  X,
} from '@phosphor-icons/react';
import axios from '../../config/axios';
import ConfirmModal from '../shared/ConfirmModal';

interface BulkSubtitleUploadProps {
  seriesId: string;
  seasonNumber: number;
}

interface UploadResult {
  filename: string;
  status: 'success' | 'skipped' | 'error';
  episode?: number;
  quality?: string;
  reason?: string;
  error?: string;
}

const BulkSubtitleUpload: React.FC<BulkSubtitleUploadProps> = ({
  seriesId,
  seasonNumber,
}) => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UploadResult[] | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [showDetails, setShowDetails] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    type: 'warning' as 'warning' | 'error' | 'info' | 'success',
    onConfirm: () => {},
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = event.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    const fileList = Array.from(selectedFiles);
    // Validate extensions
    const validFiles = fileList.filter((file) =>
      /\.(srt|vtt|ass)$/i.test(file.name)
    );

    if (validFiles.length < fileList.length) {
      // Optionally warn
    }

    setFiles(validFiles);
    setResult(null);
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setLoading(true);
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('subtitles', file);
    });
    formData.append('language', 'fa'); // Default to persian

    try {
      const response = await axios.post(
        `/subtitles/series/${seriesId}/season/${seasonNumber}/bulk-upload`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      setResult(response.data.data);
      setFiles([]); // Clear selection on success
    } catch (error: any) {
      setConfirmModal({
        open: true,
        title: 'خطا',
        message: error.response?.data?.message || 'خطا در آپلود زیرنویس‌ها',
        type: 'error',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setFiles([]);
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <Box
      sx={{
        mt: 2,
        mb: 2,
        p: 2,
        border: '1px dashed rgba(255,255,255,0.1)',
        borderRadius: 2,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, gap: 1 }}>
        <FileText size={24} weight='duotone' color='#00F0FF' />
        <Typography variant='subtitle1' fontWeight='bold'>
          آپلود گروهی زیرنویس (فصل {seasonNumber})
        </Typography>
      </Box>

      <input
        type='file'
        accept='.srt,.vtt,.ass'
        multiple
        ref={fileInputRef}
        onChange={handleFileSelect}
        style={{ display: 'none' }}
        id={`subtitle-upload-season-${seasonNumber}`}
      />

      {files.length === 0 ? (
        <Box
          component='label'
          htmlFor={`subtitle-upload-season-${seasonNumber}`}
          sx={{
            display: 'block',
            textAlign: 'center',
            p: 3,
            cursor: 'pointer',
            bgcolor: 'rgba(0,0,0,0.2)',
            borderRadius: 1,
            '&:hover': { bgcolor: 'rgba(0,0,0,0.3)' },
          }}
        >
          <UploadSimple size={32} style={{ marginBottom: 8 }} />
          <Typography>برای انتخاب فایل‌های زیرنویس کلیک کنید</Typography>
          <Typography variant='caption' color='text.secondary'>
            S01E01.1080p.srt, S01E01.720p.srt, ...
          </Typography>
        </Box>
      ) : (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography>{files.length} فایل انتخاب شده</Typography>
            <IconButton size='small' onClick={handleClear}>
              <X />
            </IconButton>
          </Box>
          <Button
            variant='contained'
            fullWidth
            onClick={handleUpload}
            disabled={loading}
            startIcon={loading && <CircularProgress size={20} />}
          >
            {loading ? 'در حال آپلود...' : 'آپلود و پردازش'}
          </Button>
        </Box>
      )}

      {/* Results Display */}
      {result && (
        <Box sx={{ mt: 2 }}>
          <Alert severity='info' sx={{ mb: 1 }}>
            {result.filter((r) => r.status === 'success').length} فایل با موفقیت
            اضافه شد.
          </Alert>
          <Button size='small' onClick={() => setShowDetails(!showDetails)}>
            {showDetails ? 'مخفی کردن جزئیات' : 'نمایش جزئیات'}
          </Button>
          <Collapse in={showDetails}>
            <Box sx={{ maxHeight: 200, overflowY: 'auto', mt: 1 }}>
              {result.map((r, i) => (
                <Box
                  key={i}
                  sx={{ display: 'flex', gap: 1, fontSize: '0.8rem', mb: 0.5 }}
                >
                  <Box
                    sx={{
                      color:
                        r.status === 'success' ? 'success.main' : 'error.main',
                    }}
                  >
                    {r.status === 'success' ? <CheckCircle /> : <XCircle />}
                  </Box>
                  <Typography variant='caption' noWrap sx={{ flex: 1 }}>
                    {r.filename}
                  </Typography>
                  {r.status === 'success' && (
                    <Chip
                      label={`E${r.episode} ${r.quality}`}
                      size='small'
                      variant='outlined'
                    />
                  )}
                  {r.status !== 'success' && (
                    <Typography variant='caption' color='error'>
                      {r.reason || r.error}
                    </Typography>
                  )}
                </Box>
              ))}
            </Box>
          </Collapse>
        </Box>
      )}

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

export default BulkSubtitleUpload;
