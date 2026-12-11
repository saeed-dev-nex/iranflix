import React, { useState, useMemo, useRef, useCallback } from 'react';
import ReactQuill, { Quill } from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import BlotFormatter from 'quill-blot-formatter';
import {
  Box,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
} from '@mui/material';
import ImageUpload from '../shared/ImageUpload';

// Register modules
try {
  Quill.register('modules/blotFormatter', BlotFormatter);
} catch (e) {
  // Ignore if already registered
}

interface RichTextEditorProps {
  value: string;
  onChange: (content: string) => void;
  placeholder?: string;
  error?: boolean;
  helperText?: string;
}

const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder,
  error,
  helperText,
}) => {
  const quillRef = useRef<InstanceType<typeof ReactQuill>>(null);

  // Dialog States
  const [editorImageDialog, setEditorImageDialog] = useState(false);
  const [editorRange, setEditorRange] = useState<number | null>(null);
  const [tableDialog, setTableDialog] = useState(false);
  const [tableRows, setTableRows] = useState(2);
  const [tableCols, setTableCols] = useState(2);

  // Handlers
  const imageHandler = useCallback(() => {
    const quill = quillRef.current?.getEditor();
    if (quill) {
      const range = quill.getSelection();
      setEditorRange(range ? range.index : 0);
      setEditorImageDialog(true);
    }
  }, []);

  const handleEditorImageSave = (url: string) => {
    if (url && editorRange !== null) {
      const quill = quillRef.current?.getEditor();
      if (quill) {
        quill.insertEmbed(editorRange, 'image', url);
        setEditorImageDialog(false);
      }
    }
  };

  const tableHandler = useCallback(() => {
    setTableDialog(true);
  }, []);

  const handleTableInsert = () => {
    const quill = quillRef.current?.getEditor();
    if (quill) {
      const range = quill.getSelection();
      const cursorIndex = range ? range.index : 0;

      const tableModule = quill.getModule('table');
      // @ts-ignore
      if (tableModule && typeof tableModule.insertTable === 'function') {
        // @ts-ignore
        tableModule.insertTable(tableRows, tableCols);
      } else {
        let tableHtml =
          '<table style="width:100%; border-collapse: collapse; border: 1px solid #ccc;"><tbody>';
        for (let i = 0; i < tableRows; i++) {
          tableHtml += '<tr>';
          for (let j = 0; j < tableCols; j++) {
            tableHtml +=
              '<td style="border: 1px solid #ccc; padding: 5px;">Example</td>';
          }
          tableHtml += '</tr>';
        }
        tableHtml += '</tbody></table>';
        quill.clipboard.dangerouslyPasteHTML(cursorIndex, tableHtml);
      }
      setTableDialog(false);
    }
  };

  const modules = useMemo(
    () => ({
      blotFormatter: {},
      toolbar: {
        container: [
          [{ header: [1, 2, 3, 4, 5, 6, false] }],
          ['bold', 'italic', 'underline', 'strike', 'blockquote'],
          [
            { list: 'ordered' },
            { list: 'bullet' },
            { indent: '-1' },
            { indent: '+1' },
          ],
          ['link', 'image', 'video'],
          [{ direction: 'rtl' }],
          [{ align: [] }],
          ['clean'],
          ['table'],
        ],
        handlers: {
          image: imageHandler,
          table: tableHandler,
        },
      },
      table: true,
    }),
    [imageHandler, tableHandler]
  );

  const formats = [
    'header',
    'bold',
    'italic',
    'underline',
    'strike',
    'blockquote',
    'list',
    'indent',
    'link',
    'image',
    'video',
    'direction',
    'align',
    'table',
  ];

  return (
    <>
      <Paper
        elevation={0}
        sx={{
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: error ? 'error.main' : 'divider',
          borderRadius: 2,
          overflow: 'hidden',
          '& .ql-container': {
            minHeight: '400px',
            fontSize: '1.1rem',
            border: 'none',
          },
          '& .ql-toolbar': {
            border: 'none',
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: 'action.hover',
          },
          '& .ql-editor': {
            direction: 'rtl',
            textAlign: 'right',
          },
        }}
      >
        <ReactQuill
          ref={quillRef}
          theme='snow'
          value={value}
          onChange={onChange}
          modules={modules}
          formats={formats}
          placeholder={placeholder}
        />
      </Paper>
      {helperText && (
        <Box
          sx={{
            mt: 0.5,
            color: error ? 'error.main' : 'text.secondary',
            fontSize: '0.75rem',
            ml: 1.5,
          }}
        >
          {helperText}
        </Box>
      )}

      {/* Table Dialog */}
      <Dialog open={tableDialog} onClose={() => setTableDialog(false)}>
        <DialogTitle>افزودن جدول</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', gap: 2, pt: 1 }}>
            <TextField
              label='تعداد سطر'
              type='number'
              value={tableRows}
              onChange={(e) => setTableRows(Number(e.target.value))}
            />
            <TextField
              label='تعداد ستون'
              type='number'
              value={tableCols}
              onChange={(e) => setTableCols(Number(e.target.value))}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTableDialog(false)}>انصراف</Button>
          <Button onClick={handleTableInsert} variant='contained'>
            افزودن
          </Button>
        </DialogActions>
      </Dialog>

      {/* Image Dialog */}
      <Dialog
        open={editorImageDialog}
        onClose={() => setEditorImageDialog(false)}
        maxWidth='sm'
        fullWidth
      >
        <DialogTitle>افزودن تصویر به متن</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <ImageUpload
              label='انتخاب یا وارد کردن لینک تصویر'
              value=''
              onChange={(url) => handleEditorImageSave(url)}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditorImageDialog(false)}>انصراف</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default RichTextEditor;
