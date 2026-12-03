import { useState } from 'react';
import { Check, Search, UserCheck, Users, X } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { StatusBadge } from '../../../components/common/StatusBadge';

export function AdminStudents() {
  const { members, joinRequests, handleJoinRequest } = useClubData();
  const { showToast } = useToast();

  const [tab, setTab] = useState('members');
  const [search, setSearch] = useState('');

  const filteredMembers = members.filter((m) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.memberId.toLowerCase().includes(q) ||
      m.roll.toLowerCase().includes(q) ||
      m.track.toLowerCase().includes(q)
    );
  });

  const pendingCount = joinRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--cyan)' }}>
            Directory &amp; Admissions
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Members &amp; Join Requests
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('members')}
            className="px-4 py-2 rounded-xl border text-xs font-semibold transition"
            style={
              tab === 'members'
                ? {
                    background: 'linear-gradient(135deg, var(--cyan), var(--violet))',
                    borderColor: 'transparent',
                    color: '#FFFFFF',
                  }
                : { background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-mute)' }
            }
          >
            Members ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className="px-4 py-2 rounded-xl border text-xs font-semibold transition"
            style={
              tab === 'requests'
                ? {
                    background: 'linear-gradient(135deg, var(--orange), #FF3D71)',
                    borderColor: 'transparent',
                    color: '#FFFFFF',
                  }
                : { background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-mute)' }
            }
          >
            Join Requests ({pendingCount})
          </button>
        </div>
      </div>

      {tab === 'members' ? (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-mute)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, roll, Member ID, track..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs"
              style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMembers.map((m) => (
              <div key={m.memberId} className="vibrant-card p-5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-white text-sm shrink-0"
                    style={{ background: 'linear-gradient(135deg, var(--cyan), var(--violet))' }}
                  >
                    {m.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display font-bold text-base">{m.name}</h2>
                      <span className="font-mono text-xs" style={{ color: 'var(--cyan)' }}>
                        {m.memberId}
                      </span>
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-mute)' }}>
                      {m.program} · Roll <span className="font-mono">{m.roll}</span>
                    </div>
                    <div className="text-xs font-medium" style={{ color: 'var(--gold)' }}>
                      {m.track}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 space-y-1">
                  <StatusBadge label={`${m.points} pts`} accent="emerald" />
                  <div className="text-[11px] font-mono" style={{ color: 'var(--text-mute)' }}>
                    {m.attended} attended
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {joinRequests.length === 0 ? (
            <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
              No membership requests yet.
            </div>
          ) : (
            joinRequests.map((req) => (
              <div key={req.id} className="vibrant-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <Users className="w-4 h-4" style={{ color: 'var(--orange)' }} />
                    <span className="font-display font-bold text-base">{req.fullName}</span>
                    <StatusBadge
                      label={req.status.toUpperCase()}
                      accent={
                        req.status === 'approved'
                          ? 'emerald'
                          : req.status === 'rejected'
                          ? 'pink'
                          : 'gold'
                      }
                    />
                  </div>
                  <div className="text-xs font-mono" style={{ color: 'var(--text-mute)' }}>
                    {req.rollNumber} · {req.branchYear} · {req.email}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--cyan)' }}>
                    Preferred Track: {req.track}
                  </div>
                </div>

                {req.status === 'pending' ? (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        handleJoinRequest(req.id, 'approved');
                        showToast(`Approved ${req.fullName} as an active member!`);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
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
                      onClick={() => {
                        handleJoinRequest(req.id, 'rejected');
                        showToast(`Declined request from ${req.fullName}`, 'info');
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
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
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-mute)' }}>
                    <UserCheck className="w-3.5 h-3.5" />
                    Processed
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
