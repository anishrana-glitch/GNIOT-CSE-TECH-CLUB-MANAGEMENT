import { useState } from 'react';
import { Award, Plus, Trash2 } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { getAccentByKey } from '../../../utils/accentMap';

export function AdminCertificates() {
  const { members, certificates, issueCertificate, revokeCertificate } = useClubData();
  const { showToast } = useToast();

  const [memberId, setMemberId] = useState(members[0]?.memberId || '');
  const [title, setTitle] = useState('Systems Hackathon: Linux Kernel & CLI');
  const [role, setRole] = useState('Distinction Participant');
  const [venue, setVenue] = useState('Block II Lab 304');
  const [accent, setAccent] = useState('violet');

  const handleIssue = (e) => {
    e.preventDefault();
    const cert = issueCertificate({ memberId, title, role, venue, accent });
    if (cert) {
      showToast(`Issued ${cert.id} to ${cert.studentName}! Visible in Student Portal.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--pink)' }}>
          Credentials Desk
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
          Certificates Studio
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Issue Form */}
        <form onSubmit={handleIssue} className="lg:col-span-5 vibrant-card p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b font-display font-bold text-sm" style={{ borderColor: 'var(--border)' }}>
            <Award className="w-4 h-4" style={{ color: 'var(--gold)' }} />
            <span>Issue Verified Certificate</span>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
              Recipient Student
            </label>
            <select
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            >
              {members.map((m) => (
                <option key={m.memberId} value={m.memberId}>
                  {m.name} ({m.memberId})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
              Event / Track Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Recognition Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                <option value="Verified Participant">Verified Participant</option>
                <option value="Distinction Participant">Distinction Participant</option>
                <option value="1st Place Winner">1st Place Winner</option>
                <option value="Workshop Mentor">Workshop Mentor</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Seal Accent
              </label>
              <select
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                <option value="orange">Solar Orange</option>
                <option value="cyan">Cyber Cyan</option>
                <option value="violet">Ultraviolet</option>
                <option value="emerald">Neon Emerald</option>
                <option value="gold">Radiant Gold</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
              Venue
            </label>
            <input
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            />
          </div>

          <button type="submit" className="btn-vibrant shimmer-surface w-full py-2.5 text-xs">
            <Plus className="w-4 h-4" />
            <span>Issue Certificate</span>
          </button>
        </form>

        {/* Issued Ledger */}
        <section className="lg:col-span-7 vibrant-card overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
            <span className="font-display font-bold text-sm">Issued Certificate Ledger</span>
            <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
              {certificates.length} Total
            </span>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {certificates.map((cert) => {
              const token = getAccentByKey(cert.accent);
              return (
                <div
                  key={cert.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold" style={{ color: token.color }}>
                        {cert.id}
                      </span>
                      <span className="text-xs font-semibold">· {cert.studentName}</span>
                    </div>
                    <div className="text-sm font-bold">{cert.title}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-mute)' }}>
                      {cert.role} · {cert.date} · {cert.venue}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      revokeCertificate(cert.id);
                      showToast(`Revoked ${cert.id}`, 'warning');
                    }}
                    className="btn-ghost px-3 py-1.5 text-xs self-start sm:self-center"
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Revoke</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
