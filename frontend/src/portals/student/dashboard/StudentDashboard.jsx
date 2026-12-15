import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CalendarCheck,
  Ticket,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { AnimatedCounter } from '../../../components/common/AnimatedCounter';
import apiClient from '../../../services/apiClient';

function errorMessage(error, fallback) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).join(' ');
  return detail || fallback;
}

function formatEventDate(value) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function isActiveRegistration(registration) {
  return !['cancelled', 'rejected'].includes(registration.status);
}

export function StudentDashboard() {
  const { isGuest, isStudent, isAuthenticated, session } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingEventId, setSavingEventId] = useState(null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    const requests = [
      isAuthenticated
        ? apiClient.get('/profile')
        : Promise.resolve({ data: null }),
      apiClient.get('/events', {
        params: { status: 'published', visibility: 'public', page_size: 100 },
      }),
      isStudent ? apiClient.get('/registrations/my') : Promise.resolve({ data: [] }),
      isStudent ? apiClient.get('/certificates/my') : Promise.resolve({ data: [] }),
    ];
    return Promise.allSettled(requests);
  }, [isAuthenticated, isStudent]);

  const applyDashboardResults = useCallback((results) => {
    const failures = [];

    if (results[0].status === 'fulfilled') {
      setProfile(results[0].value.data);
    } else {
      failures.push(errorMessage(results[0].reason, 'Could not load your profile.'));
    }
    if (results[1].status === 'fulfilled') {
      setEvents(results[1].value.data.items || []);
    } else {
      failures.push(errorMessage(results[1].reason, 'Could not load events.'));
    }
    if (results[2].status === 'fulfilled') {
      setRegistrations(results[2].value.data);
    } else {
      failures.push(errorMessage(results[2].reason, 'Could not load your registrations.'));
    }
    if (results[3].status === 'fulfilled') {
      setCertificates(results[3].value.data);
    } else {
      failures.push(errorMessage(results[3].reason, 'Could not load your certificates.'));
    }

    setError(failures.join(' '));
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    loadDashboard().then((results) => {
      if (active) applyDashboardResults(results);
    });
    return () => {
      active = false;
    };
  }, [applyDashboardResults, loadDashboard]);

  const activeRegistrations = useMemo(
    () => registrations.filter(isActiveRegistration),
    [registrations]
  );
  const nextEvents = useMemo(
    () =>
      [...events]
        .sort((left, right) => new Date(left.starts_at) - new Date(right.starts_at))
        .slice(0, 5),
    [events]
  );
  const attendedCount = registrations.filter((item) => item.checked_in).length;
  const displayName =
    profile?.full_name ||
    session?.user?.student_profile?.full_name ||
    session?.user?.full_name ||
    session?.user?.email?.split('@')[0] ||
    null;
  const identifier =
    profile?.student_identifier ||
    session?.user?.student_profile?.student_identifier ||
    session?.user?.email ||
    'Account';

  const handleRegistration = async (event, registration) => {
    if (!isStudent || savingEventId !== null) return;
    setSavingEventId(event.id);
    setError('');
    try {
      if (registration) {
        await apiClient.delete(`/events/${event.id}/register`);
        showToast(`Registration cancelled for ${event.title}`);
      } else {
        const { data } = await apiClient.post(`/events/${event.id}/register`);
        showToast(data.message || `Registered for ${event.title}`);
      }
      applyDashboardResults(await loadDashboard());
    } catch (requestError) {
      setError(errorMessage(requestError, 'Could not update your registration.'));
    } finally {
      setSavingEventId(null);
    }
  };

  const stats = [
    { label: 'Events Attended', value: attendedCount, icon: CalendarCheck },
    { label: 'My Certificates', value: certificates.length, icon: Award },
    { label: 'Active Registrations', value: activeRegistrations.length, icon: Ticket },
  ];

  return (
    <div className="space-y-6">
      <section className="vibrant-card p-6 relative overflow-hidden">
        <div
          className="absolute top-0 inset-x-0 h-1"
          style={{ background: 'linear-gradient(90deg, var(--orange), var(--gold), var(--cyan), var(--violet))' }}
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono mb-2" style={{ color: 'var(--cyan)' }}>
              {isStudent ? 'STUDENT PORTAL' : isGuest ? 'GUEST ACCOUNT' : 'PUBLIC PREVIEW'}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {displayName ? (
                <>Welcome, <span className="anim-gradient-text">{displayName}</span></>
              ) : (
                'Welcome to your dashboard'
              )}
            </h1>
            <p className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--text-mute)' }}>
              {identifier}
              {profile?.program ? ` · ${profile.program}` : ''}
              {profile?.year ? ` · ${profile.year}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/student/events" className="btn-vibrant shimmer-surface px-4 py-2.5 text-xs">
              Explore Events <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            {isStudent && (
              <Link to="/student/pass" className="btn-ghost px-4 py-2.5 text-xs font-semibold">
                <Ticket className="w-3.5 h-3.5" /> My Registrations
              </Link>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </div>
      )}

      {isStudent && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Personal activity summary">
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label} className="vibrant-card p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-display text-2xl font-bold" style={{ color: 'var(--cyan)' }}>
                  <AnimatedCounter value={value} padZero />
                </div>
                <div className="text-xs mt-1 font-medium" style={{ color: 'var(--text-mute)' }}>{label}</div>
              </div>
              <Icon className="w-5 h-5" style={{ color: 'var(--orange)' }} />
            </div>
          ))}
        </section>
      )}

      <section className="vibrant-card overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="font-display text-base font-bold">Upcoming Events</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>
            Live events published by the club
          </p>
        </div>
        {loading ? (
          <p className="px-5 py-8 text-sm" style={{ color: 'var(--text-mute)' }}>Loading events…</p>
        ) : nextEvents.length === 0 ? (
          <p className="px-5 py-8 text-sm" style={{ color: 'var(--text-mute)' }}>No upcoming published events yet.</p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {nextEvents.map((event) => {
              const registration = activeRegistrations.find((item) => item.event_id === event.id);
              const remaining = event.capacity == null
                ? null
                : Math.max(0, event.capacity - event.registered_count);
              const canRegister = isStudent && event.status === 'published';
              return (
                <article key={event.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="font-mono text-[11px]" style={{ color: 'var(--text-mute)' }}>
                      {formatEventDate(event.starts_at)} · {event.venue}
                    </p>
                    <h3 className="text-sm font-bold">{event.title}</h3>
                    <p className="text-xs line-clamp-2" style={{ color: 'var(--text-mute)' }}>
                      {event.description || 'Details will be shared by the event organizers.'}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--text-mute)' }}>
                      {remaining == null ? `${event.registered_count} registered` : `${remaining} seats remaining`}
                    </p>
                  </div>
                  {canRegister ? (
                    <button
                      type="button"
                      disabled={savingEventId !== null}
                      onClick={() => handleRegistration(event, registration)}
                      className={registration ? 'btn-ghost px-4 py-2 text-xs' : 'btn-cyber px-4 py-2 text-xs'}
                    >
                      {savingEventId === event.id ? 'Saving…' : registration ? 'Cancel registration' : 'Register'}
                    </button>
                  ) : isGuest ? (
                    <Link to={isAuthenticated ? '/student/profile' : '/'} className="btn-ghost px-4 py-2 text-xs">
                      {isAuthenticated ? 'Verify GNIOT email' : 'Sign up to register'}
                    </Link>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
