import { useState } from 'react';
import { Check, Copy, Printer, QrCode, ShieldCheck } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { QrMatrix } from '../../../components/common/QrMatrix';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { GuestGate } from '../../../components/common/GuestGate';
import { useAuth } from '../../../context/AuthContext';

export function EventPass() {
  const { isGuest } = useAuth();
  if (isGuest) {
    return (
      <div style={{ padding: 32 }}>
        <GuestGate feature="event passes" />
      </div>
    );
  }
  const {
    events,
    currentStudent,
    liveEvent,
    studentRegistrations,
    toggleCheckIn,
  } = useClubData();
  const { showToast } = useToast();

  const registeredEvents = studentRegistrations
    .map((reg) => ({
      reg,
      event: events.find((e) => e.id === reg.eventId),
    }))
    .filter((item) => item.event);

  const [selectedEventId, setSelectedEventId] = useState(
    registeredEvents[0]?.event?.id || liveEvent?.id || ''
  );
  const [copied, setCopied] = useState(false);

  const activeItem =
    registeredEvents.find((item) => item.event.id === selectedEventId) ||
    registeredEvents[0] || {
      reg: { seat: currentStudent.seat, checkedIn: false, mode: 'Solo' },
      event: liveEvent,
    };

  const activeEvent = activeItem?.event;
  const activeReg = activeItem?.reg;
  const isCheckedIn = !!activeReg?.checkedIn;

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(currentStudent.memberId).catch(() => {});
    }
    setCopied(true);
    showToast(`Copied Member ID ${currentStudent.memberId}`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleCheckIn = () => {
    if (!activeEvent) return;
    const next = toggleCheckIn(activeEvent.id);
    showToast(
      next
        ? `Gate Check-In verified for ${activeEvent.title}`
        : 'Check-In status reset',
      next ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--gold)' }}>
            Digital Entry Pass
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Event Pass</h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="btn-ghost px-4 py-2 text-xs font-semibold no-print"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print / Save Pass</span>
        </button>
      </div>

      {/* Event Switcher if multiple passes exist */}
      {registeredEvents.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 no-print">
          {registeredEvents.map(({ event }) => {
            const active = activeEvent?.id === event.id;
            return (
              <button
                key={event.id}
                type="button"
                onClick={() => setSelectedEventId(event.id)}
                className="px-3.5 py-2 rounded-xl border text-xs font-semibold shrink-0 transition"
                style={
                  active
                    ? {
                        background: 'var(--grad-primary)',
                        borderColor: 'transparent',
                        color: 'var(--on-accent)',
                      }
                    : {
                        background: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-mute)',
                      }
                }
              >
                {event.title}
              </button>
            );
          })}
        </div>
      )}

      {/* Holographic Animated Pass Card */}
      <div className="max-w-md mx-auto">
        <div
          className="print-area rounded-3xl p-[2px] shadow-2xl transition-transform duration-300 hover:scale-[1.01]"
          style={{
            background:
              'linear-gradient(135deg, var(--orange), var(--gold), var(--cyan), var(--violet))',
          }}
        >
          <div
            className="rounded-[22px] p-6 space-y-5 relative overflow-hidden"
            style={{ background: 'var(--surface)' }}
          >
            {/* Header Strip */}
            <div
              className="flex items-center justify-between pb-4 border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4" style={{ color: 'var(--gold)' }} />
                <span className="font-display font-bold text-sm">GNIOT CSE PASS</span>
              </div>
              <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
                Seat{' '}
                <strong style={{ color: 'var(--gold)' }}>
                  {activeReg?.seat || currentStudent.seat}
                </strong>
              </span>
            </div>

            {/* QR Centerpiece */}
            <div className="flex flex-col items-center text-center py-2 space-y-3">
              <div
                className="p-3 rounded-2xl border shimmer-surface"
                style={{
                  background: 'var(--bg)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <QrMatrix
                  seed={`${currentStudent.memberId}-${activeEvent?.id || 'LIVE'}`}
                  size={152}
                />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold">{currentStudent.name}</h2>
                <div className="font-mono text-xs mt-0.5 font-semibold" style={{ color: 'var(--cyan)' }}>
                  {currentStudent.memberId} · {currentStudent.program}
                </div>
              </div>
              <StatusBadge
                label={isCheckedIn ? 'CHECKED IN AT VENUE' : 'READY FOR GATE SCAN'}
                accent={isCheckedIn ? 'emerald' : 'gold'}
                pulse={!isCheckedIn}
              />
            </div>

            {/* Ticket Details */}
            <div
              className="grid grid-cols-2 gap-3.5 pt-4 border-t text-xs"
              style={{ borderColor: 'var(--border)' }}
            >
              <div>
                <div style={{ color: 'var(--text-mute)' }}>Roll Number</div>
                <div className="font-mono font-semibold mt-0.5">{currentStudent.roll}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-mute)' }}>Pass Mode</div>
                <div className="font-semibold mt-0.5">{activeReg?.mode || 'Solo'}</div>
              </div>
              <div className="col-span-2 p-3 rounded-xl border" style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}>
                <div className="text-[11px]" style={{ color: 'var(--text-mute)' }}>
                  Active Event &amp; Venue
                </div>
                <div className="font-semibold text-sm mt-0.5">{activeEvent?.title}</div>
                <div className="font-mono text-[11px] mt-1" style={{ color: 'var(--gold)' }}>
                  {activeEvent?.venue} · {activeEvent?.date}
                </div>
              </div>
            </div>

            {/* Interactive Controls */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 no-print">
              <button
                type="button"
                onClick={handleCopy}
                className="btn-cyber py-2.5 px-3 text-xs font-semibold"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy Pass ID'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleCheckIn}
                className="btn-ghost py-2.5 px-3 text-xs font-semibold"
              >
                <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--emerald)' }} />
                <span>{isCheckedIn ? 'Reset Status' : 'Simulate Scan'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
