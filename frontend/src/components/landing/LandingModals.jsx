import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { LANDING_INFO_CONTENT } from '../../data/mockData';
import { useClubData } from '../../context/ClubDataContext';
import { useToast } from '../../context/ToastContext';

const fieldCls =
  'w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:outline-none';

const fieldStyle = {
  backgroundColor: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

export function JoinModal({ open, onClose }) {
  const { submitJoinRequest } = useClubData();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    fullName: '',
    rollNumber: '',
    branchYear: 'B.Tech CSE, Year 2',
    email: '',
    track: 'Systems & Web Engineering',
  });
  const [submittedReq, setSubmittedReq] = useState(null);

  const handleClose = () => {
    setSubmittedReq(null);
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const req = submitJoinRequest(form);
    setSubmittedReq(req);
    showToast(`Application queued (${req.id}) for ${form.fullName}`);
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      tag="MEMBERSHIP REQUEST"
      title="Join GNIOT CSE Tech Club"
    >
      {submittedReq ? (
        <div className="space-y-4">
          <div
            className="p-4 rounded-xl border flex items-start gap-3"
            style={{
              background: 'var(--emerald-soft)',
              borderColor: 'var(--emerald)',
            }}
          >
            <CheckCircle2
              className="w-5 h-5 shrink-0 mt-0.5"
              style={{ color: 'var(--emerald)' }}
            />
            <div className="text-sm">
              <div className="font-semibold">
                Request {submittedReq.id} recorded for {form.fullName}!
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-mute)' }}>
                Roll <span className="font-mono">{form.rollNumber}</span> is now visible inside
                the Admin Console approval queue for the <strong>{form.track}</strong> track.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="btn-vibrant w-full py-2.5 text-sm"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="join-name"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-mute)' }}
            >
              Full Name
            </label>
            <input
              id="join-name"
              type="text"
              required
              placeholder="Aarav Sharma"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className={fieldCls}
              style={fieldStyle}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="join-roll"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-mute)' }}
              >
                College Roll Number
              </label>
              <input
                id="join-roll"
                type="text"
                required
                placeholder="2401320100042"
                value={form.rollNumber}
                onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                className={`${fieldCls} font-mono`}
                style={fieldStyle}
              />
            </div>

            <div>
              <label
                htmlFor="join-branch"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-mute)' }}
              >
                Branch &amp; Year
              </label>
              <input
                id="join-branch"
                type="text"
                required
                value={form.branchYear}
                onChange={(e) => setForm({ ...form, branchYear: e.target.value })}
                className={fieldCls}
                style={fieldStyle}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="join-email"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-mute)' }}
            >
              College Email
            </label>
            <input
              id="join-email"
              type="email"
              required
              placeholder="student@gniot.net.in"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={fieldCls}
              style={fieldStyle}
            />
          </div>

          <div>
            <label
              htmlFor="join-track"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-mute)' }}
            >
              Primary Track
            </label>
            <select
              id="join-track"
              value={form.track}
              onChange={(e) => setForm({ ...form, track: e.target.value })}
              className={fieldCls}
              style={fieldStyle}
            >
              <option value="Systems & Web Engineering">Systems &amp; Web Engineering</option>
              <option value="Applied AI & Machine Learning">Applied AI &amp; Machine Learning</option>
              <option value="Cybersecurity & Cloud">Cybersecurity &amp; Cloud</option>
              <option value="Embedded & Hardware">Embedded &amp; Hardware</option>
            </select>
          </div>

          <button type="submit" className="btn-vibrant shimmer-surface w-full py-2.5 text-sm">
            <span>Submit Membership Request</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}
    </Modal>
  );
}

