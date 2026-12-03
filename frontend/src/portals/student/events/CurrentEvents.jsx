import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, MapPin, QrCode, Radio, UserCheck } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { StatusBadge } from '../../../components/common/StatusBadge';

export function CurrentEvents() {
  const {
    events,
    currentStudent,
    getRegistration,
    toggleCheckIn,
  } = useClubData();
  const { showToast } = useToast();

  const liveEvents = events.filter((e) => e.status === 'live');

  const handleCheckIn = (ev) => {
    const next = toggleCheckIn(ev.id);
    showToast(
      next
        ? `Checked into ${ev.title} at ${ev.venue}`
        : `Check-in cleared for ${ev.title}`,
      next ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest flex items-center gap-2" style={{ color: 'var(--emerald)' }}>
            <span className="live-beacon" aria-hidden="true" />
            <span>Live Campus Sessions</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Current Events</h1>
        </div>
        <Link to="/student/pass" className="btn-ghost px-4 py-2 text-xs font-semibold">
          <QrCode className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
          <span>My QR Event Pass</span>
        </Link>
      </div>

      {liveEvents.length === 0 ? (
        <div className="vibrant-card p-10 text-center space-y-3">
          <div className="text-base font-semibold">No sessions are live right now</div>
          <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
            Check Upcoming Events to reserve your seat or switch to Admin Console to promote an event to Live.
          </p>
          <Link to="/student/upcoming" className="btn-vibrant inline-flex px-4 py-2 text-xs">
            Browse Upcoming Events
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {liveEvents.map((ev) => {
            const reg = getRegistration(ev.id);
            const checkedIn = !!reg?.checkedIn;

            return (
              <section
                key={ev.id}
                className="vibrant-card p-6 space-y-6 relative overflow-hidden"
                style={{ borderLeft: '4px solid var(--orange)' }}
              >
                {/* Header bar */}
                <div
                  className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <StatusBadge
                    label={checkedIn ? 'Checked In · Verified' : 'Check-In Gate Open'}
                    accent={checkedIn ? 'emerald' : 'orange'}
                    pulse={!checkedIn}
                  />
                  <div className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
                    {ev.date} · {ev.time}
                  </div>
                </div>

                {/* Title & Seat Info */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  <div className="md:col-span-8 space-y-2">
                    <h2 className="font-display text-xl sm:text-2xl font-bold">{ev.title}</h2>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-mute)' }}>
                      {ev.summary}
                    </p>
                    <div className="flex flex-wrap gap-4 pt-2 text-xs" style={{ color: 'var(--text-mute)' }}>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--orange)' }} />
                        {ev.venue}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--cyan)' }} />
                        Lead: {ev.mentor}
                      </span>
                    </div>
                  </div>

                  <div
                    className="md:col-span-4 p-4 rounded-xl border space-y-2 text-xs"
                    style={{ background: 'var(--surface-alt)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-mute)' }}>Assigned Seat</span>
                      <span className="font-mono font-bold" style={{ color: 'var(--gold)' }}>
                        {reg?.seat || currentStudent.seat}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-mute)' }}>Member ID</span>
                      <span className="font-mono">{currentStudent.memberId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-mute)' }}>Attendance</span>
                      <span className="font-semibold" style={{ color: checkedIn ? 'var(--emerald)' : 'var(--orange)' }}>
                        {checkedIn ? 'Present' : 'Pending Scan'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Room Schedule */}
                {ev.schedule?.length > 0 && (
                  <div className="pt-2">
                    <div className="font-mono text-[11px] uppercase tracking-wider mb-3 flex items-center gap-1.5" style={{ color: 'var(--text-mute)' }}>
                      <Clock className="w-3.5 h-3.5" style={{ color: 'var(--cyan)' }} />
                      <span>Room Timeline</span>
                    </div>
                    <div className="space-y-2.5">
                      {ev.schedule.map((row, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          style={{
                            background: row.active ? 'var(--orange-soft)' : 'var(--bg)',
                            borderColor: row.active ? 'var(--orange)' : 'var(--border)',
                          }}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="font-mono font-bold w-20 shrink-0"
                              style={{ color: row.active ? 'var(--orange)' : 'var(--gold)' }}
                            >
                              {row.slot}
                            </span>
                            <span className="font-medium">{row.item}</span>
                          </div>
                          {row.active && <StatusBadge label="In Progress" accent="orange" pulse />}
                          {row.done && <StatusBadge label="Completed" accent="emerald" />}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleCheckIn(ev)}
                    className={`px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                      checkedIn ? 'border' : 'btn-vibrant shimmer-surface'
                    }`}
                    style={
                      checkedIn
                        ? {
                            background: 'var(--emerald-soft)',
                            borderColor: 'var(--emerald)',
                            color: 'var(--emerald)',
                          }
                        : undefined
                    }
                  >
                    {checkedIn ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Checked In (Seat {reg?.seat || currentStudent.seat})</span>
                      </>
                    ) : (
                      <>
                        <Radio className="w-4 h-4" />
                        <span>Check In Now</span>
                      </>
                    )}
                  </button>

                  <Link to="/student/pass" className="btn-ghost px-5 py-2.5 text-xs font-semibold">
                    <QrCode className="w-4 h-4" style={{ color: 'var(--gold)' }} />
                    <span>Open Digital Pass</span>
                  </Link>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
