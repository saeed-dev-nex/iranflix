import React, { useState, useRef } from 'react';
import {
  Box,
  Button,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  Chip,
  Stack,
  LinearProgress,
  IconButton,
  Tooltip,
  Collapse,
} from '@mui/material';
import {
  UploadSimple,
  FileCode,
  CheckCircle,
  XCircle,
  Info,
  X,
  Download,
} from '@phosphor-icons/react';
import axios from '../../config/axios';
import ConfirmModal from '../shared/ConfirmModal';

interface BulkStreamLinksUploadProps {
  seriesId: string;
  seriesName?: string;
  onSuccess?: () => void;
}

interface ImportResult {
  success: boolean;
  message: string;
  data: {
    updatedCount: number;
    notFoundEpisodes: string[];
    errors: string[];
  };
}

const BulkStreamLinksUpload: React.FC<BulkStreamLinksUploadProps> = ({
  seriesId,
  seriesName,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [jsonData, setJsonData] = useState<object | null>(null);
  const [fileName, setFileName] = useState<string>('');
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
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.name.endsWith('.json')) {
      setConfirmModal({
        open: true,
        title: 'خطا',
        message: 'لطفاً یک فایل JSON انتخاب کنید.',
        type: 'error',
        onConfirm: () => setConfirmModal((prev) => ({ ...prev, open: false })),
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        setJsonData(parsed);
        setFileName(file.name);
        setResult(null); // Clear previous result
      } catch (error) {
        setConfirmModal({
          open: true,
          title: 'خطا',
          message: 'فایل JSON نامعتبر است. لطفاً ساختار فایل را بررسی کنید.',
          type: 'error',
          onConfirm: () =>
            setConfirmModal((prev) => ({ ...prev, open: false })),
        });
      }
    };
    reader.readAsText(file);
  };

  const handleUpload = async () => {
    if (!jsonData) return;

    setLoading(true);
    try {
      const response = await axios.post(
        `/series/${seriesId}/import-stream-links`,
        { streamLinksData: jsonData }
      );
      setResult(response.data);
      if (response.data.success && onSuccess) {
        onSuccess();
      }
    } catch (error: any) {
      const errorMsg =
        error.response?.data?.message || 'خطا در بارگذاری لینک‌های استریم';
      setResult({
        success: false,
        message: errorMsg,
        data: { updatedCount: 0, notFoundEpisodes: [], errors: [errorMsg] },
      });
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setJsonData(null);
    setFileName('');
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getSeasonEpisodeCount = () => {
    if (!jsonData) return { seasons: 0, episodes: 0 };
    let seasons = 0;
    let episodes = 0;
    for (const [, seasonEpisodes] of Object.entries(jsonData)) {
      seasons++;
      episodes += Object.keys(seasonEpisodes as object).length;
    }
    return { seasons, episodes };
  };

  const downloadSampleJson = () => {
    const sampleData = {
      season1: {
        episode1: {
          '480': 'https://example.com/s1e1-480p.mp4',
          '720': 'https://example.com/s1e1-720p.mp4',
          '1080': 'https://example.com/s1e1-1080p.mp4',
        },
        episode2: {
          '480': 'https://example.com/s1e2-480p.mp4',
          '720': 'https://example.com/s1e2-720p.mp4',
          '1080': 'https://example.com/s1e2-1080p.mp4',
        },
      },
      season2: {
        episode1: {
          '480': 'https://example.com/s2e1-480p.mp4',
          '720': 'https://example.com/s2e1-720p.mp4',
          '1080': 'https://example.com/s2e1-1080p.mp4',
        },
      },
    };

    const blob = new Blob([JSON.stringify(sampleData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-stream-links.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = getSeasonEpisodeCount();

  return (
    <Paper
      sx={{
        p: 3,
        bgcolor: 'background.paper',
        borderRadius: 2,
        border: '1px solid rgba(255,255,255,0.1)',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, gap: 1 }}>
        <FileCode size={24} weight='duotone' color='#00F0FF' />
        <Typography variant='h6' fontWeight='bold'>
          بارگذاری دسته‌ای لینک‌های استریم
        </Typography>
      </Box>

      <Typography variant='body2' color='text.secondary' sx={{ mb: 3 }}>
        با استفاده از این قابلیت می‌توانید تمام لینک‌های استریم فصل‌ها و قسمت‌ها
        را به صورت یکجا از طریق یک فایل JSON بارگذاری کنید.
      </Typography>

      {/* Sample Download */}
      <Button
        size='small'
        variant='text'
        startIcon={<Download size={18} />}
        onClick={downloadSampleJson}
        sx={{ mb: 2, color: 'info.main' }}
      >
        دانلود نمونه فایل JSON
      </Button>

      {/* File Input */}
      <input
        type='file'
        accept='.json,application/json'
        ref={fileInputRef}
        onChange={handleFileSelect}
        style={{ display: 'none' }}
        id='stream-links-json-input'
      />

      {!jsonData ? (
        <Box
          component='label'
          htmlFor='stream-links-json-input'
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            p: 4,
            border: '2px dashed rgba(0, 240, 255, 0.3)',
            borderRadius: 2,
            cursor: 'pointer',
            transition: 'all 0.3s ease',
            bgcolor: 'rgba(0, 240, 255, 0.02)',
            '&:hover': {
              borderColor: '#00F0FF',
              bgcolor: 'rgba(0, 240, 255, 0.05)',
            },
          }}
        >
          <UploadSimple size={48} color='#00F0FF' />
          <Typography variant='body1' sx={{ mt: 2 }}>
            فایل JSON را اینجا رها کنید یا کلیک کنید
          </Typography>
          <Typography variant='caption' color='text.secondary'>
            فقط فایل‌های .json پشتیبانی می‌شوند
          </Typography>
        </Box>
      ) : (
        <Box>
          {/* File Info */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              p: 2,
              bgcolor: 'rgba(0, 240, 255, 0.05)',
              borderRadius: 2,
              mb: 2,
            }}
          >
            <Stack direction='row' spacing={2} alignItems='center'>
              <FileCode size={32} color='#00F0FF' />
              <Box>
                <Typography variant='body1' fontWeight='bold'>
                  {fileName}
                </Typography>
                <Stack direction='row' spacing={1} sx={{ mt: 0.5 }}>
                  <Chip
                    size='small'
                    label={`${stats.seasons} فصل`}
                    color='primary'
                    variant='outlined'
                  />
                  <Chip
                    size='small'
                    label={`${stats.episodes} قسمت`}
                    color='secondary'
                    variant='outlined'
                  />
                </Stack>
              </Box>
            </Stack>
            <IconButton onClick={handleClear} size='small'>
              <X size={20} />
            </IconButton>
          </Box>

          {/* Upload Button */}
          <Button
            variant='contained'
            fullWidth
            onClick={handleUpload}
            disabled={loading}
            startIcon={
              loading ? <CircularProgress size={20} /> : <UploadSimple />
            }
            sx={{
              background: 'linear-gradient(45deg, #00F0FF, #7000FF)',
              py: 1.5,
            }}
          >
            {loading ? 'در حال پردازش...' : 'بارگذاری و ذخیره لینک‌ها'}
          </Button>

          {loading && (
            <LinearProgress sx={{ mt: 1, borderRadius: 1 }} color='secondary' />
          )}
        </Box>
      )}

      {/* Result */}
      {result && (
        <Box sx={{ mt: 3 }}>
          <Alert
            severity={result.success ? 'success' : 'error'}
            icon={
              result.success ? <CheckCircle size={24} /> : <XCircle size={24} />
            }
            sx={{ mb: 2 }}
          >
            {result.message}
          </Alert>

          {result.success && result.data.updatedCount > 0 && (
            <Typography variant='body2' color='success.main' sx={{ mb: 1 }}>
              ✓ {result.data.updatedCount} قسمت با موفقیت به‌روزرسانی شد
            </Typography>
          )}

          {/* Details toggle */}
          {(result.data.notFoundEpisodes.length > 0 ||
            result.data.errors.length > 0) && (
            <Box>
              <Button
                size='small'
                startIcon={<Info />}
                onClick={() => setShowDetails(!showDetails)}
                sx={{ mb: 1 }}
              >
                {showDetails ? 'مخفی کردن جزئیات' : 'نمایش جزئیات'}
              </Button>

              <Collapse in={showDetails}>
                {result.data.notFoundEpisodes.length > 0 && (
                  <Alert severity='warning' sx={{ mb: 1 }}>
                    <Typography
                      variant='body2'
                      fontWeight='bold'
                      sx={{ mb: 1 }}
                    >
                      قسمت‌های یافت نشده:
                    </Typography>
                    <Stack direction='row' flexWrap='wrap' gap={0.5}>
                      {result.data.notFoundEpisodes.map((ep, idx) => (
                        <Chip
                          key={idx}
                          label={ep}
                          size='small'
                          color='warning'
                          variant='outlined'
                        />
                      ))}
                    </Stack>
                  </Alert>
                )}

                {result.data.errors.length > 0 && (
                  <Alert severity='error'>
                    <Typography
                      variant='body2'
                      fontWeight='bold'
                      sx={{ mb: 1 }}
                    >
                      خطاها:
                    </Typography>
                    {result.data.errors.map((error, idx) => (
                      <Typography key={idx} variant='body2'>
                        • {error}
                      </Typography>
                    ))}
                  </Alert>
                )}
              </Collapse>
            </Box>
          )}
        </Box>
      )}

      {/* Help Text */}
      <Box
        sx={{ mt: 3, p: 2, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 1 }}
      >
        <Typography
          variant='caption'
          color='text.secondary'
          component='div'
          dir='ltr'
          sx={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}
        >
          {`فرمت فایل JSON:
{
  "season1": {
    "episode1": { "480": "url", "720": "url", "1080": "url" },
    "episode2": { "480": "url", "720": "url", "1080": "url" }
  },
  "season2": { ... }
}`}
        </Typography>
      </Box>

      <ConfirmModal
        open={confirmModal.open}
        onClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
      />
    </Paper>
  );
};

export default BulkStreamLinksUpload;
