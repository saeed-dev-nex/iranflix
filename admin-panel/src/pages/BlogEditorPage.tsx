import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Grid,
  Stack,
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import axios from '../config/axios';
import { useFormik } from 'formik';
import * as yup from 'yup';
import { useSelector } from 'react-redux';

// Components
import BlogMainContent from '../components/blog/BlogMainContent';
import PublishCard from '../components/blog/PublishCard';
import SettingsCard from '../components/blog/SettingsCard';
import TaxonomyCard from '../components/blog/TaxonomyCard';
import LinkedContentCard from '../components/blog/LinkedContentCard';
import TagsCard from '../components/blog/TagsCard';
import CoverImageCard from '../components/blog/CoverImageCard';
import AdminAssignmentCard from '../components/blog/AdminAssignmentCard';

const validationSchema = yup.object({
  title: yup.string().required('عنوان مقاله الزامی است'),
  content: yup.string().required('محتوای مقاله الزامی است'),
  category: yup.string().required('انتخاب دسته‌بندی الزامی است'),
  excerpt: yup.string().max(300, 'خلاصه نمی‌تواند بیشتر از ۳۰۰ کاراکتر باشد'),
});

const BlogEditorPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  // Standard breakpoints: xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536

  const [loading, setLoading] = useState(false);
  const [uploading] = useState(false);
  const [admins, setAdmins] = useState<any[]>([]);
  const { user } = useSelector((state: any) => state.auth);

  const [initialValues, setInitialValues] = useState({
    title: '',
    content: '',
    excerpt: '',
    category: 'اخبار سینما',
    isPublished: true,
    isFeatured: false,
    isBreaking: false,
    isSpecial: false,
    type: 'standard',
    videoUrl: '',
    duration: '',
    linkedContent: {
      kind: 'Movie',
      item: null as string | null,
    },
    assigned_admin: '',
    admin_access_level: 'full-access',
    tags: [] as string[],
    image: '',
  });

  useEffect(() => {
    if (id) {
      setLoading(true);
      axios
        .get(`/blog/${id}`)
        .then((res) => {
          const post = res.data.data;
          setInitialValues({
            title: post.title || '',
            content: post.content || '',
            excerpt: post.excerpt || '',
            category: post.category || 'اخبار سینما',
            isPublished: post.isPublished ?? true,
            isFeatured: post.isFeatured || false,
            isBreaking: post.isBreaking || false,
            isSpecial: post.isSpecial || false,
            type: post.type || 'standard',
            videoUrl: post.videoUrl || '',
            duration: post.duration || '',
            linkedContent: post.linkedContent || { kind: 'Movie', item: null },
            assigned_admin: post.assigned_admin || '',
            admin_access_level: post.admin_access_level || 'full-access',
            tags: post.tags || [],
            image: post.image || '',
          });
        })
        .catch((err) => {
          console.error(err);
          alert('خطا در دریافت مقاله');
        })
        .finally(() => setLoading(false));
    }

    // Fetch admins if superadmin
    if (user?.role === 'superadmin') {
      axios.get('/users/admins').then((res) => {
        // Filter for users with admin roles
        const adminUsers = res.data.data.filter(
          (u: any) =>
            u.role === 'admin' ||
            u.role === 'superadmin' ||
            u.role.includes('admin')
        );
        setAdmins(adminUsers);
      });
    }
  }, [id, user]);

  const formik = useFormik({
    initialValues,
    enableReinitialize: true,
    validationSchema: validationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        // Sanitize data
        const data: Omit<typeof values, 'assigned_admin' | 'linkedContent'> & {
          assigned_admin: string | null;
          linkedContent: { kind: string; item: string | null };
        } = { ...values };

        // Remove immutable and system fields
        if ('_id' in data) delete (data as any)._id;
        delete (data as any).createdAt;
        delete (data as any).updatedAt;
        delete (data as any).__v;
        delete (data as any).author;
        delete (data as any).views;

        // Ensure linkedContent.item is null if empty
        if (!data.linkedContent?.item) {
          data.linkedContent = {
            kind: data.linkedContent?.kind || 'Movie',
            item: null,
          };
        }

        // Handle assigned_admin
        if (!data.assigned_admin) {
          data.assigned_admin = null;
        }

        if (id) {
          await axios.put(`/blog/${id}`, data);
        } else {
          await axios.post('/blog', data);
        }
        navigate('/blog');
      } catch (error: any) {
        console.error(error);
        const errorMsg = error.response?.data?.message || 'خطا در ذخیره سازی';
        alert(errorMsg);
      } finally {
        setLoading(false);
      }
    },
  });

  return (
    <Box sx={{ maxWidth: '1600px', mx: 'auto', p: 2 }}>
      <Box
        sx={{
          mb: 3,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Typography variant='h4' sx={{ fontWeight: 'bold' }}>
          {id ? 'ویرایش مقاله' : 'افزودن نوشته تازه'}
        </Typography>
      </Box>

      <form onSubmit={formik.handleSubmit}>
        <Grid container spacing={3}>
          {/* Main Content Area */}
          <Grid size={{ xs: 12, md: 12, lg: 8 }}>
            {' '}
            <BlogMainContent formik={formik} />
          </Grid>

          {/* Sidebar Area */}
          <Grid size={{ xs: 12, md: 12, lg: 4 }}>
            <Stack spacing={3}>
              <PublishCard
                formik={formik}
                loading={loading}
                uploading={uploading}
              />

              <SettingsCard formik={formik} />

              <TaxonomyCard formik={formik} />

              <LinkedContentCard formik={formik} />

              <TagsCard formik={formik} />

              <CoverImageCard formik={formik} />

              {user?.role === 'superadmin' && (
                <AdminAssignmentCard formik={formik} admins={admins} />
              )}
            </Stack>
          </Grid>
        </Grid>
      </form>
    </Box>
  );
};

export default BlogEditorPage;
