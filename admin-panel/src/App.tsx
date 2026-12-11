import { lazy, Suspense } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SetupPage = lazy(() => import('./pages/SetupPage'));
import PrivateRoute from './components/PrivateRoute';
import PermissionRoute from './components/PermissionRoute';
const FilmsPage = lazy(() => import('./pages/FilmsPage'));
const SeriesPage = lazy(() => import('./pages/SeriesPage'));
const ActorsPage = lazy(() => import('./pages/ActorsPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const CommentsPage = lazy(() => import('./pages/CommentsPage'));
const UsersPage = lazy(() => import('./pages/UsersPage'));
const AdminsPage = lazy(() => import('./pages/AdminsPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const FilmFormPage = lazy(() => import('./pages/FilmFormPage'));
const SeriesFormPage = lazy(() => import('./pages/SeriesFormPage'));
const GenresPage = lazy(() => import('./pages/GenresPage'));
const BlogEditorPage = lazy(() => import('./pages/BlogEditorPage'));
const RequestsPage = lazy(() => import('./pages/RequestsPage'));
const RegisterAdminPage = lazy(() => import('./pages/RegisterAdminPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const HomepageBuilder = lazy(() => import('./pages/HomepageBuilder'));
const AdsPage = lazy(() => import('./pages/AdsPage'));
const CollectionsPage = lazy(() => import('./pages/CollectionsPage'));
const CollectionFormPage = lazy(() => import('./pages/CollectionFormPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const PlansPage = lazy(() => import('./pages/PlansPage'));
const CouponsPage = lazy(() => import('./pages/CouponsPage'));
const FinancialPage = lazy(() => import('./pages/FinancialPage'));

function App() {
  return (
    <Suspense
      fallback={
        <Box display='flex' justifyContent='center' alignItems='center' minHeight='60vh'>
          <CircularProgress aria-label='در حال بارگذاری' />
        </Box>
      }
    >
    <Routes>
      <Route path='/login' element={<LoginPage />} />
      <Route path='/setup' element={<SetupPage />} />
      <Route path='/register-admin' element={<RegisterAdminPage />} />

      <Route element={<PrivateRoute />}>
        <Route element={<MainLayout />}>
          <Route path='/' element={<DashboardPage />} />
          <Route path='/profile' element={<ProfilePage />} />
          <Route element={<PermissionRoute permission='manage_movies' />}>
            <Route path='/films' element={<FilmsPage />} />
            <Route path='/films/new' element={<FilmFormPage />} />
            <Route path='/films/:id/edit' element={<FilmFormPage />} />
          </Route>
          <Route element={<PermissionRoute permission='manage_series' />}>
            <Route path='/series' element={<SeriesPage />} />
            <Route path='/series/new' element={<SeriesFormPage />} />
            <Route path='/series/:id/edit' element={<SeriesFormPage />} />
          </Route>
          <Route element={<PermissionRoute permission='manage_actors' />}>
            <Route path='/actors' element={<ActorsPage />} />
          </Route>
          <Route element={<PermissionRoute permission='manage_movies' />}>
            <Route path='/collections' element={<CollectionsPage />} />
            <Route path='/collections/new' element={<CollectionFormPage />} />
            <Route
              path='/collections/:id/edit'
              element={<CollectionFormPage />}
            />
          </Route>
          <Route element={<PermissionRoute permission='manage_genres' />}>
            <Route path='/genres' element={<GenresPage />} />
          </Route>
          <Route element={<PermissionRoute permission='manage_blog' />}>
            <Route path='/blog' element={<BlogPage />} />
            <Route path='/blog/new' element={<BlogEditorPage />} />
            <Route path='/blog/:id/edit' element={<BlogEditorPage />} />
          </Route>
          <Route element={<PermissionRoute permission='manage_blog' />}>
            <Route path='/ads' element={<AdsPage />} />
          </Route>
          <Route element={<PermissionRoute permission='manage_comments' />}>
            <Route path='/comments' element={<CommentsPage />} />
          </Route>
          <Route element={<PermissionRoute permission='manage_movies' />}>
            <Route path='/requests' element={<RequestsPage />} />
          </Route>
          <Route element={<PermissionRoute permission='manage_users' />}>
            <Route path='/users' element={<UsersPage />} />
          </Route>
          <Route element={<PermissionRoute permission='superadmin_only' />}>
            <Route path='/admins' element={<AdminsPage />} />
          </Route>
          <Route path='/chat' element={<ChatPage />} />
          <Route element={<PermissionRoute permission='admin_only' />}>
            <Route path='/settings' element={<SettingsPage />} />
          </Route>
          <Route path='/homepage-builder' element={<HomepageBuilder />} />

          {/* New Subscription & Financial Pages */}
          <Route element={<PermissionRoute permission='superadmin_only' />}>
            <Route path='/plans' element={<PlansPage />} />
            <Route path='/coupons' element={<CouponsPage />} />
            <Route path='/financial' element={<FinancialPage />} />
          </Route>
        </Route>
      </Route>

      <Route path='*' element={<Navigate to='/' replace />} />
    </Routes>
    </Suspense>
  );
}

export default App;
