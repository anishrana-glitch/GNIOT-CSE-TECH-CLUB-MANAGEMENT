import { Outlet, useNavigate } from 'react-router-dom';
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
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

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
  const { logout, session } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const handleLogout = () => {
    logout();
    showToast('Signed out successfully.');
    navigate('/');
  };

  return (
    <PortalShell
      portalType="admin"
      navGroups={ADMIN_NAV_GROUPS}
      mobileTabs={ADMIN_MOBILE_TABS}
    >
      {/* Admin session banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          padding: '8px 16px',
          marginBottom: 18,
          borderRadius: 12,
          background: 'color-mix(in srgb,var(--violet,#7C3AED) 14%,transparent)',
          border: '1px solid color-mix(in srgb,var(--violet,#7C3AED) 40%,transparent)',
          fontSize: '0.78rem',
        }}
      >
        <span>
          🛡️ <strong>Admin Console</strong>
          {session?.user?.student_profile?.full_name
            ? ` · ${session.user.student_profile.full_name}`
            : session?.user?.email
              ? ` · ${session.user.email}`
              : ''}
        </span>
        <button
          type="button"
          onClick={handleLogout}
          style={{
            padding: '4px 14px',
            borderRadius: 999,
            border: '1px solid color-mix(in srgb,var(--violet,#7C3AED) 60%,transparent)',
            background: 'none',
            color: 'var(--text)',
            fontWeight: 600,
            fontSize: '0.74rem',
            cursor: 'pointer',
          }}
        >
          Sign Out
        </button>
      </div>
      <Outlet />
    </PortalShell>
  );
}
