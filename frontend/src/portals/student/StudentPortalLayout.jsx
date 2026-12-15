import { useLayoutEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  QrCode,
  Images,
  Award,
  UserCircle,
  Home,
  Calendar,
  Menu,
} from 'lucide-react';
import { PortalShell } from '../../components/layout/PortalShell';
import { useAuth } from '../../context/AuthContext';
import '../../styles/student-theme.css';

const STUDENT_NAV_GROUPS = [
  {
    label: 'OVERVIEW',
    items: [
      { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'EVENTS',
    items: [
      { to: '/student/events', label: 'Monthly Events', icon: CalendarDays },
    ],
  },
  {
    label: 'RECORDS',
    items: [
      { to: '/student/pass', label: 'Event Pass', icon: QrCode },
      { to: '/student/gallery', label: 'Event Gallery', icon: Images },
      { to: '/student/certificates', label: 'My Certificates', icon: Award },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [
      { to: '/student/profile', label: 'My Profile', icon: UserCircle },
    ],
  },
];

const STUDENT_MOBILE_TABS = [
  { to: '/student/dashboard', label: 'Dashboard', icon: Home },
  { to: '/student/events', label: 'Events', icon: Calendar },
  { to: '/student/pass', label: 'Pass', icon: QrCode },
  { action: 'menu', label: 'Menu', icon: Menu },
];

export function StudentPortalLayout() {
  const { isGuest, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Landing-page palette for the student portal (see styles/student-theme.css).
  // On <html> so toasts and modals outside the shell match; layout effect avoids a flash.
  useLayoutEffect(() => {
    document.documentElement.classList.add('theme-student');
    return () => document.documentElement.classList.remove('theme-student');
  }, []);

  return (
    <PortalShell
      portalType="student"
      navGroups={STUDENT_NAV_GROUPS}
      mobileTabs={STUDENT_MOBILE_TABS}
    >
      {isGuest && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '10px 18px',
            background: 'color-mix(in srgb, var(--gold, #FFB000) 18%, transparent)',
            border: '1px solid color-mix(in srgb, var(--gold, #FFB000) 50%, transparent)',
            borderRadius: 12,
            margin: '0 0 18px',
            fontSize: '0.82rem',
          }}
        >
          <span>
            🔒{' '}
            <strong>{isAuthenticated ? 'Guest account' : 'Browsing without an account'}</strong>
            {isAuthenticated
              ? ' — verify a GNIOT student email in Profile to unlock Student-only actions.'
              : ' — sign up or log in with a verified GNIOT student email to register for events.'}
          </span>
          <button
            type="button"
            onClick={() => navigate(isAuthenticated ? '/student/profile' : '/')}
            style={{
              padding: '5px 16px',
              borderRadius: 999,
              background: 'linear-gradient(90deg,var(--gold,#FFB000),var(--orange,#FF7A00))',
              color: '#111',
              fontWeight: 700,
              fontSize: '0.76rem',
              border: 0,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {isAuthenticated ? 'Verify GNIOT Email' : 'Sign Up / Log In'}
          </button>
        </div>
      )}
      <Outlet />
    </PortalShell>
  );
}
