import { useState } from 'react';
import { CheckCircle2, QrCode, ScanLine, Search } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { StatusBadge } from '../../../components/common/StatusBadge';

export function AdminAttendance() {
  const { events, members, registrations, liveEvent, toggleCheckIn } = useClubData();
  const { showToast } = useToast();

  const [selectedEventId, setSelectedEventId] = useState(liveEvent?.id || events[0]?.id || '');
  const [scanInput, setScanInput] = useState('');
  const [search, setSearch] = useState('');

  const eventRegs = registrations.filter((r) => r.eventId === selectedEventId);

  const enrichedRows = eventRegs
    .map((reg) => ({
      reg,
      member: members.find((m) => m.memberId === reg.memberId),
    }))
    .filter((row) => {
      if (!row.member) return false;
      const q = search.trim().toLowerCase();
      return (
        !q ||
        row.member.name.toLowerCase().includes(q) ||
        row.member.memberId.toLowerCase().includes(q) ||
        row.member.roll.toLowerCase().includes(q)
      );
    });

  const handleScanSubmit = (e) => {
    e.preventDefault();
    const id = scanInput.trim().toUpperCase();
    const member = members.find(
      (m) => m.memberId.toUpperCase() === id || m.roll === id
    );
    if (!member) {
      showToast(`No student found with ID or Roll "${scanInput}"`, 'warning');
      return;
    }

    const existing = eventRegs.find((r) => r.memberId === member.memberId);
    if (existing?.checkedIn) {
      showToast(`${member.name} (${member.memberId}) is already Checked In`, 'info');
    } else {
      toggleCheckIn(selectedEventId, member.memberId);
      showToast(`Verified Check-In: ${member.name} (${member.memberId})!`);
    }
    setScanInput('');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--emerald)' }}>
            Venue Gate Control
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Live Attendance &amp; QR Check-In
          </h1>
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="px-3.5 py-2 rounded-xl border text-xs font-semibold"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text)',
          }}
        >
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title} ({ev.status.toUpperCase()})
            </option>
          ))}
        </select>
      </div>

      {/* Simulated QR Pass Scanner */}
      <section className="vibrant-card p-5 space-y-4">
        <div className="flex items-center gap-2 font-display font-bold text-sm">
          <ScanLine className="w-4 h-4" style={{ color: 'var(--cyan)' }} />
          <span>QR Pass Scanner / Instant Member ID Verification</span>
        </div>

        <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <QrCode
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--gold)' }}
            />
            <input
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Enter or scan Member ID (e.g. GTC-2026-019) or Roll No..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-mono"
              style={{
                background: 'var(--bg)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            />
          </div>
          <button type="submit" className="btn-vibrant shimmer-surface px-5 py-2.5 text-xs">
            Verify &amp; Check In
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span style={{ color: 'var(--text-mute)' }}>Quick Demo Scan:</span>
          {members.slice(0, 4).map((m) => (
            <button
              key={m.memberId}
              type="button"
              onClick={() => setScanInput(m.memberId)}
              className="px-2.5 py-1 rounded-lg border font-mono hover:border-[var(--cyan)] transition"
              style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              {m.memberId} ({m.name.split(' ')[0]})
            </button>
          ))}
        </div>
      </section>

      {/* Roster Check-In Table */}
      <section className="vibrant-card overflow-hidden">
        <div
          className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="font-display font-bold text-sm">Session Roster</span>
            <StatusBadge
              label={`${enrichedRows.filter((r) => r.reg.checkedIn).length}/${enrichedRows.length} Present`}
              accent="emerald"
            />
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-mute)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or ID..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs"
              style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>

        {enrichedRows.length === 0 ? (
          <div className="p-8 text-center text-xs" style={{ color: 'var(--text-mute)' }}>
            No registrations recorded for this event yet. Use the Scanner above to check in any member!
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {enrichedRows.map(({ reg, member }) => (
              <div
                key={reg.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{member.name}</span>
                    <span className="font-mono text-xs" style={{ color: 'var(--cyan)' }}>
                      {member.memberId}
                    </span>
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-mute)' }}>
                    {member.program} · Seat <span className="font-mono">{reg.seat}</span> · {reg.mode}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = toggleCheckIn(selectedEventId, member.memberId);
                    showToast(
                      next
                        ? `Marked ${member.name} Present`
                        : `Marked ${member.name} Pending`,
                      next ? 'success' : 'info'
                    );
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition"
                  style={
                    reg.checkedIn
                      ? {
                          background: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald)',
                          color: 'var(--emerald)',
                        }
                      : {
                          background: 'var(--surface-alt)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text)',
                        }
                  }
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{reg.checkedIn ? 'Checked In ✓' : 'Mark Present'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
