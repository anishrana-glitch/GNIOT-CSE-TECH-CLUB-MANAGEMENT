import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, QrCode, Trash2, Users } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { StatusBadge } from '../../../components/common/StatusBadge';

export function EventRegistration() {
  const {
    events,
    currentStudent,
    studentRegistrations,
    registerWithDetails,
    toggleEventRegistration,
  } = useClubData();
  const { showToast } = useToast();

  const openEvents = events.filter((e) => e.status !== 'completed');
  const [eventId, setEventId] = useState(openEvents[1]?.id || openEvents[0]?.id || '');
  const [mode, setMode] = useState('Solo');
  const [teamRoll, setTeamRoll] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState(currentStudent.github || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    const teamMembers =
      mode === 'Team (2 to 4)'
        ? teamRoll
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    registerWithDetails(eventId, { mode, teamMembers, portfolioUrl });
    const ev = events.find((item) => item.id === eventId);
    showToast(`Registration confirmed (${mode}) for ${ev ? ev.title : eventId}`);
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--orange)' }}>
          Member Enrollment
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Event Registration</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 vibrant-card p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <ClipboardCheck className="w-4 h-4" style={{ color: 'var(--orange)' }} />
            <span className="font-display font-bold text-sm">Enroll in Workshop or Hackathon</span>
          </div>

          <div>
            <label htmlFor="reg-event" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-mute)' }}>
              Select Open Event
            </label>
            <select
              id="reg-event"
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                background: 'var(--bg)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            >
              {openEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.date} · {ev.title} ({ev.status.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reg-mode" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-mute)' }}>
              Participation Mode
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {['Solo', 'Team (2 to 4)'].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setMode(opt)}
                  className="py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition"
                  style={
                    mode === opt
                      ? {
                          background: 'var(--orange-soft)',
                          borderColor: 'var(--orange)',
                          color: 'var(--orange)',
                        }
                      : {
                          background: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--text-mute)',
                        }
                  }
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{opt}</span>
                </button>
              ))}
            </div>
          </div>

          {mode === 'Team (2 to 4)' && (
            <div className="anim-modal-enter">
              <label htmlFor="reg-team" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-mute)' }}>
                Teammate Roll Numbers (comma separated)
              </label>
              <input
                id="reg-team"
                type="text"
                value={teamRoll}
                onChange={(e) => setTeamRoll(e.target.value)}
                placeholder="2401320100089, 2301320100118"
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono"
                style={{
                  background: 'var(--bg)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              />
            </div>
          )}

          <div>
            <label htmlFor="reg-url" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-mute)' }}>
              GitHub or Portfolio URL
            </label>
            <input
              id="reg-url"
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://github.com/username"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                background: 'var(--bg)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            />
          </div>

          <button type="submit" className="btn-vibrant shimmer-surface w-full py-3 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            <span>Submit Registration &amp; Activate Pass</span>
          </button>
        </form>

        {/* Active Registrations */}
        <section className="lg:col-span-5 vibrant-card overflow-hidden">
          <div
            className="px-5 py-4 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border)' }}
          >
            <span className="font-display font-bold text-sm">Your Active Registrations</span>
            <StatusBadge label={`${studentRegistrations.length} Active`} accent="cyan" />
          </div>

          {studentRegistrations.length === 0 ? (
            <div className="p-6 text-center text-xs" style={{ color: 'var(--text-mute)' }}>
              You have no active registrations yet. Select an event on the left to enroll.
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {studentRegistrations.map((reg) => {
                const ev = events.find((item) => item.id === reg.eventId);
                if (!ev) return null;
                return (
                  <div key={reg.id} className="p-4 space-y-2" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold leading-snug">{ev.title}</div>
                        <div className="text-[11px] mt-0.5 font-mono" style={{ color: 'var(--text-mute)' }}>
                          {ev.date} · Seat {reg.seat} · {reg.mode}
                        </div>
                      </div>
                      <StatusBadge
                        label={ev.status === 'live' ? 'LIVE' : 'Confirmed'}
                        accent={ev.status === 'live' ? 'emerald' : 'gold'}
                        pulse={ev.status === 'live'}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <Link
                        to="/student/pass"
                        className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                        style={{ color: 'var(--cyan)' }}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>View Pass</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          toggleEventRegistration(ev.id);
                          showToast(`Removed registration for ${ev.title}`, 'info');
                        }}
                        className="inline-flex items-center gap-1 text-xs hover:underline"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
