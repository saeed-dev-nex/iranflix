import React, { useState } from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  TextField,
  Box,
  Chip,
  Divider,
} from '@mui/material';
import { X } from '@phosphor-icons/react';
import type { FormikProps } from 'formik';

interface TagsCardProps {
  formik: FormikProps<any>;
}

const TagsCard: React.FC<TagsCardProps> = ({ formik }) => {
  const [tagInput, setTagInput] = useState('');

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      const newTags = tagInput
        .split(/،|,/)
        .map((t) => t.trim())
        .filter((t) => t);

      const currentTags = formik.values.tags || [];
      const uniqueTags = [...new Set([...currentTags, ...newTags])];

      formik.setFieldValue('tags', uniqueTags);
      setTagInput('');
    }
  };

  const handleDeleteTag = (tagToDelete: string) => {
    const currentTags = formik.values.tags || [];
    formik.setFieldValue(
      'tags',
      currentTags.filter((tag: string) => tag !== tagToDelete)
    );
  };

  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardHeader
        title='برچسب‌ها'
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
      />
      <Divider />
      <CardContent>
        <TextField
          fullWidth
          size='small'
          placeholder='افزودن برچسب جدید'
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={handleAddTag}
          helperText='با Enter جدا کنید'
        />
        <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {(formik.values.tags || []).map((tag: string, index: number) => (
            <Chip
              key={index}
              label={tag}
              onDelete={() => handleDeleteTag(tag)}
              deleteIcon={<X />}
              size='small'
            />
          ))}
        </Box>
      </CardContent>
    </Card>
  );
};

export default TagsCard;
