import React, { useState, useEffect } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Box,
  Button,
  Container,
  Typography,
  Paper,
  IconButton,
  Grid,
  Card,
  CardContent,
} from '@mui/material';
import {
  Trash,
  DotsSixVertical,
  Gear,
  Plus,
  FloppyDisk,
} from '@phosphor-icons/react';

import axios from '../config/axios';
import { toast } from 'react-hot-toast';
import ConfigModal from '../components/ConfigModal';
import RefreshButton from '../components/shared/RefreshButton';

// Mock initial data - replace with API call
const initialWidgets: any[] = [];

const WidgetItem = ({ id, widget, onRemove, onEdit }: any) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    marginBottom: '10px',
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'MovieRow':
        return 'فیلم و سریال';
      case 'HeroSlider':
        return 'اسلایدر اصلی';
      case 'ActorList':
        return 'لیست بازیگران';
      case 'Banner':
        return 'بنر تبلیغاتی';
      case 'SpecialContent':
        return 'محتوای خاص';
      case 'DailySuggestion':
        return 'پیشنهاد روز';
      case 'CollectionWidget':
        return 'ویجت کالکشن';
      case 'smart_widget':
        return 'ویجت هوشمند (AI)';
      default:
        return type;
    }
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <Card variant='outlined'>
        <CardContent
          style={{ display: 'flex', alignItems: 'center', padding: '16px' }}
        >
          <IconButton
            {...listeners}
            style={{ cursor: 'grab', marginLeft: '10px' }}
          >
            <DotsSixVertical />
          </IconButton>
          <Box flexGrow={1}>
            <Typography variant='h6' fontFamily='Vazirmatn'>
              {widget.title}
            </Typography>
            <Typography
              variant='body2'
              color='textSecondary'
              fontFamily='Vazirmatn'
            >
              نوع: {getTypeLabel(widget.type)}
            </Typography>
          </Box>
          <IconButton onClick={() => onEdit(widget)}>
            <Gear />
          </IconButton>
          <IconButton onClick={() => onRemove(id)} color='error'>
            <Trash />
          </IconButton>
        </CardContent>
      </Card>
    </div>
  );
};

