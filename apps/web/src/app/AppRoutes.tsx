import { Navigate, Route, Routes } from 'react-router-dom';

import { AdminRoute } from './AdminRoute.js';
import { ProtectedLayout } from './ProtectedLayout.js';
import { AdminEventsPage } from '../features/admin/AdminEventsPage.js';
import { LoginPage } from '../features/auth/LoginPage.js';
import { RegisterPage } from '../features/auth/RegisterPage.js';
import { MyBookingsPage } from '../features/bookings/MyBookingsPage.js';
import { EventsPage } from '../features/events/EventsPage.js';
import { NotFoundPage } from '../features/misc/NotFoundPage.js';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/events" element={<EventsPage />} />
        <Route path="/bookings" element={<MyBookingsPage />} />
        <Route
          path="/admin/events"
          element={
            <AdminRoute>
              <AdminEventsPage />
            </AdminRoute>
          }
        />
      </Route>
      <Route path="/" element={<Navigate to="/events" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
