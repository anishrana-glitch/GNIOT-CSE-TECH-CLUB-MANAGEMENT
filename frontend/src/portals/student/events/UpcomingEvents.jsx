import { useState } from 'react';
import { Calendar, MapPin, Search, Users, Clock, ArrowRight } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { getCategoryAccent } from '../../../utils/accentMap';
import { Modal } from '../../../components/common/Modal';

const CATEGORIES = ['All', 'Systems', 'Web/3D', 'AI/ML', 'Security'];

export function UpcomingEvents() {
  const { upcomingEvents, isRegisteredFor, toggleEventRegistration } = useClubData();
  const { showToast } = useToast();

  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const filtered = upcomingEvents.filter((ev) => {
    // Temporarily hide the final Web/3D card shown in the events grid (EVT-04).
    if (ev.id === 'EVT-04') return false;

    const matchCat = category === 'All' || ev.category === category;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.venue.toLowerCase().includes(q) ||
      ev.category.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const handleToggle = (ev) => {
    const added = toggleEventRegistration(ev.id);
    showToast(
      added ? `Registered for ${ev.title}` : `Cancelled registration for ${ev.title}`,
      added ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--cyan)' }}>
            Club Schedule
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Upcoming Events</h1>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--text-mute)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search workshops, venues, tracks..."
            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text)',
            }}
          />
        </div>
      </div>

      {/* Category Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition shrink-0"
              style={
                active
                  ? {
                      background: 'linear-gradient(135deg, var(--cyan), var(--violet))',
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
              {cat}
            </button>
          );
        })}
      </div>

      {/* Events Grid */}
      {filtered.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((ev) => {
            const isReg = isRegisteredFor(ev.id);
            const token = getCategoryAccent(ev.category);
            const pct = Math.min(100, Math.round((ev.registeredCount / ev.capacity) * 100));
            const seatsLeft = Math.max(0, ev.capacity - ev.registeredCount);

            return (
              <article key={ev.id} className="vibrant-card p-5 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-1" style={{ background: token.gradient }} />

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                      style={{ background: token.soft, color: token.color }}
                    >
                      {ev.category}
                    </span>
                    <span className="font-mono text-xs" style={{ color: 'var(--gold)' }}>
                      {ev.date}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-bold leading-snug">{ev.title}</h2>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-mute)' }}>
                    {ev.summary}
                  </p>

                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs pt-1" style={{ color: 'var(--text-mute)' }}>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" style={{ color: token.color }} />
                      {ev.time}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" style={{ color: token.color }} />
                      {ev.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" style={{ color: token.color }} />
                      {seatsLeft} seats left
                    </span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1" style={{ color: 'var(--text-mute)' }}>
                      <span>Capacity Filled</span>
                      <span className="font-mono font-semibold">{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, background: token.gradient }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleToggle(ev)}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-semibold transition ${
                        isReg ? 'border' : 'btn-vibrant shimmer-surface'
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
                      {isReg ? 'Registered ✓' : 'Register Now'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className="btn-ghost px-3.5 py-2.5 text-xs font-semibold"
                    >
                      Agenda
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
          No upcoming events match your search filter.
        </div>
      )}

      {/* Event Details / Agenda Modal */}
      <Modal
        open={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        tag={selectedEvent?.category}
        title={selectedEvent?.title || ''}
      >
        {selectedEvent && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3 text-xs" style={{ color: 'var(--text-mute)' }}>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                {selectedEvent.date} · {selectedEvent.time}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--cyan)' }} />
                {selectedEvent.venue}
              </span>
            </div>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-mute)' }}>
              {selectedEvent.summary}
            </p>

            <div className="p-3.5 rounded-xl border text-xs" style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div style={{ color: 'var(--text-mute)' }}>Lead Mentor</div>
              <div className="font-semibold mt-0.5">{selectedEvent.mentor}</div>
            </div>

            {selectedEvent.schedule?.length > 0 && (
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider mb-2" style={{ color: 'var(--text-mute)' }}>
                  Session Agenda
                </div>
                <div className="divide-y rounded-xl border px-3.5" style={{ borderColor: 'var(--border)' }}>
                  {selectedEvent.schedule.map((s, idx) => (
                    <div key={idx} className="py-2.5 flex items-center gap-4 text-xs" style={{ borderColor: 'var(--border)' }}>
                      <span className="font-mono font-semibold w-20 shrink-0" style={{ color: 'var(--orange)' }}>
                        {s.slot}
                      </span>
                      <span>{s.item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                handleToggle(selectedEvent);
                setSelectedEvent(null);
              }}
              className="btn-vibrant w-full py-2.5 text-xs"
            >
              <span>
                {isRegisteredFor(selectedEvent.id)
                  ? 'Cancel Registration'
                  : 'Confirm Seat Registration'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
