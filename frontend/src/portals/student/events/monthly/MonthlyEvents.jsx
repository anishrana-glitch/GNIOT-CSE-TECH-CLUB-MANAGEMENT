import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { CalendarDays, MapPin } from 'lucide-react';
import { useAuth } from '../../../../context/AuthContext';
import apiClient from '../../../../services/apiClient';

function requestError(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).join(' ');
  return detail || 'Could not load events. Check the backend connection and try again.';
}

function hasActiveRegistration(registration) {
  return registration && !['cancelled', 'rejected'].includes(registration.status);
}

function EventsList({ month = null }) {
  const { isGuest, isStudent, isAuthenticated } = useAuth();
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingEventId, setSavingEventId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const eventRequest = apiClient.get('/events', {
          params: { status: 'published', visibility: 'public', page_size: 100 },
        });
        const registrationRequest = isStudent
          ? apiClient.get('/registrations/my')
          : Promise.resolve({ data: [] });
        const [eventResponse, registrationResponse] = await Promise.all([
          eventRequest,
          registrationRequest,
        ]);
        if (!active) return;
        setEvents(eventResponse.data.items || []);
        setRegistrations(registrationResponse.data || []);
      } catch (requestFailure) {
        if (active) setError(requestError(requestFailure));
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [isStudent]);

  const visibleEvents = useMemo(
    () =>
      [...events]
        .filter((event) => !month || event.starts_at.slice(0, 7) === month)
        .sort((left, right) => new Date(left.starts_at) - new Date(right.starts_at)),
    [events, month]
  );

  const updateRegistration = async (event) => {
    if (savingEventId !== null) return;
    const registration = registrations.find(
      (item) => item.event_id === event.id && hasActiveRegistration(item)
    );
    setSavingEventId(event.id);
    setError('');
    try {
      if (registration) {
        await apiClient.delete(`/events/${event.id}/register`);
        setRegistrations((current) => current.filter((item) => item.event_id !== event.id));
        if (['registered', 'approved'].includes(registration.status)) {
          setEvents((current) => current.map((item) => (
            item.id === event.id
              ? { ...item, registered_count: Math.max(0, item.registered_count - 1) }
              : item
          )));
        }
      } else {
        const { data } = await apiClient.post(`/events/${event.id}/register`);
        setRegistrations((current) => [
          ...current.filter((item) => item.event_id !== event.id),
          { id: data.registration_id, event_id: event.id, status: data.status },
        ]);
        if (['registered', 'approved'].includes(data.status)) {
          setEvents((current) => current.map((item) => (
            item.id === event.id
              ? { ...item, registered_count: item.registered_count + 1 }
              : item
          )));
        }
      }
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setSavingEventId(null);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <p className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--violet)' }}>
            Club Calendar
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            {month || 'Published Events'}
          </h1>
          {month && <Link to="/student/events" className="text-xs underline">All events</Link>}
        </div>
        <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
          {visibleEvents.length} events
        </span>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </p>
      )}

      {loading ? (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
          Loading published events…
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
          No published events are scheduled{month ? ' for this month' : ''}.
        </div>
      ) : (
        <div className="grid gap-4">
          {visibleEvents.map((event) => {
            const registration = registrations.find(
              (item) => item.event_id === event.id && hasActiveRegistration(item)
            );
            const remaining = event.capacity == null
              ? null
              : Math.max(0, event.capacity - event.registered_count);
            return (
              <article key={event.id} className="vibrant-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-2">
                  <p className="font-mono text-xs flex flex-wrap items-center gap-2" style={{ color: 'var(--cyan)' }}>
                    <CalendarDays className="w-3.5 h-3.5" />
                    {new Date(event.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                    <MapPin className="w-3.5 h-3.5 ml-1" />
                    {event.venue}
                  </p>
                  <h2 className="font-display text-lg font-bold">{event.title}</h2>
                  <p className="text-sm" style={{ color: 'var(--text-mute)' }}>
                    {event.description || 'Details will be shared by the event organizers.'}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
                    {event.registered_count} registered
                    {remaining == null ? '' : ` · ${remaining} seats remaining`}
                  </p>
                </div>
                {isStudent && event.status === 'published' && (
                  <button
                    type="button"
                    disabled={savingEventId !== null}
                    onClick={() => updateRegistration(event)}
                    className={registration ? 'btn-ghost px-4 py-2 text-xs' : 'btn-vibrant px-4 py-2 text-xs'}
                  >
                    {savingEventId === event.id ? 'Saving…' : registration ? 'Cancel registration' : 'Register'}
                  </button>
                )}
                {isGuest && (
                  <Link
                    to={isAuthenticated ? '/student/profile' : '/'}
                    className="btn-ghost px-4 py-2 text-xs"
                  >
                    {isAuthenticated ? 'Verify GNIOT email' : 'Sign up to register'}
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MonthlyEvents() {
  return <EventsList />;
}

export function MonthlyEventsMonth() {
  const { month } = useParams();
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  if (!validMonth) return <Navigate to="/student/events" replace />;
  return <EventsList month={month} />;
}
