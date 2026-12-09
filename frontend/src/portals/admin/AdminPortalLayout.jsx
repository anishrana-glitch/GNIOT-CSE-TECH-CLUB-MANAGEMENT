import { Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarPlus,
  ScanLine,
  Users,
  Award,
  Images,
  BarChart3,
  BellRing,
  Menu,
} from 'lucide-react';
import { PortalShell } from '../../components/layout/PortalShell';

const ADMIN_NAV_GROUPS = [
  {
    label: 'OVERVIEW',
    items: [
      { to: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'OPERATIONS',
    items: [
      { to: '/admin/events', label: 'Manage Events', icon: CalendarPlus },
      { to: '/admin/attendance', label: 'Live Attendance & QR', icon: ScanLine, badge: 'SCAN' },
      { to: '/admin/students', label: 'Members & Requests', icon: Users },
    ],
  },
  {
    label: 'CREDENTIALS & MEDIA',
    items: [
      { to: '/admin/certificates', label: 'Certificates Studio', icon: Award },
      { to: '/admin/gallery', label: 'Gallery Manager', icon: Images },
      { to: '/admin/reports', label: 'Analytics & Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'COMMUNICATIONS',
    items: [
      { to: '/admin/notifications', label: 'Notifications', icon: BellRing },
    ],
  },
];

const ADMIN_MOBILE_TABS = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/events', label: 'Events', icon: CalendarPlus },
  { to: '/admin/attendance', label: 'Check-In', icon: ScanLine },
  { action: 'menu', label: 'Menu', icon: Menu },
];

export function AdminPortalLayout() {
  return (
    <PortalShell
      portalType="admin"
      navGroups={ADMIN_NAV_GROUPS}
      mobileTabs={ADMIN_MOBILE_TABS}
    >
      <Outlet />
    </PortalShell>
  );
}