export function LoginModal({ open, onClose }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [role, setRole] = useState('student');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onClose();
    if (role === 'admin') {
      showToast('Signed in to Admin Console (Demo Mode)');
      navigate('/admin/dashboard');
    } else {
      showToast('Signed in to Student Portal as Aarav Sharma');
      navigate('/student/dashboard');
    }
  };

  const quickEnter = (targetRole) => {
    onClose();
    if (targetRole === 'admin') {
      showToast('Launched Admin Console');
      navigate('/admin/dashboard');
    } else {
      showToast('Launched Student Portal');
      navigate('/student/dashboard');
    }
  };

  return (
    <Modal open={open} onClose={onClose} tag="PORTAL ACCESS" title="Sign In to GNIOT CSE Portal">
      <div className="space-y-4">
        {/* Role Switcher */}
        <div
          className="grid grid-cols-2 p-1 rounded-xl border"
          style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={() => setRole('student')}
            className="flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition"
            style={
              role === 'student'
                ? {
                    background: 'linear-gradient(135deg, var(--orange), #FF3D71)',
                    color: '#FFFFFF',
                  }
                : { color: 'var(--text-mute)' }
            }
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Student Side</span>
          </button>
          <button
            type="button"
            onClick={() => setRole('admin')}
            className="flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition"
            style={
              role === 'admin'
                ? {
                    background: 'linear-gradient(135deg, var(--cyan), var(--violet))',
                    color: '#FFFFFF',
                  }
                : { color: 'var(--text-mute)' }
            }
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Side</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="login-id"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-mute)' }}
            >
              {role === 'admin' ? 'Coordinator ID / Email' : 'Roll Number or Member ID'}
            </label>
            <input
              id="login-id"
              type="text"
              required
              placeholder={role === 'admin' ? 'admin.cse@gniot.net.in' : 'GTC-2026-019'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className={`${fieldCls} font-mono`}
              style={fieldStyle}
            />
          </div>

          <div>
            <label
              htmlFor="login-pass"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-mute)' }}
            >
              Password
            </label>
            <input
              id="login-pass"
              type="password"
              required
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={fieldCls}
              style={fieldStyle}
            />
          </div>

          <button
            type="submit"
            className={`${role === 'admin' ? 'btn-cyber' : 'btn-vibrant'} shimmer-surface w-full py-2.5 text-sm`}
          >
            {role === 'admin' ? 'Enter Admin Console' : 'Enter Student Portal'}
          </button>
        </form>

        <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
          <div
            className="text-[11px] font-mono uppercase tracking-wider flex items-center gap-1.5"
            style={{ color: 'var(--gold)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>1-Click Frontend Preview</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => quickEnter('student')}
              className="btn-ghost py-2 px-3 text-xs font-semibold"
            >
              Demo Student
            </button>
            <button
              type="button"
              onClick={() => quickEnter('admin')}
              className="btn-ghost py-2 px-3 text-xs font-semibold"
            >
              Demo Admin
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function InfoModal({ infoKey, onClose }) {
  const { submitSuggestion } = useClubData();
  const { showToast } = useToast();
  const [suggestion, setSuggestion] = useState('');
  const [sent, setSent] = useState(false);

  const data = infoKey ? LANDING_INFO_CONTENT[infoKey] : null;
  if (!data) return null;

  const handleClose = () => {
    setSent(false);
    setSuggestion('');
    onClose();
  };

  return (
    <Modal open={!!infoKey} onClose={handleClose} tag={data.tag} title={data.title}>
      {data.body && (
        <div className="space-y-3">
          {data.body.map((p, idx) => (
            <p key={idx} className="text-sm leading-relaxed" style={{ color: 'var(--text-mute)' }}>
              {p}
            </p>
          ))}
        </div>
      )}

      {data.items && (
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {data.items.map((item, idx) => (
            <div key={idx} className="py-3.5 first:pt-0 last:pb-0" style={{ borderColor: 'var(--border)' }}>
              <div className="text-sm font-semibold mb-1">{item.q}</div>
              <div className="text-xs leading-relaxed" style={{ color: 'var(--text-mute)' }}>
                {item.a}
              </div>
            </div>
          ))}
        </div>
      )}

      {data.isForm &&
        (sent ? (
          <div className="space-y-4">
            <div
              className="p-3.5 rounded-xl border text-sm"
              style={{
                background: 'var(--emerald-soft)',
                borderColor: 'var(--emerald)',
              }}
            >
              Suggestion submitted! The organizing team reviews topic ideas every month.
            </div>
            <button type="button" onClick={handleClose} className="btn-vibrant w-full py-2.5 text-sm">
              Close
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSuggestion(suggestion);
              showToast('Topic suggestion sent to club organizers');
              setSent(true);
            }}
            className="space-y-3.5"
          >
            <label
              htmlFor="suggestion-text"
              className="block text-xs leading-relaxed"
              style={{ color: 'var(--text-mute)' }}
            >
              Suggest a workshop topic, hackathon theme, or campus tool for the upcoming cycle.
            </label>
            <textarea
              id="suggestion-text"
              rows={4}
              required
              placeholder="Example: Hands-on workshop on Docker networking and Linux namespaces"
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              className={fieldCls}
              style={fieldStyle}
            />
            <button type="submit" className="btn-vibrant w-full py-2.5 text-sm">
              Send Suggestion
            </button>
          </form>
        ))}
    </Modal>
  );
}
