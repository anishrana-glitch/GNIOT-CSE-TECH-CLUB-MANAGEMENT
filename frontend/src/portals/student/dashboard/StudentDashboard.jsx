import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CalendarCheck,
  CheckCircle2,
  Flame,
  QrCode,
  Radio,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { getCategoryAccent } from '../../../utils/accentMap';
import { AnimatedCounter } from '../../../components/common/AnimatedCounter';
import { QrMatrix } from '../../../components/common/QrMatrix';
import { StatusBadge } from '../../../components/common/StatusBadge';

const CATEGORIES = ['All', 'Systems', 'Web/3D', 'AI/ML', 'Security'];

export function StudentDashboard() {
  const {
    currentStudent,
    liveEvent,
    upcomingEvents,
    studentRegistrations,
    studentCertificates,
    isRegisteredFor,
    getRegistration,
    toggleEventRegistration,
    toggleCheckIn,
  } = useClubData();
  const { showToast } = useToast();

  const [categoryFilter, setCategoryFilter] = useState('All');

  const liveReg = liveEvent ? getRegistration(liveEvent.id) : null;
  const isCheckedIn = !!liveReg?.checkedIn;

  const filteredUpcoming =
    categoryFilter === 'All'
      ? upcomingEvents
      : upcomingEvents.filter((ev) => ev.category === categoryFilter);

  const handleCheckIn = () => {
    if (!liveEvent) return;
    const next = toggleCheckIn(liveEvent.id);
    showToast(
      next
        ? `Checked in at ${liveEvent.venue} (Seat ${currentStudent.seat})! +50 pts`
        : 'Check-in status cleared',
      next ? 'success' : 'info'
    );
  };

  const handleToggleReg = (ev) => {
    const added = toggleEventRegistration(ev.id);
    showToast(
      added
        ? `Registered for ${ev.title}`
        : `Cancelled registration for ${ev.title}`,
      added ? 'success' : 'info'
    );
  };

  const stats = [
    {
      label: 'Events Attended',
      value: currentStudent.attended,
      padZero: true,
      icon: CalendarCheck,
      color: 'var(--gold)',
      soft: 'var(--gold-soft)',
    },
    {
      label: 'My Certificates',
      value: studentCertificates.length,
      padZero: true,
      icon: Award,
      color: 'var(--cyan)',
      soft: 'var(--cyan-soft)',
    },
    {
      label: 'Active Passes',
      value: studentRegistrations.length,
      padZero: true,
      icon: Ticket,
      color: 'var(--orange)',
      soft: 'var(--orange-soft)',
    },
    {
      label: 'Club Points',
      value: currentStudent.points,
      padZero: false,
      icon: Flame,
      color: 'var(--violet)',
      soft: 'var(--violet-soft)',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section
        className="vibrant-card p-6 relative overflow-hidden"
        style={{
          background:
            'linear-gradient(125deg, var(--surface) 0%, var(--surface-alt) 100%)',
        }}
      >
        <div
          className="absolute top-0 inset-x-0 h-1"
          style={{
            background: 'linear-gradient(90deg, var(--orange), var(--gold), var(--cyan), var(--violet))',
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono mb-2" style={{ color: 'var(--cyan)' }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{currentStudent.track.toUpperCase()}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, <span className="anim-gradient-text">{currentStudent.name}</span>
            </h1>
            <p className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--text-mute)' }}>
              {currentStudent.program} · Roll{' '}
              <span className="font-mono">{currentStudent.roll}</span> · Seat{' '}
              <span className="font-mono font-semibold" style={{ color: 'var(--gold)' }}>
                {currentStudent.seat}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/student/upcoming" className="btn-vibrant shimmer-surface px-4 py-2.5 text-xs">
              <span>Explore Events</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link to="/student/pass" className="btn-ghost px-4 py-2.5 text-xs font-semibold">
              <QrCode className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
              <span>Open Pass</span>
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Personal Activity Summary">
        {stats.map((st) => {
          const Icon = st.icon;
          return (
            <div key={st.label} className="vibrant-card p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <div className="font-display text-2xl sm:text-3xl font-bold leading-none" style={{ color: st.color }}>
                  <AnimatedCounter value={st.value} padZero={st.padZero} />
                </div>
                <div className="text-xs mt-2 font-medium" style={{ color: 'var(--text-mute)' }}>
                  {st.label}
                </div>
              </div>
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: st.soft, color: st.color }}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Main Asymmetric Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-6">
          {/* Current Event Highlight Box */}
          {liveEvent && (
            <section
              className="vibrant-card p-5 sm:p-6 relative overflow-hidden"
              style={{
                borderLeft: '4px solid var(--orange)',
                background: 'linear-gradient(135deg, var(--surface-tint), var(--surface))',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <StatusBadge label="LIVE NOW" accent="emerald" pulse />
                    <span className="text-xs font-mono" style={{ color: 'var(--text-mute)' }}>
                      {liveEvent.venue} · {liveEvent.time}
                    </span>
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold">
                    {liveEvent.title}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
                    Mentor: {liveEvent.mentor}
                  </p>
                </div>

                <div className="flex sm:flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCheckIn}
                    className={`px-4 py-2.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition ${
                      isCheckedIn ? 'border' : 'btn-vibrant shimmer-surface'
                    }`}
                    style={
                      isCheckedIn
                        ? {
                            background: 'var(--emerald-soft)',
                            borderColor: 'var(--emerald)',
                            color: 'var(--emerald)',
                          }
                        : undefined
                    }
                  >
                    {isCheckedIn ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Checked In</span>
                      </>
                    ) : (
                      <>
                        <Radio className="w-4 h-4" />
                        <span>Check In Now</span>
                      </>
                    )}
                  </button>
                  <Link
                    to="/student/current"
                    className="btn-ghost px-3 py-2 text-xs text-center"
                  >
                    Session Details
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* Upcoming Events Panel */}
          <section className="vibrant-card overflow-hidden">
            <div
              className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <div>
                <h2 className="font-display text-base font-bold">Upcoming Events</h2>
                <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
                  Quick-register directly from your dashboard
                </p>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {CATEGORIES.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0"
                      style={
                        active
                          ? {
                              background: 'linear-gradient(135deg, var(--orange), #FF3D71)',
                              color: '#FFFFFF',
                            }
                          : {
                              background: 'var(--surface-alt)',
                              color: 'var(--text-mute)',
                            }
                      }
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {filteredUpcoming.map((ev) => {
                const isReg = isRegisteredFor(ev.id);
                const token = getCategoryAccent(ev.category);
                const left = Math.max(0, ev.capacity - ev.registeredCount);

                return (
                  <div
                    key={ev.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition hover:bg-white/[0.02]"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{ background: token.soft, color: token.color }}
                        >
                          {ev.category}
                        </span>
                        <span className="font-mono text-[11px]" style={{ color: 'var(--text-mute)' }}>
                          {ev.date} · {ev.venue}
                        </span>
                      </div>
                      <div className="text-sm font-bold leading-snug">{ev.title}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-mute)' }}>
                        {left} seats remaining of {ev.capacity}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleReg(ev)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold shrink-0 transition ${
                        isReg ? 'border' : 'btn-cyber'
                      }`}
                      style={
                        isReg
                          ? {
                              background: 'var(--emerald-soft)',
                              borderColor: 'var(--emerald)',
                              color: 'var(--emerald)',
                            }
                          : undefined
                      }
                    >
                      {isReg ? 'Registered ✓' : 'Register'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Mini Event Pass */}
          <section className="vibrant-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--gold)' }}>
                Digital Event Pass
              </span>
              <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
                Seat <strong style={{ color: 'var(--text)' }}>{currentStudent.seat}</strong>
              </span>
            </div>

            <div className="flex items-center gap-4">
              <QrMatrix seed={`${currentStudent.memberId}-${liveEvent?.id}`} size={84} />
              <div className="min-w-0 space-y-1">
                <div className="font-mono text-sm font-bold" style={{ color: 'var(--cyan)' }}>
                  {currentStudent.memberId}
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--text-mute)' }}>
                  {liveEvent?.venue || 'Block II Lab 304'}
                </div>
                <StatusBadge
                  label={isCheckedIn ? 'Gate Verified' : 'Ready for Scan'}
                  accent={isCheckedIn ? 'emerald' : 'gold'}
                />
              </div>
            </div>

            <Link to="/student/pass" className="btn-ghost w-full py-2.5 text-xs font-semibold">
              <span>Open Full QR Pass</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </section>

          {/* Quick Access Menu */}
          <section className="vibrant-card overflow-hidden">
            <div
              className="px-5 py-3 border-b font-mono text-[11px] uppercase tracking-wider"
              style={{ borderColor: 'var(--border)', color: 'var(--text-mute)' }}
            >
              Portal Quick Access
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {[
                { to: '/student/upcoming', label: 'Upcoming Events', color: 'var(--cyan)' },
                { to: '/student/current', label: 'Current Events (Live)', color: 'var(--emerald)' },
                { to: '/student/registration', label: 'Event Registration', color: 'var(--orange)' },
                { to: '/student/pass', label: 'Event Pass', color: 'var(--gold)' },
                { to: '/student/gallery', label: 'Event Gallery', color: 'var(--violet)' },
                { to: '/student/certificates', label: 'My Certificates', color: 'var(--pink)' },
                { to: '/student/profile', label: 'My Profile', color: 'var(--cyan)' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="px-5 py-3 flex items-center justify-between text-xs font-semibold transition hover:translate-x-1"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="w-3.5 h-3.5" style={{ color: item.color }} />
                </Link>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
