import { useState } from 'react';
import { CalendarPlus, Edit3, Radio, Search, Trash2 } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { getCategoryAccent } from '../../../utils/accentMap';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { Modal } from '../../../components/common/Modal';

const EMPTY_FORM = {
  title: '',
  category: 'Systems',
  status: 'upcoming',
  date: 'Jan 24, 2027',
  time: '02:00 PM - 04:30 PM',
  venue: 'Block II Lab 304',
  capacity: 60,
  mentor: 'GNIOT CSE Core Team',
  summary: '',
};

export function AdminEvents() {
  const { events, createEvent, updateEvent, deleteEvent } = useClubData();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const filtered = events.filter((ev) => {
    const matchStatus = statusFilter === 'all' || ev.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.venue.toLowerCase().includes(q) ||
      ev.category.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (ev) => {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      category: ev.category,
      status: ev.status,
      date: ev.date,
      time: ev.time,
      venue: ev.venue,
      capacity: ev.capacity,
      mentor: ev.mentor || '',
      summary: ev.summary,
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const payload = { ...form, capacity: Number(form.capacity) || 60 };
    if (editingId) {
      updateEvent(editingId, payload);
      showToast(`Updated event "${form.title}"`);
    } else {
      createEvent(payload);
      showToast(`Published "${form.title}" — now visible in Student Portal!`);
    }
    setModalOpen(false);
  };

  const handleSetStatus = (ev, nextStatus) => {
    updateEvent(ev.id, { status: nextStatus });
    showToast(`Marked "${ev.title}" as ${nextStatus.toUpperCase()}`, 'info');
  };

  const handleDelete = (ev) => {
    deleteEvent(ev.id);
    showToast(`Deleted event "${ev.title}"`, 'warning');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--violet)' }}>
            Event Operations
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Manage Events</h1>
        </div>
        <button type="button" onClick={openCreate} className="btn-cyber shimmer-surface px-4 py-2.5 text-xs">
          <CalendarPlus className="w-4 h-4" />
          <span>Create New Event</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {['all', 'live', 'upcoming', 'completed'].map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold capitalize transition"
                style={
                  active
                    ? {
                        background: 'linear-gradient(135deg, var(--violet), var(--cyan))',
                        borderColor: 'transparent',
                        color: '#FFFFFF',
                      }
                    : {
                        background: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-mute)',
                      }
                }
              >
                {st}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-mute)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter events..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border text-xs"
            style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          />
        </div>
      </div>

      {/* Events List */}
      <div className="space-y-4">
        {filtered.map((ev) => {
          const token = getCategoryAccent(ev.category);
          const isLive = ev.status === 'live';
          return (
            <div key={ev.id} className="vibrant-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold" style={{ color: token.color }}>
                    {ev.id}
                  </span>
                  <StatusBadge
                    label={ev.status.toUpperCase()}
                    accent={isLive ? 'emerald' : ev.status === 'upcoming' ? 'cyan' : 'gold'}
                    pulse={isLive}
                  />
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{ background: token.soft, color: token.color }}
                  >
                    {ev.category}
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold">{ev.title}</h2>
                <div className="text-xs" style={{ color: 'var(--text-mute)' }}>
                  {ev.date} · {ev.time} · {ev.venue} ·{' '}
                  <strong style={{ color: 'var(--text)' }}>
                    {ev.registeredCount}/{ev.capacity} Registered
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {ev.status !== 'live' ? (
                  <button
                    type="button"
                    onClick={() => handleSetStatus(ev, 'live')}
                    className="btn-ghost px-3 py-2 text-xs font-semibold"
                    style={{ color: 'var(--emerald)', borderColor: 'var(--emerald)' }}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Set Live</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSetStatus(ev, 'upcoming')}
                    className="btn-ghost px-3 py-2 text-xs font-semibold"
                  >
                    Move to Upcoming
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openEdit(ev)}
                  className="btn-ghost px-3 py-2 text-xs font-semibold"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(ev)}
                  aria-label={`Delete ${ev.title}`}
                  className="btn-ghost px-3 py-2 text-xs"
                  style={{ color: 'var(--danger)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        tag="EVENT BUILDER"
        title={editingId ? 'Edit Club Event' : 'Create New Club Event'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
              Event Title
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Distributed Systems Bootcamp"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                <option value="Systems">Systems</option>
                <option value="Web/3D">Web/3D</option>
                <option value="AI/ML">AI/ML</option>
                <option value="Security">Security</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                <option value="upcoming">Upcoming</option>
                <option value="live">Live Now</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Date
              </label>
              <input
                type="text"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Time Window
              </label>
              <input
                type="text"
                required
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Venue
              </label>
              <input
                type="text"
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Capacity
              </label>
              <input
                type="number"
                min="10"
                required
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
              Summary
            </label>
            <textarea
              rows={3}
              required
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Describe topics, hands-on goals, and prerequisites..."
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            />
          </div>

          <button type="submit" className="btn-cyber shimmer-surface w-full py-2.5 text-xs font-semibold">
            {editingId ? 'Save Event Changes' : 'Publish Event Now'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
