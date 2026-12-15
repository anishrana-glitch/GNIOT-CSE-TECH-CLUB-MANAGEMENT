import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Copy, Printer, Ticket } from 'lucide-react';
import { GuestGate } from '../../../components/common/GuestGate';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { useAuth } from '../../../context/AuthContext';
import apiClient from '../../../services/apiClient';

function requestError(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).join(' ');
  return detail || 'Could not load your registrations.';
}

export function EventPass() {
  const { isGuest, isStudent } = useAuth();
  const [registrations, setRegistrations] = useState([]);
  const [profile, setProfile] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const loading = isStudent && !loaded;

  useEffect(() => {
    if (!isStudent) return undefined;

    let active = true;
    Promise.all([apiClient.get('/registrations/my'), apiClient.get('/profile')])
      .then(([registrationResponse, profileResponse]) => {
        if (!active) return;
        const activeRegistrations = registrationResponse.data.filter(
          (item) => !['cancelled', 'rejected'].includes(item.status)
        );
        setRegistrations(activeRegistrations);
        setProfile(profileResponse.data);
        setSelectedId((current) => current || activeRegistrations[0]?.id || null);
      })
      .catch((requestFailure) => {
        if (active) setError(requestError(requestFailure));
      })
      .finally(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [isStudent]);

  const selected = useMemo(
    () => registrations.find((registration) => registration.id === selectedId) || registrations[0],
    [registrations, selectedId]
  );

  const copyRegistration = async () => {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(String(selected.id));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy the registration number to your clipboard.');
    }
  };

  if (isGuest) {
    return <GuestGate feature="student event passes" />;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <p className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--gold)' }}>
            Your account registrations
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Event Pass</h1>
        </div>
        <button type="button" onClick={() => window.print()} className="btn-ghost px-4 py-2 text-xs font-semibold no-print">
          <Printer className="w-3.5 h-3.5" /> Print
        </button>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </p>
      )}
      {loading ? (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
          Loading your registrations…
        </div>
      ) : registrations.length === 0 ? (
        <div className="vibrant-card p-10 text-center space-y-3">
          <Ticket className="w-8 h-8 mx-auto" style={{ color: 'var(--gold)' }} />
          <h2 className="font-display font-bold">No active event registrations</h2>
          <p className="text-sm" style={{ color: 'var(--text-mute)' }}>
            When you register for a published event, its details will appear here.
          </p>
          <Link to="/student/events" className="btn-vibrant inline-flex px-4 py-2 text-xs">
            Browse events
          </Link>
        </div>
      ) : (
        <>
          {registrations.length > 1 && (
            <label className="block max-w-xl">
              <span className="block text-xs mb-1.5" style={{ color: 'var(--text-mute)' }}>Select an event</span>
              <select
                value={selected?.id || ''}
                onChange={(event) => setSelectedId(Number(event.target.value))}
                className="w-full rounded-xl border px-3 py-2.5 text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                {registrations.map((registration) => (
                  <option key={registration.id} value={registration.id}>{registration.event_title}</option>
                ))}
              </select>
            </label>
          )}

          {selected && (
            <article className="max-w-2xl mx-auto vibrant-card overflow-hidden">
              <div className="h-1" style={{ background: 'linear-gradient(90deg, var(--orange), var(--gold), var(--cyan))' }} />
              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--gold)' }}>
                      GNIOT CSE TECH CLUB
                    </p>
                    <h2 className="font-display text-2xl font-bold mt-2">{selected.event_title}</h2>
                    <p className="text-sm mt-2" style={{ color: 'var(--text-mute)' }}>
                      {selected.event_date} · {selected.event_time} · {selected.event_venue}
                    </p>
                  </div>
                  <StatusBadge label={selected.status.replaceAll('_', ' ').toUpperCase()} accent={selected.checked_in ? 'emerald' : 'gold'} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2 border-y py-5" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <p className="text-xs" style={{ color: 'var(--text-mute)' }}>Account holder</p>
                    <p className="font-semibold mt-1">{profile?.full_name || 'Student account'}</p>
                    <p className="text-xs mt-1 font-mono" style={{ color: 'var(--cyan)' }}>
                      {profile?.student_identifier || profile?.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs" style={{ color: 'var(--text-mute)' }}>Registration number</p>
                    <p className="font-mono font-bold mt-1">#{selected.id}</p>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>
                      Registered {new Date(selected.registered_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-sm" style={{ color: 'var(--text-mute)' }}>
                  <BadgeCheck className="w-5 h-5 shrink-0" style={{ color: selected.checked_in ? 'var(--emerald)' : 'var(--gold)' }} />
                  <p>
                    {selected.checked_in
                      ? 'Attendance has been recorded for this registration.'
                      : 'This confirms your event registration. Check-in status will update when attendance is recorded by the event team.'}
                  </p>
                </div>

                <button type="button" onClick={copyRegistration} className="btn-ghost px-4 py-2 text-xs no-print">
                  <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied' : 'Copy registration number'}
                </button>
              </div>
            </article>
          )}
        </>
      )}
    </div>
  );
}
