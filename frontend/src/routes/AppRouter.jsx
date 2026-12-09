import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const LandingPage = lazy(() =>
  import('../pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const StudentPortalLayout = lazy(() =>
  import('../portals/student/StudentPortalLayout').then((m) => ({
    default: m.StudentPortalLayout,
  }))
);
const StudentDashboard = lazy(() =>
  import('../portals/student/dashboard/StudentDashboard').then((m) => ({
    default: m.StudentDashboard,
  }))
);
const MonthlyEvents = lazy(() =>
  import('../portals/student/events/monthly/MonthlyEvents').then((m) => ({
    default: m.MonthlyEvents,
  }))
);
const MonthlyEventsMonth = lazy(() =>
  import('../portals/student/events/monthly/MonthlyEvents').then((m) => ({
    default: m.MonthlyEventsMonth,
  }))
);
const EventPass = lazy(() =>
  import('../portals/student/attendance/EventPass').then((m) => ({
    default: m.EventPass,
  }))
);
const EventGallery = lazy(() =>
  import('../portals/student/events/EventGallery').then((m) => ({
    default: m.EventGallery,
  }))
);
const MyCertificates = lazy(() =>
  import('../portals/student/certificates/MyCertificates').then((m) => ({
    default: m.MyCertificates,
  }))
);
const MyProfile = lazy(() =>
  import('../portals/student/profile/MyProfile').then((m) => ({
    default: m.MyProfile,
  }))
);

const AdminPortalLayout = lazy(() =>
  import('../portals/admin/AdminPortalLayout').then((m) => ({
    default: m.AdminPortalLayout,
  }))
);
const AdminDashboard = lazy(() =>
  import('../portals/admin/dashboard/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);
const AdminEvents = lazy(() =>
  import('../portals/admin/events/AdminEvents').then((m) => ({
    default: m.AdminEvents,
  }))
);
const AdminAttendance = lazy(() =>
  import('../portals/admin/attendance/AdminAttendance').then((m) => ({
    default: m.AdminAttendance,
  }))
);
const AdminStudents = lazy(() =>
  import('../portals/admin/students/AdminStudents').then((m) => ({
    default: m.AdminStudents,
  }))
);
const AdminCertificates = lazy(() =>
  import('../portals/admin/certificates/AdminCertificates').then((m) => ({
    default: m.AdminCertificates,
  }))
);
const AdminGallery = lazy(() =>
  import('../portals/admin/events/AdminGallery').then((m) => ({
    default: m.AdminGallery,
  }))
);
const AdminReports = lazy(() =>
  import('../portals/admin/reports/AdminReports').then((m) => ({
    default: m.AdminReports,
  }))
);
const SharedGallery = lazy(() =>
  import('../pages/SharedGallery').then((m) => ({
    default: m.SharedGallery,
  }))
);
const CertificateVerification = lazy(() =>
  import('../pages/CertificateVerification').then((m) => ({
    default: m.CertificateVerification,
  }))
);
const AdminNotifications = lazy(() =>
  import('../portals/admin/notifications/AdminNotifications').then((m) => ({
    default: m.AdminNotifications,
  }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

/** Allows guests AND verified students — blocks unauthenticated visitors. */
function StudentGuard({ children }) {
  const { loading, sessionRole } = useAuth();
  if (loading) return <RouteLoader />;
  if (!sessionRole) return <Navigate to="/" replace />;
  return children;
}

/** Allows only admin. */
function AdminGuard({ children }) {
  const { loading, isAdmin } = useAuth();
  if (loading) return <RouteLoader />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return children;
}

function RouteLoader() {
  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{ background: 'var(--bg)', color: 'var(--text)' }}
    >
      <div className="flex flex-col items-center gap-3">
        <div
          className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin"
          style={{ borderColor: 'var(--cyan)', borderTopColor: 'transparent' }}
        />
        <span className="font-mono text-xs tracking-widest uppercase" style={{ color: 'var(--text-mute)' }}>
          Loading GNIOT CSE Portal...
        </span>
      </div>
    </div>
  );
}

export function AppRouter() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<RouteLoader />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/shared/gallery/:token" element={<SharedGallery />} />
          <Route path="/verify/:verificationCode" element={<CertificateVerification />} />

          {/* Student Side (All 8 Required Features) */}
          <Route
            path="/student"
            element={
              <StudentGuard>
                <StudentPortalLayout />
              </StudentGuard>
            }
          >
            <Route index element={<Navigate to="/student/dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            {/* Monthly Events replaces the old Upcoming / Current / Registration pages */}
            <Route path="events" element={<MonthlyEvents />} />
            <Route path="events/:month" element={<MonthlyEventsMonth />} />
            <Route path="upcoming" element={<Navigate to="/student/events" replace />} />
            <Route path="current" element={<Navigate to="/student/events" replace />} />
            <Route path="registration" element={<Navigate to="/student/events" replace />} />
            <Route path="pass" element={<EventPass />} />
            <Route path="gallery" element={<EventGallery />} />
            <Route path="certificates" element={<MyCertificates />} />
            <Route path="profile" element={<MyProfile />} />
          </Route>

          {/* Admin Side */}
          <Route
            path="/admin"
            element={
              <AdminGuard>
                <AdminPortalLayout />
              </AdminGuard>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="events" element={<AdminEvents />} />
            <Route path="attendance" element={<AdminAttendance />} />
            <Route path="students" element={<AdminStudents />} />
            <Route path="certificates" element={<AdminCertificates />} />
            <Route path="gallery" element={<AdminGallery />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="notifications" element={<AdminNotifications />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
