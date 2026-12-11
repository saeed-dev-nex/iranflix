import React, { useState } from 'react';
import { IconButton, Tooltip, CircularProgress } from '@mui/material';
import { Translate } from '@phosphor-icons/react';
import axios from '../../config/axios';

import { toast } from '../../utils/notify';

interface AITranslateButtonProps {
  text: string;
  onTranslate: (text: string) => void;
  tooltip?: string;
  edge?: 'start' | 'end' | false;
}

const AITranslateButton: React.FC<AITranslateButtonProps> = ({
  text,
  onTranslate,
  tooltip = 'ترجمه با هوش مصنوعی',
  edge = false,
}) => {
  const [loading, setLoading] = useState(false);

  const handleTranslate = async () => {
    if (!text) return;
    setLoading(true);
    try {
      const res = await axios.post('/admin/translate', { text });
      if (res.data.success) {
        onTranslate(res.data.data.translatedText);
      }
    } catch (err) {
      toast.error('خطا در ترجمه');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Tooltip title={tooltip}>
      <span>
        <IconButton
          onClick={handleTranslate}
          disabled={loading || !text}
          edge={edge}
          size='small'
        >
          {loading ? <CircularProgress size={18} /> : <Translate />}
        </IconButton>
      </span>
    </Tooltip>
  );
};

export default AITranslateButton;
