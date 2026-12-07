import { useLayoutEffect } from 'react';
import { Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarClock,
  Radio,
  ClipboardCheck,
  QrCode,
  Images,
  Award,
  UserCircle,
  Home,
  Calendar,
  Menu,
} from 'lucide-react';
import { PortalShell } from '../../components/layout/PortalShell';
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
      { to: '/student/upcoming', label: 'Upcoming Events', icon: CalendarClock },
      { to: '/student/current', label: 'Current Events', icon: Radio, badge: 'LIVE' },
      { to: '/student/registration', label: 'Event Registration', icon: ClipboardCheck },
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
  { to: '/student/upcoming', label: 'Events', icon: Calendar },
  { to: '/student/pass', label: 'Pass', icon: QrCode },
  { action: 'menu', label: 'Menu', icon: Menu },
];

export function StudentPortalLayout() {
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
      <Outlet />
    </PortalShell>
  );
}
