import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import PrivateRoute from './components/PrivateRoute';
import FilmsPage from './pages/FilmsPage';
import SeriesPage from './pages/SeriesPage';
import ActorsPage from './pages/ActorsPage';
import BlogPage from './pages/BlogPage';
import CommentsPage from './pages/CommentsPage';
import UsersPage from './pages/UsersPage';
import AdminsPage from './pages/AdminsPage';
import ChatPage from './pages/ChatPage';
import SettingsPage from './pages/SettingsPage';
import FilmFormPage from './pages/FilmFormPage';
import SeriesFormPage from './pages/SeriesFormPage';
import GenresPage from './pages/GenresPage';
import BlogEditorPage from './pages/BlogEditorPage';
import RequestsPage from './pages/RequestsPage';
import RegisterAdminPage from './pages/RegisterAdminPage';
import ProfilePage from './pages/ProfilePage';
import HomepageBuilder from './pages/HomepageBuilder';
import AdsPage from './pages/AdsPage';
import CollectionsPage from './pages/CollectionsPage';
import CollectionFormPage from './pages/CollectionFormPage';
import DashboardPage from './pages/DashboardPage';
import PlansPage from './pages/PlansPage';
import CouponsPage from './pages/CouponsPage';
import FinancialPage from './pages/FinancialPage';

function App() {
  return (
    <Routes>
      <Route path='/login' element={<LoginPage />} />
      <Route path='/register-admin' element={<RegisterAdminPage />} />

      <Route element={<PrivateRoute />}>
        <Route element={<MainLayout />}>
          <Route path='/' element={<DashboardPage />} />
          <Route path='/profile' element={<ProfilePage />} />
          <Route path='/films' element={<FilmsPage />} />
          <Route path='/films/new' element={<FilmFormPage />} />
          <Route path='/films/:id/edit' element={<FilmFormPage />} />
          <Route path='/series' element={<SeriesPage />} />
          <Route path='/series/new' element={<SeriesFormPage />} />
          <Route path='/series/:id/edit' element={<SeriesFormPage />} />
          <Route path='/actors' element={<ActorsPage />} />
          <Route path='/collections' element={<CollectionsPage />} />
          <Route path='/collections/new' element={<CollectionFormPage />} />
          <Route
            path='/collections/:id/edit'
            element={<CollectionFormPage />}
          />
          <Route path='/genres' element={<GenresPage />} />
          <Route path='/blog' element={<BlogPage />} />
          <Route path='/blog/new' element={<BlogEditorPage />} />
          <Route path='/blog/:id/edit' element={<BlogEditorPage />} />
          <Route path='/ads' element={<AdsPage />} />
          <Route path='/comments' element={<CommentsPage />} />
          <Route path='/requests' element={<RequestsPage />} />
          <Route path='/users' element={<UsersPage />} />
          <Route path='/admins' element={<AdminsPage />} />
          <Route path='/chat' element={<ChatPage />} />
          <Route path='/settings' element={<SettingsPage />} />
          <Route path='/homepage-builder' element={<HomepageBuilder />} />

          {/* New Subscription & Financial Pages */}
          <Route path='/plans' element={<PlansPage />} />
          <Route path='/coupons' element={<CouponsPage />} />
          <Route path='/financial' element={<FinancialPage />} />
        </Route>
      </Route>

      <Route path='*' element={<Navigate to='/' replace />} />
    </Routes>
  );
}

export default App;
