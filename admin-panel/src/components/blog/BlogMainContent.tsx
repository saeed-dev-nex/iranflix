import React from 'react';
import { Stack, TextField } from '@mui/material';
import type { FormikProps } from 'formik';
import RichTextEditor from './RichTextEditor';
import VideoSettingsCard from './VideoSettingsCard';

interface BlogMainContentProps {
  formik: FormikProps<any>;
}

const BlogMainContent: React.FC<BlogMainContentProps> = ({ formik }) => {
  return (
    <Stack spacing={3}>
      <TextField
        fullWidth
        placeholder='عنوان را وارد کنید'
        name='title'
        value={formik.values.title}
        onChange={formik.handleChange}
        error={formik.touched.title && Boolean(formik.errors.title)}
        helperText={formik.touched.title && (formik.errors.title as string)}
        sx={{
          '& .MuiInputBase-input': {
            fontSize: '1.5rem',
            fontWeight: 'bold',
            p: 2,
          },
          bgcolor: 'background.paper',
          '& .MuiOutlinedInput-root': {
            bgcolor: 'background', // Ensure white background
          },
        }}
      />

      <TextField
        fullWidth
        multiline
        rows={3}
        placeholder='خلاصه مقاله (Excerpt) - نمایش در کارت‌ها'
        name='excerpt'
        value={formik.values.excerpt}
        onChange={formik.handleChange}
        error={formik.touched.excerpt && Boolean(formik.errors.excerpt)}
        helperText={formik.touched.excerpt && (formik.errors.excerpt as string)}
        sx={{
          bgcolor: 'background.paper',
          '& .MuiOutlinedInput-root': {
            bgcolor: 'background.paper',
          },
        }}
      />

      <RichTextEditor
        value={formik.values.content}
        onChange={(content) => formik.setFieldValue('content', content)}
        placeholder='اینجا بنویسید...'
        error={formik.touched.content && Boolean(formik.errors.content)}
        helperText={
          (formik.touched.content && (formik.errors.content as string)) || ''
        }
      />

      <VideoSettingsCard formik={formik} />
    </Stack>
  );
};

export default BlogMainContent;
