import { Link } from 'react-router-dom';
import {
  Award,
  CalendarCheck,
  Check,
  MessageSquare,
  Plus,
  ScanLine,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { AnimatedCounter } from '../../../components/common/AnimatedCounter';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { getCategoryAccent } from '../../../utils/accentMap';

export function AdminDashboard() {
  const {
    events,
    members,
    registrations,
    certificates,
    joinRequests,
    suggestions,
    handleJoinRequest,
  } = useClubData();
  const { showToast } = useToast();

  const pendingReqs = joinRequests.filter((r) => r.status === 'pending');
  const checkedInCount = registrations.filter((r) => r.checkedIn).length;
  const checkInRate = registrations.length
    ? Math.round((checkedInCount / registrations.length) * 100)
    : 0;

  const trackCounts = members.reduce((acc, m) => {
    acc[m.track] = (acc[m.track] || 0) + 1;
    return acc;
  }, {});

  const kpis = [
    {
      label: 'Active Members',
      value: members.length,
      icon: Users,
      color: 'var(--cyan)',
      soft: 'var(--cyan-soft)',
    },
    {
      label: 'Active Events',
      value: events.length,
      icon: CalendarCheck,
      color: 'var(--orange)',
      soft: 'var(--orange-soft)',
    },
    {
      label: 'Check-In Rate',
      value: checkInRate,
      suffix: '%',
      icon: TrendingUp,
      color: 'var(--emerald)',
      soft: 'var(--emerald-soft)',
    },
    {
      label: 'Certificates Issued',
      value: certificates.length,
      icon: Award,
      color: 'var(--violet)',
      soft: 'var(--violet-soft)',
    },
  ];

  const onDecision = (req, decision) => {
    handleJoinRequest(req.id, decision);
    showToast(
      decision === 'approved'
        ? `Approved ${req.fullName} — new Member ID generated!`
        : `Declined request from ${req.fullName}`,
      decision === 'approved' ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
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
            background: 'linear-gradient(90deg, var(--violet), var(--cyan), var(--emerald), var(--orange))',
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono mb-2" style={{ color: 'var(--violet)' }}>
              <ShieldCheck className="w-4 h-4" />
              <span>ORGANIZER COMMAND CENTER</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              GNIOT CSE Admin Console
            </h1>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-mute)' }}>
              Changes made here sync in real time with the Student Portal &amp; Public Landing Page.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/admin/events" className="btn-cyber shimmer-surface px-4 py-2.5 text-xs">
              <Plus className="w-3.5 h-3.5" />
              <span>Create Event</span>
            </Link>
            <Link to="/admin/attendance" className="btn-vibrant shimmer-surface px-4 py-2.5 text-xs">
              <ScanLine className="w-3.5 h-3.5" />
              <span>QR Check-In</span>
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="vibrant-card p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <div className="font-display text-2xl sm:text-3xl font-bold leading-none" style={{ color: item.color }}>
                  <AnimatedCounter value={item.value} suffix={item.suffix || ''} />
                </div>
                <div className="text-xs mt-2 font-medium" style={{ color: 'var(--text-mute)' }}>
                  {item.label}
                </div>
              </div>
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: item.soft, color: item.color }}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Event Registration Bar Chart */}
        <section className="lg:col-span-7 vibrant-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold">Event Capacity &amp; Fill Rate</h2>
              <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
                Live registration utilization across active sessions
              </p>
            </div>
            <Link to="/admin/reports" className="text-xs font-semibold hover:underline" style={{ color: 'var(--cyan)' }}>
              Full Reports →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 items-end pt-4 h-52 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
            {events.slice(0, 5).map((ev, idx) => {
              const pct = Math.min(100, Math.max(12, Math.round((ev.registeredCount / ev.capacity) * 100)));
              const token = getCategoryAccent(ev.category);
              return (
                <div key={ev.id} className="flex flex-col items-center h-full justify-end gap-2">
                  <span className="font-mono text-[11px] font-bold" style={{ color: token.color }}>
                    {pct}%
                  </span>
                  <div className="w-full max-w-[42px] h-32 rounded-t-xl flex items-end overflow-hidden p-1" style={{ background: 'var(--bg)' }}>
                    <div
                      className="w-full rounded-lg anim-bar-grow"
                      style={{
                        height: `${pct}%`,
                        background: token.gradient,
                        animationDelay: `${idx * 90}ms`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-center line-clamp-1 w-full" title={ev.title} style={{ color: 'var(--text-mute)' }}>
                    {ev.id}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Track Breakdown */}
          <div className="space-y-3 pt-1">
            <div className="font-mono text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-mute)' }}>
              Member Track Distribution
            </div>
            {Object.entries(trackCounts).map(([trackName, count]) => {
              const pct = Math.round((count / members.length) * 100);
              return (
                <div key={trackName} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">{trackName}</span>
                    <span className="font-mono" style={{ color: 'var(--cyan)' }}>
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        background: 'linear-gradient(90deg, var(--cyan), var(--violet))',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Column: Pending Requests & Suggestions */}
        <div className="lg:col-span-5 space-y-6">
          {/* Membership Queue */}
          <section className="vibrant-card overflow-hidden">
            <div
              className="px-5 py-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border)' }}
            >
              <span className="font-display font-bold text-sm">Membership Requests</span>
              <StatusBadge
                label={`${pendingReqs.length} Pending`}
                accent={pendingReqs.length > 0 ? 'orange' : 'emerald'}
              />
            </div>

            {pendingReqs.length === 0 ? (
              <div className="p-6 text-center text-xs" style={{ color: 'var(--text-mute)' }}>
                All membership requests reviewed! Submit a new one via the Landing Page &quot;Join the Club&quot; button.
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {pendingReqs.map((req) => (
                  <div key={req.id} className="p-4 space-y-2.5" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">{req.fullName}</div>
                        <div className="text-[11px] font-mono" style={{ color: 'var(--text-mute)' }}>
                          {req.rollNumber} · {req.branchYear}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--cyan)' }}>
                          {req.track}
                        </div>
                      </div>
                      <span className="text-[10px]" style={{ color: 'var(--text-mute)' }}>
                        {req.submittedAt}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onDecision(req, 'approved')}
                        className="flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1"
                        style={{
                          background: 'var(--emerald-soft)',
                          color: 'var(--emerald)',
                          border: '1px solid var(--emerald)',
                        }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDecision(req, 'rejected')}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1"
                        style={{
                          background: 'var(--danger-soft)',
                          color: 'var(--danger)',
                          border: '1px solid var(--danger)',
                        }}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Suggestions Inbox */}
          <section className="vibrant-card overflow-hidden">
            <div
              className="px-5 py-3.5 border-b flex items-center gap-2"
              style={{ borderColor: 'var(--border)' }}
            >
              <MessageSquare className="w-4 h-4" style={{ color: 'var(--gold)' }} />
              <span className="font-display font-bold text-sm">Topic Suggestions</span>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {suggestions.slice(0, 3).map((sug) => (
                <div key={sug.id} className="p-4 text-xs" style={{ borderColor: 'var(--border)' }}>
                  <div className="font-medium leading-relaxed">{sug.text}</div>
                  <div className="mt-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>
                    Received {sug.submittedAt}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
