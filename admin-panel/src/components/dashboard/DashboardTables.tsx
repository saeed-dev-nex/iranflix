import React, { useState } from 'react';
import {
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Box,
  Avatar,
  Tabs,
  Tab,
} from '@mui/material';

interface DashboardTableProps {
  data: {
    type: string;
    title: string;
    items: any[];
  };
  tabs?: {
    movies: any[];
    series: any[];
    posts: any[];
  };
}

const DashboardTables: React.FC<DashboardTableProps> = ({ data, tabs }) => {
  const [activeTab, setActiveTab] = useState(0);
  const { type, title, items } = data;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
      case 'published':
      case 'approved':
        return 'success';
      case 'pending':
      case 'draft':
      case 'pending_review':
        return 'warning';
      case 'rejected':
      case 'archived':
      case 'flagged':
        return 'error';
      default:
        return 'default';
    }
  };

  const renderContentTable = (list: any[]) => (
    <>
      <TableHead>
        <TableRow>
          <TableCell>عنوان</TableCell>
          <TableCell>تاریخ</TableCell>
          <TableCell>وضعیت</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((item) => (
          <TableRow key={item._id} hover>
            <TableCell sx={{ fontWeight: 500 }}>
              {item.title || item.name}
            </TableCell>
            <TableCell>
              {new Date(
                item.createdAt || item.release_date || item.first_air_date
              ).toLocaleDateString('fa-IR')}
            </TableCell>
            <TableCell>
              <Chip
                label={
                  item.publication_status === 'published' || item.isPublished
                    ? 'منتشر شده'
                    : 'پیش‌نویس'
                }
                color={getStatusColor(
                  item.publication_status ||
                    (item.isPublished ? 'published' : 'draft')
                )}
                size='small'
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </>
  );

  const renderTableContent = () => {
    if (tabs) {
      let currentList: any[] = [];
      if (activeTab === 0) currentList = tabs.movies;
      if (activeTab === 1) currentList = tabs.series;
      if (activeTab === 2) currentList = tabs.posts;
      return renderContentTable(currentList);
    }

    switch (type) {
      case 'table_users':
        return (
          <>
            <TableHead>
              <TableRow>
                <TableCell>کاربر</TableCell>
                <TableCell>ایمیل</TableCell>
                <TableCell>عضویت</TableCell>
                <TableCell>وضعیت</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id} hover>
                  <TableCell>
                    <Box display='flex' alignItems='center' gap={1}>
                      <Avatar sx={{ width: 32, height: 32 }}>
                        {item.name ? item.name[0] : '?'}
                      </Avatar>
                      <Typography variant='body2'>
                        {item.name || 'کاربر'}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>{item.email}</TableCell>
                  <TableCell>
                    {new Date(item.joined_at).toLocaleDateString('fa-IR')}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={item.status === 'active' ? 'فعال' : 'غیرفعال'}
                      color={getStatusColor(item.status)}
                      size='small'
                      variant='outlined'
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </>
        );
      case 'table_content_status':
        return (
          <>
            <TableHead>
              <TableRow>
                <TableCell>عنوان</TableCell>
                <TableCell>تاریخ آپلود</TableCell>
                <TableCell>وضعیت</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id} hover>
                  <TableCell sx={{ fontWeight: 500 }}>{item.title}</TableCell>
                  <TableCell>
                    {new Date(item.uploaded_at).toLocaleDateString('fa-IR')}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={item.status} // Direct label from Backend or map
                      color={getStatusColor(item.status)}
                      size='small'
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </>
        );
      case 'table_moderation':
        return (
          <>
            <TableHead>
              <TableRow>
                <TableCell>کاربر</TableCell>
                <TableCell>متن نظر</TableCell>
                <TableCell>تاریخ</TableCell>
                <TableCell>وضعیت</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id} hover>
                  <TableCell>{item.user}</TableCell>
                  <TableCell sx={{ maxWidth: 200 }}>
                    <Typography noWrap title={item.content}>
                      {item.content}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {new Date(item.date).toLocaleDateString('fa-IR')}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={
                        item.status === 'pending' ? 'در انتظار' : item.status
                      }
                      color={getStatusColor(item.status)}
                      size='small'
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </>
        );
      default:
        return (
          <TableBody>
            <TableRow>
              <TableCell>نوع جدول نامشخص</TableCell>
            </TableRow>
          </TableBody>
        );
    }
  };

  return (
    <Paper
      sx={{
        p: 2,
        height: '100%',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box
        display='flex'
        justifyContent='space-between'
        alignItems='center'
        mb={1}
      >
        <Typography variant='h6' fontWeight='bold' px={1}>
          {title}
        </Typography>
        {tabs && (
          <Tabs
            value={activeTab}
            onChange={(_e, v) => setActiveTab(v)}
            textColor='primary'
            indicatorColor='primary'
          >
            <Tab label='فیلم‌ها' />
            <Tab label='سریال‌ها' />
            <Tab label='بلاگ' />
          </Tabs>
        )}
      </Box>

      <TableContainer sx={{ flexGrow: 1, maxHeight: 400 }}>
        <Table stickyHeader size='small'>
          {renderTableContent()}
        </Table>
      </TableContainer>
    </Paper>
  );
};

export default DashboardTables;