const HomepageBuilder = () => {
  const [widgets, setWidgets] = useState(initialWidgets);
  const [isSaving, setIsSaving] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [editingWidget, setEditingWidget] = useState<any>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    fetchLayout();
  }, []);

  const fetchLayout = async () => {
    try {
      const response = await axios.get('/page-layout');
      if (response.data && response.data.widgets) {
        setWidgets(response.data.widgets);
      }
    } catch (error) {
      console.error('Error fetching layout:', error);
      // toast.error('Failed to load layout');
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await axios.post('/page-layout', { widgets });
      toast.success('چیدمان با موفقیت ذخیره شد');
    } catch (error) {
      console.error('Error saving layout:', error);
      toast.error('خطا در ذخیره چیدمان');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      setWidgets((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over?.id);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        // Update order property
        return newOrder.map((item, index) => ({ ...item, order: index }));
      });
    }
  };

  const handleAddWidget = (type: string) => {
    let defaultTitle = '';
    switch (type) {
      case 'MovieRow':
        defaultTitle = 'فیلم و سریال جدید';
        break;
      case 'HeroSlider':
        defaultTitle = 'اسلایدر اصلی';
        break;
      case 'ActorList':
        defaultTitle = 'لیست بازیگران';
        break;
      case 'Banner':
        defaultTitle = 'بنر تبلیغاتی';
        break;
      case 'SpecialContent':
        defaultTitle = 'محتوای خاص';
        break;
      case 'DailySuggestion':
        defaultTitle = 'پیشنهاد روز';
        break;
      case 'CollectionWidget':
        defaultTitle = 'کالکشن ویژه';
        break;
      case 'smart_widget':
        defaultTitle = 'پیشنهاد هوشمند';
        break;
      default:
        defaultTitle = 'ویجت جدید';
    }

    const newWidget = {
      id: `widget-${Date.now()}`,
      type,
      title: defaultTitle,
      settings: {},
      order: widgets.length,
    };
    setWidgets([...widgets, newWidget]);
  };

  const handleRemoveWidget = (id: string) => {
    setWidgets(widgets.filter((w) => w.id !== id));
  };

  const handleEditWidget = (widget: any) => {
    setEditingWidget(widget);
    setConfigModalOpen(true);
  };

  const handleConfigSave = (updatedWidget: any) => {
    setWidgets(
      widgets.map((w) => (w.id === updatedWidget.id ? updatedWidget : w))
    );
  };

  return (
    <>
      <Container maxWidth='lg' sx={{ mt: 4, mb: 4 }}>
        <Box
          display='flex'
          justifyContent='space-between'
          alignItems='center'
          mb={3}
        >
          <Typography variant='h4' fontFamily='Vazirmatn'>
            مدیریت صفحه اصلی
          </Typography>
          <Button
            variant='contained'
            color='primary'
            startIcon={<FloppyDisk />}
            onClick={handleSave}
            disabled={isSaving}
            sx={{ fontFamily: 'Vazirmatn' }}
          >
            {isSaving ? 'در حال ذخیره...' : 'ذخیره چیدمان'}
          </Button>
        </Box>

        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 8 }}>
            <Paper sx={{ p: 2, minHeight: '500px' }}>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={widgets.map((w) => w.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {widgets.map((widget) => (
                    <WidgetItem
                      key={widget.id}
                      id={widget.id}
                      widget={widget}
                      onRemove={handleRemoveWidget}
                      onEdit={handleEditWidget}
                    />
                  ))}
                </SortableContext>
              </DndContext>
              {widgets.length === 0 && (
                <Box
                  display='flex'
                  justifyContent='center'
                  alignItems='center'
                  height='100%'
                >
                  <Typography color='textSecondary' fontFamily='Vazirmatn'>
                    هیچ ویجتی اضافه نشده است. از منوی کناری یک ویجت اضافه کنید.
                  </Typography>
                </Box>
              )}
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper sx={{ p: 2 }}>
              <Typography variant='h6' gutterBottom fontFamily='Vazirmatn'>
                افزودن ویجت
              </Typography>
              <Box display='flex' flexDirection='column' gap={2}>
                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => handleAddWidget('smart_widget')}
                  sx={{
                    fontFamily: 'Vazirmatn',
                    justifyContent: 'flex-start',
                    borderColor: 'primary.main',
                    color: 'primary.main',
                    borderWidth: 2,
                    '&:hover': { borderWidth: 2 },
                  }}
                >
                  ویجت هوشمند (AI)
                </Button>
                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => handleAddWidget('HeroSlider')}
                  sx={{ fontFamily: 'Vazirmatn', justifyContent: 'flex-start' }}
                >
                  اسلایدر اصلی
                </Button>
                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => handleAddWidget('MovieRow')}
                  sx={{ fontFamily: 'Vazirmatn', justifyContent: 'flex-start' }}
                >
                  فیلم و سریال
                </Button>
                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => handleAddWidget('ActorList')}
                  sx={{ fontFamily: 'Vazirmatn', justifyContent: 'flex-start' }}
                >
                  لیست بازیگران
                </Button>
                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => handleAddWidget('Banner')}
                  sx={{ fontFamily: 'Vazirmatn', justifyContent: 'flex-start' }}
                >
                  بنر تبلیغاتی
                </Button>
                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => handleAddWidget('SpecialContent')}
                  sx={{ fontFamily: 'Vazirmatn', justifyContent: 'flex-start' }}
                >
                  محتوای خاص
                </Button>
                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => handleAddWidget('DailySuggestion')}
                  sx={{ fontFamily: 'Vazirmatn', justifyContent: 'flex-start' }}
                >
                  پیشنهاد روز
                </Button>
                <Button
                  variant='outlined'
                  startIcon={<Plus />}
                  onClick={() => handleAddWidget('CollectionWidget')}
                  sx={{ fontFamily: 'Vazirmatn', justifyContent: 'flex-start' }}
                >
                  ویجت کالکشن
                </Button>
              </Box>
            </Paper>
          </Grid>
        </Grid>
        <ConfigModal
          open={configModalOpen}
          widget={editingWidget}
          onClose={() => setConfigModalOpen(false)}
          onSave={handleConfigSave}
        />
      </Container>
    </>
  );
};

export default HomepageBuilder;
