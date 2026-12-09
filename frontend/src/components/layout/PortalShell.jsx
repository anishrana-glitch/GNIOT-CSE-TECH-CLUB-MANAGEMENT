import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  QrCode,
  ShieldCheck,
  GraduationCap,
  Home,
  LogOut,
  RotateCcw,
  Sparkles,
  Check,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useClubData } from '../../context/ClubDataContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { BrandMark } from '../common/BrandMark';
import apiClient from '../../services/apiClient';

function apiErrorMessage(error, fallback) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((issue) => issue.msg).join(' ');
  }
  return detail || fallback;
}

function NotificationPopover({
  isOpen,
  mobile = false,
  unreadCount,
  notifications,
  authToken,
  error,
  onMarkAllRead,
  onSelect,
}) {
  if (!isOpen) return null;

  return (
    <div
      className={`absolute ${mobile ? 'right-0 top-11 max-w-[calc(100vw-2rem)]' : 'right-0 top-12'} w-80 rounded-2xl border shadow-2xl z-50 overflow-hidden anim-modal-enter`}
      style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)' }}
    >
      <div
        className="px-4 py-3 border-b flex items-center justify-between"
        style={{ borderColor: 'var(--border)' }}
      >
        <span className="text-xs font-bold flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
          Notifications ({unreadCount})
        </span>
        <button
          type="button"
          onClick={onMarkAllRead}
          className="text-[11px] font-medium flex items-center gap-1 hover:underline"
          style={{ color: 'var(--cyan)' }}
        >
          <Check className="w-3 h-3" />
          Mark read
        </button>
      </div>
      <div className="divide-y max-h-72 overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
        {error && (
          <p role="alert" className="px-4 py-3 text-xs" style={{ color: 'var(--danger)' }}>
            {error}
          </p>
        )}
        {notifications.length === 0 && !error && (
          <p className="px-4 py-5 text-xs" style={{ color: 'var(--text-mute)' }}>
            No notifications yet.
          </p>
        )}
        {notifications.slice(0, 5).map((notification) => (
          <button
            key={notification.id}
            type="button"
            onClick={() => onSelect(notification)}
            className="w-full text-left px-4 py-3 text-xs transition hover:opacity-85 flex items-start gap-2.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <span
              className="w-2 h-2 rounded-full mt-1 shrink-0"
              style={{
                background: (authToken ? !notification.read_at : notification.unread)
                  ? 'var(--orange)'
                  : 'var(--border-strong)',
              }}
            />
            <div>
              <div className="font-medium leading-snug">{notification.title}</div>
              <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-mute)' }}>
                {notification.created_at
                  ? new Date(notification.created_at).toLocaleString()
                  : notification.time}
              </div>
              {notification.body && (
                <div className="mt-1 text-[11px] leading-relaxed line-clamp-2" style={{ color: 'var(--text-mute)' }}>
                  {notification.body}
                </div>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function PortalShell({
  portalType = 'student',
  navGroups,
  mobileTabs,
  children,
}) {
  const { theme, toggleTheme } = useTheme();
  const {
    currentStudent,
    notifications,
    markAllNotificationsRead,
    joinRequests,
    resetDemoData,
  } = useClubData();
  const { showToast } = useToast();
  const { logout, isGuest, sessionRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const authToken = localStorage.getItem('gniot_auth_token');

  const [drawerPath, setDrawerPath] = useState(null);
  const [notifPath, setNotifPath] = useState(null);
  const [accountNotifications, setAccountNotifications] = useState(
    authToken ? [] : null
  );
  const [accountUnreadCount, setAccountUnreadCount] = useState(0);
  const [notificationError, setNotificationError] = useState('');

  const drawerOpen = drawerPath === location.pathname;
  const notifOpen = notifPath === location.pathname;
  const setDrawerOpen = (open) => setDrawerPath(open ? location.pathname : null);
  const setNotifOpen = (updater) => {
    const next = typeof updater === 'function' ? updater(notifOpen) : updater;
    setNotifPath(next ? location.pathname : null);
  };

  const isAdmin = portalType === 'admin';
  const allItems = navGroups.flatMap((g) => g.items);
  const currentItem =
    allItems.find((item) => location.pathname === item.to) || allItems[0];

  const visibleNotifications = authToken
    ? accountNotifications || []
    : notifications;
  const unreadCount = authToken
    ? accountUnreadCount
    : visibleNotifications.filter((notification) => notification.unread).length;
  const pendingJoinCount = joinRequests.filter((r) => r.status === 'pending').length;
  const refreshAccountNotifications = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/notifications', { params: { page_size: 5 } });
      setAccountNotifications(data.items);
      setAccountUnreadCount(data.unread_count);
      setNotificationError('');
    } catch (error) {
      setNotificationError(apiErrorMessage(error, 'Could not load your notifications.'));
    }
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setDrawerPath(null);
        setNotifPath(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!authToken) {
      return undefined;
    }

    const initialRefreshId = window.setTimeout(refreshAccountNotifications, 0);
    const intervalId = window.setInterval(refreshAccountNotifications, 15000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshAccountNotifications();
    };
    window.addEventListener('notification-inbox-refresh', refreshAccountNotifications);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearTimeout(initialRefreshId);
      window.clearInterval(intervalId);
      window.removeEventListener('notification-inbox-refresh', refreshAccountNotifications);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [authToken, refreshAccountNotifications]);

  const handleMarkAllNotificationsRead = async () => {
    if (!authToken) {
      markAllNotificationsRead();
      return;
    }
    try {
      await apiClient.post('/notifications/mark-all-read');
      setAccountNotifications((current) =>
        (current || []).map((notification) => ({
          ...notification,
          read_at: notification.read_at || new Date().toISOString(),
        }))
      );
      setAccountUnreadCount(0);
      setNotificationError('');
    } catch (error) {
      setNotificationError(apiErrorMessage(error, 'Could not mark notifications as read.'));
    }
  };

  const handleNotificationClick = async (notification) => {
    if (authToken && !notification.read_at) {
      try {
        await apiClient.post('/notifications/mark-read', {
          notification_ids: [notification.id],
        });
        setAccountNotifications((current) =>
          (current || []).map((item) =>
            item.id === notification.id
              ? { ...item, read_at: new Date().toISOString() }
              : item
          )
        );
        if (!notification.read_at) {
          setAccountUnreadCount((count) => Math.max(0, count - 1));
        }
        setNotificationError('');
      } catch (error) {
        setNotificationError(apiErrorMessage(error, 'Could not mark this notification as read.'));
        return;
      }
    }
    setNotifOpen(false);
    if (authToken && notification.action_url) {
      navigate(notification.action_url);
    } else if (!authToken && !isAdmin && notification.target) {
      navigate(`/student/${notification.target}`);
    }
  };

  const toggleNotifications = () => {
    const opening = !notifOpen;
    setNotifOpen(opening);
    if (opening && authToken) refreshAccountNotifications();
  };

  const handleReset = () => {
    resetDemoData();
    showToast('Demo state reset to default seed data', 'info');
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out', 'info');
    navigate('/');
  };

  // Show the logout button for any real session (student or admin), not for guests.
  const showLogout = sessionRole === 'student' || sessionRole === 'admin';

  return (
    <div className="min-h-screen flex relative" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      {/* Ambient subtle glow orbs for vibrant depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 -right-24 w-96 h-96 rounded-full opacity-20 blur-3xl anim-aurora-1"
        style={{
          background: isAdmin
            ? 'radial-gradient(circle, var(--violet), transparent 70%)'
            : 'radial-gradient(circle, var(--orange), transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 left-20 w-80 h-80 rounded-full opacity-15 blur-3xl anim-aurora-2"
        style={{
          background: 'radial-gradient(circle, var(--cyan), transparent 70%)',
        }}
      />

      {/* DESKTOP LEFT SIDEBAR (>= 900px) */}
      <aside
        className="hidden lg:flex w-[252px] shrink-0 flex-col justify-between sticky top-0 h-screen overflow-y-auto border-r z-20 glass-panel"
        style={{ borderColor: 'var(--border)' }}
        aria-label="Portal Navigation"
      >
        <div>
          {/* Brand Header */}
          <div className="px-5 py-5 border-b" style={{ borderColor: 'var(--border)' }}>
            <Link to="/" className="flex items-center gap-3 group">
              <BrandMark size={32} />
              <div className="min-w-0">
                <div className="font-display font-bold text-sm tracking-tight leading-tight">
                  GNIOT CSE
                </div>
                <div
                  className="font-mono text-[10px] tracking-widest uppercase mt-0.5"
                  style={{ color: isAdmin ? 'var(--violet)' : 'var(--orange)' }}
                >
                  {isAdmin ? 'Admin Console' : 'Student Portal'}
                </div>
              </div>
            </Link>

            <div className="mt-3.5 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px]"
              style={{ background: 'var(--surface-alt)', border: '1px solid var(--border)' }}
            >
              <span className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--emerald)' }}>
                <span className="live-beacon" aria-hidden="true" />
                <span>{isAdmin ? 'Desk Online' : 'Portal Active'}</span>
              </span>
              {isAdmin && pendingJoinCount > 0 && (
                <span
                  className="px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                  style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}
                >
                  {pendingJoinCount} Req
                </span>
              )}
            </div>
          </div>

          {/* Navigation Groups */}
          <nav className="p-3.5 space-y-5">
            {navGroups.map((group) => (
              <div key={group.label}>
                <div
                  className="px-3 mb-2 font-mono text-[10px] font-semibold tracking-widest uppercase"
                  style={{ color: 'var(--text-mute)' }}
                >
                  {group.label}
                </div>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                          `flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                            isActive ? 'shadow-sm' : 'hover:translate-x-0.5'
                          }`
                        }
                        style={({ isActive }) =>
                          isActive
                            ? {
                                background: isAdmin
                                  ? 'linear-gradient(90deg, var(--violet-soft), transparent)'
                                  : 'linear-gradient(90deg, var(--orange-soft), transparent)',
                                color: 'var(--text)',
                                borderLeft: `3px solid ${
                                  isAdmin ? 'var(--violet)' : 'var(--orange)'
                                }`,
                              }
                            : {
                                color: 'var(--text-mute)',
                                borderLeft: '3px solid transparent',
                              }
                        }
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span
                            className="px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono"
                            style={{
                              background: 'var(--emerald-soft)',
                              color: 'var(--emerald)',
                            }}
                          >
                            {item.badge}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer: Role Switcher + User Identity */}
        <div className="p-3.5 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
          <div className="grid grid-cols-2 gap-1.5">
            <Link
              to={isAdmin ? '/student/dashboard' : '/admin/dashboard'}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition hover:scale-[1.02]"
              style={{
                borderColor: 'var(--border-strong)',
                background: 'var(--surface)',
                color: isAdmin ? 'var(--orange)' : 'var(--violet)',
              }}
            >
              {isAdmin ? (
                <>
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Student</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </>
              )}
            </Link>
            <Link
              to="/"
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium border transition hover:opacity-90"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--surface-alt)',
                color: 'var(--text-mute)',
              }}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Landing</span>
            </Link>
          </div>

          <div
            className="p-3 rounded-xl border text-xs"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white text-xs shrink-0"
                style={{
                  background: isAdmin
                    ? 'linear-gradient(135deg, var(--violet), var(--pink))'
                    : 'linear-gradient(135deg, var(--orange), var(--gold))',
                }}
              >
                {isAdmin ? 'AD' : currentStudent.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-semibold truncate">
                  {isAdmin ? 'Club Coordinator' : currentStudent.name}
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--text-mute)' }}>
                  {isAdmin ? 'CSE Tech Lead Desk' : currentStudent.program}
                </div>
              </div>
            </div>
            {!isAdmin && (
              <div
                className="font-mono text-[11px] mt-2 pt-2 border-t flex items-center justify-between"
                style={{ borderColor: 'var(--border)', color: 'var(--cyan)' }}
              >
                <span>{currentStudent.memberId}</span>
                <span style={{ color: 'var(--gold)' }}>{currentStudent.points} pts</span>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        {/* DESKTOP STICKY HEADER */}
        <header
          className="hidden lg:flex h-16 px-8 border-b sticky top-0 z-30 items-center justify-between gap-4 glass-panel"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 text-xs">
            <span style={{ color: 'var(--text-mute)' }}>
              {isAdmin ? 'Admin Console' : 'Student Portal'}
            </span>
            <span style={{ color: 'var(--border-strong)' }}>/</span>
            <span className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              {currentItem?.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5 relative">
            {/* Notification Bell */}
            <button
              type="button"
              onClick={toggleNotifications}
              aria-label="Notifications"
              className="btn-ghost w-9 h-9 relative"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                  style={{ background: 'var(--orange)' }}
                />
              )}
            </button>

            <NotificationPopover
              isOpen={notifOpen}
              unreadCount={unreadCount}
              notifications={visibleNotifications}
              authToken={authToken}
              error={notificationError}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onSelect={handleNotificationClick}
            />

            {/* Quick Action Pill */}
            {!isAdmin ? (
              <Link
                to="/student/pass"
                className="px-3 py-1.5 rounded-xl border font-mono text-xs font-semibold flex items-center gap-1.5 transition hover:scale-[1.02]"
                style={{
                  borderColor: 'var(--gold)',
                  color: 'var(--gold)',
                  background: 'var(--gold-soft)',
                }}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{currentStudent.memberId}</span>
              </Link>
            ) : (
              <Link
                to="/admin/attendance"
                className="px-3 py-1.5 rounded-xl border font-mono text-xs font-semibold flex items-center gap-1.5 transition hover:scale-[1.02]"
                style={{
                  borderColor: 'var(--violet)',
                  color: 'var(--violet)',
                  background: 'var(--violet-soft)',
                }}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR Check-In Desk</span>
              </Link>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="btn-ghost px-3 py-1.5 text-xs"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" style={{ color: 'var(--violet)' }} />
                  <span>Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Reset Demo Data"
              aria-label="Reset Demo Data"
              className="btn-ghost w-9 h-9"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            {showLogout && (
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="btn-ghost w-9 h-9"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* MOBILE STICKY TOP HEADER (< 900px) */}
        <header
          className="flex lg:hidden items-center justify-between h-14 px-4 border-b sticky top-0 z-30 glass-panel"
          style={{ borderColor: 'var(--border)' }}
        >
          <Link to="/" className="flex items-center gap-2">
            <BrandMark size={26} />
            <div>
              <div className="font-display font-bold text-sm leading-none">
                GNIOT CSE
              </div>
              <div
                className="font-mono text-[9px] tracking-widest uppercase mt-0.5"
                style={{ color: isAdmin ? 'var(--violet)' : 'var(--orange)' }}
              >
                {isAdmin ? 'Admin' : 'Student'}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-1.5">
            <Link
              to={isAdmin ? '/admin/attendance' : '/student/pass'}
              aria-label="Event Pass or Scanner"
              className="btn-ghost w-9 h-9"
              style={{ color: 'var(--gold)' }}
            >
              <QrCode className="w-4 h-4" />
            </Link>
            <div className="relative">
              <button
                type="button"
                onClick={toggleNotifications}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="btn-ghost w-9 h-9 relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                    style={{ background: 'var(--orange)' }}
                  />
                )}
              </button>
              <NotificationPopover
                isOpen={notifOpen}
                mobile
                unreadCount={unreadCount}
                notifications={visibleNotifications}
                authToken={authToken}
                error={notificationError}
                onMarkAllRead={handleMarkAllNotificationsRead}
                onSelect={handleNotificationClick}
              />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="btn-ghost w-9 h-9"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open Navigation Menu"
              className="btn-ghost w-9 h-9"
            >
              <Menu className="w-4 h-4" />
            </button>
            {authToken && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="btn-ghost w-9 h-9"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* MAIN PAGE VIEW */}
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12">
          <div key={location.pathname} className="anim-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* MOBILE BOTTOM BAR (< 900px) */}
      <nav
        aria-label="Mobile Navigation"
        className="grid lg:hidden grid-cols-4 h-16 border-t fixed inset-x-0 bottom-0 z-30 glass-panel"
        style={{ borderColor: 'var(--border)' }}
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const isMenu = tab.action === 'menu';
          const isActive = isMenu
            ? drawerOpen
            : location.pathname === tab.to && !drawerOpen;

          if (isMenu) {
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium"
                style={{ color: isActive ? 'var(--cyan)' : 'var(--text-mute)' }}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={tab.label}
              to={tab.to}
              className="relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium"
              style={{
                color: isActive
                  ? isAdmin
                    ? 'var(--violet)'
                    : 'var(--orange)'
                  : 'var(--text-mute)',
              }}
            >
              {isActive && (
                <span
                  className="absolute top-0 inset-x-4 h-[2.5px] rounded-full"
                  style={{
                    background: isAdmin ? 'var(--violet)' : 'var(--orange)',
                  }}
                />
              )}
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* MOBILE SLIDE-OVER DRAWER */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="w-[285px] max-w-[85%] h-full border-r flex flex-col justify-between overflow-y-auto anim-drawer-enter"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div>
              <div
                className="h-14 px-4 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="font-display font-bold text-sm">
                  {isAdmin ? 'Admin Console' : 'Student Portal'}
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close Menu"
                  className="p-1.5 rounded-lg"
                  style={{ color: 'var(--text-mute)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 space-y-5">
                {navGroups.map((group) => (
                  <div key={group.label}>
                    <div
                      className="px-2.5 mb-1.5 font-mono text-[10px] font-semibold tracking-widest"
                      style={{ color: 'var(--text-mute)' }}
                    >
                      {group.label}
                    </div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium"
                            style={({ isActive }) =>
                              isActive
                                ? {
                                    background: isAdmin
                                      ? 'var(--violet-soft)'
                                      : 'var(--orange-soft)',
                                    color: 'var(--text)',
                                    borderLeft: `3px solid ${
                                      isAdmin ? 'var(--violet)' : 'var(--orange)'
                                    }`,
                                  }
                                : { color: 'var(--text-mute)' }
                            }
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t space-y-2.5" style={{ borderColor: 'var(--border)' }}>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={isAdmin ? '/student/dashboard' : '/admin/dashboard'}
                  className="btn-ghost py-2 text-xs font-semibold"
                >
                  {isAdmin ? 'Student View' : 'Admin View'}
                </Link>
                <Link to="/" className="btn-ghost py-2 text-xs">
                  Landing
                </Link>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="btn-ghost w-full py-2 text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo State</span>
              </button>
            </div>
          </div>

          <div
            className="flex-1"
            style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(3px)' }}
            onClick={() => setDrawerOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
