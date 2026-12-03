import { Download, Trophy } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { getCategoryAccent } from '../../../utils/accentMap';

export function AdminReports() {
  const { events, members, registrations, certificates } = useClubData();
  const { showToast } = useToast();

  const sortedLeaderboard = [...members].sort((a, b) => b.points - a.points);

  const handleExportCsv = () => {
    const header = 'EventID,Title,Category,Status,Venue,Registered,Capacity\n';
    const rows = events
      .map(
        (e) =>
          `"${e.id}","${e.title}","${e.category}","${e.status}","${e.venue}",${e.registeredCount},${e.capacity}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gniot-cse-tech-club-report.csv';
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported CSV report (gniot-cse-tech-club-report.csv)');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--gold)' }}>
            Insights &amp; Exports
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Analytics &amp; Reports
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="btn-vibrant shimmer-surface px-4 py-2.5 text-xs"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Events CSV</span>
        </button>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="vibrant-card p-5">
          <div className="text-xs" style={{ color: 'var(--text-mute)' }}>Total Seat Reservations</div>
          <div className="font-display text-3xl font-bold mt-1" style={{ color: 'var(--orange)' }}>
            {events.reduce((sum, e) => sum + e.registeredCount, 0)}
          </div>
        </div>
        <div className="vibrant-card p-5">
          <div className="text-xs" style={{ color: 'var(--text-mute)' }}>Verified Check-Ins Logged</div>
          <div className="font-display text-3xl font-bold mt-1" style={{ color: 'var(--emerald)' }}>
            {registrations.filter((r) => r.checkedIn).length}
          </div>
        </div>
        <div className="vibrant-card p-5">
          <div className="text-xs" style={{ color: 'var(--text-mute)' }}>Issued Credentials</div>
          <div className="font-display text-3xl font-bold mt-1" style={{ color: 'var(--cyan)' }}>
            {certificates.length}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Per-Event Turnout */}
        <section className="lg:col-span-7 vibrant-card p-6 space-y-4">
          <h2 className="font-display font-bold text-base">Event Fill Breakdown</h2>
          <div className="space-y-4">
            {events.map((ev) => {
              const token = getCategoryAccent(ev.category);
              const pct = Math.min(100, Math.round((ev.registeredCount / ev.capacity) * 100));
              return (
                <div key={ev.id} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold">{ev.title}</span>
                    <span className="font-mono" style={{ color: token.color }}>
                      {ev.registeredCount}/{ev.capacity} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${pct}%`, background: token.gradient }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Leaderboard */}
        <section className="lg:col-span-5 vibrant-card overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
            <Trophy className="w-4 h-4" style={{ color: 'var(--gold)' }} />
            <span className="font-display font-bold text-sm">Top CSE Contributors</span>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {sortedLeaderboard.map((m, idx) => (
              <div
                key={m.memberId}
                className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="font-mono font-bold w-6 h-6 rounded-lg flex items-center justify-center"
                    style={{
                      background: idx === 0 ? 'var(--gold-soft)' : 'var(--bg)',
                      color: idx === 0 ? 'var(--gold)' : 'var(--text-mute)',
                    }}
                  >
                    #{idx + 1}
                  </span>
                  <div>
                    <div className="font-bold text-sm">{m.name}</div>
                    <div style={{ color: 'var(--text-mute)' }}>{m.track}</div>
                  </div>
                </div>
                <span className="font-mono font-bold" style={{ color: 'var(--emerald)' }}>
                  {m.points} pts
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
