import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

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
const UpcomingEvents = lazy(() =>
  import('../portals/student/events/UpcomingEvents').then((m) => ({
    default: m.UpcomingEvents,
  }))
);
const CurrentEvents = lazy(() =>
  import('../portals/student/events/CurrentEvents').then((m) => ({
    default: m.CurrentEvents,
  }))
);
const EventRegistration = lazy(() =>
  import('../portals/student/registrations/EventRegistration').then((m) => ({
    default: m.EventRegistration,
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

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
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

          {/* Student Side (All 8 Required Features) */}
          <Route path="/student" element={<StudentPortalLayout />}>
            <Route index element={<Navigate to="/student/dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="upcoming" element={<UpcomingEvents />} />
            <Route path="current" element={<CurrentEvents />} />
            <Route path="registration" element={<EventRegistration />} />
            <Route path="pass" element={<EventPass />} />
            <Route path="gallery" element={<EventGallery />} />
            <Route path="certificates" element={<MyCertificates />} />
            <Route path="profile" element={<MyProfile />} />
          </Route>

          {/* Admin Side */}
          <Route path="/admin" element={<AdminPortalLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="events" element={<AdminEvents />} />
            <Route path="attendance" element={<AdminAttendance />} />
            <Route path="students" element={<AdminStudents />} />
            <Route path="certificates" element={<AdminCertificates />} />
            <Route path="gallery" element={<AdminGallery />} />
            <Route path="reports" element={<AdminReports />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
