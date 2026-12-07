import { useRef, useState } from 'react';
import { SESSION, cx, initials } from './landingData';
import { Modal } from './LandingParts';

const MetaBox = ({ label, value }) => (
  <div className={cx('meta-box')}>
    <div className={cx('meta-label')}>{label}</div>
    <div className={cx('meta-val')}>{value}</div>
  </div>
);

/* Event details or a member profile. `detail` is { type: 'event', item } | { type: 'member', item } | null. */
export function DetailModal({ detail, onClose }) {
  const open = !!detail;
  const item = detail?.item;
  const isEvent = detail?.type === 'event';
  const tag = !open ? '' : isEvent ? `Event • ${item.month} (${item.date})` : `${item.team} • ${item.role}`;

  return (
    <Modal open={open} onClose={onClose} labelledBy="detailTitle" tag={tag}>
      {open && isEvent && (
        <>
          <h3 className={cx('modal-title')} id="detailTitle">{item.title}</h3>
          <p className={cx('modal-desc')}>{item.summary} {item.details}</p>
          <div className={cx('meta-list')}>
            <MetaBox label="Date" value={item.date} />
            <MetaBox label="Venue" value={item.venue} />
            <MetaBox label="Track" value={item.track} />
            <MetaBox label="Organised by" value="GNIOT CSE Tech Club" />
          </div>
        </>
      )}
      {open && !isEvent && (
        <>
          <div className={cx('profile-head')}>
            <div className={cx('avatar')} aria-hidden="true">{initials(item.name)}</div>
            <div>
              <h3 className={cx('modal-title')} id="detailTitle">{item.name}</h3>
              <div className={cx('profile-sub')}>{item.role}</div>
            </div>
          </div>
          <div className={cx('meta-list')}>
            <MetaBox label="Designation" value={item.role} />
            <MetaBox label="Team" value={item.team} />
            <MetaBox label="Session" value={SESSION} />
            <MetaBox label="Club" value="GNIOT CSE Tech Club" />
          </div>
          <p className={cx('modal-desc')} style={{ marginBottom: 18 }}>
            Profile photo and further details have not been published yet.
          </p>
        </>
      )}
      <div className={cx('modal-actions')}>
        <button type="button" className={cx('btn btn-gold')} onClick={onClose}>
          {isEvent ? 'Got It' : 'Close Profile'}
        </button>
      </div>
    </Modal>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY = { name: '', roll: '', program: '', email: '', password: '' };

/*
 * Login / Sign Up. DEMO MODE: the app has no auth backend yet, so a valid form simply opens the
 * student portal (same behaviour as the previous landing page). Nothing is sent anywhere.
 * `mode` is 'login' | 'signup' | null (closed). The parent remounts it (key) on each open to reset state.
 */
export function AuthModal({ mode, onModeChange, onClose, onLogin, onSignup, onGuest, onAdmin }) {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState({ msg: '', ok: false });
  const [invalid, setInvalid] = useState(null);
  const refs = { name: useRef(null), roll: useRef(null), program: useRef(null), email: useRef(null), password: useRef(null) };
  const su = mode === 'signup';

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const fail = (msg, field) => {
    setStatus({ msg, ok: false });
    setInvalid(field);
    refs[field]?.current?.focus();
  };

  const submit = (e) => {
    e.preventDefault();
    setInvalid(null);
    const name = form.name.trim();
    const roll = form.roll.trim();
    const program = form.program.trim();
    const email = form.email.trim();
    if (su && !name) return fail('Please enter your full name.', 'name');
    if (su && !roll) return fail('Please enter your roll number.', 'roll');
    if (su && !program) return fail('Please enter your program.', 'program');
    if (!EMAIL_RE.test(email)) return fail('Please enter a valid email address.', 'email');
    if (form.password.length < (su ? 8 : 1)) {
      return fail(su ? 'Password must be at least 8 characters.' : 'Please enter your password.', 'password');
    }
    setStatus({ msg: su ? 'Account details accepted. Opening your portal…' : 'Signed in. Opening your portal…', ok: true });
    setForm(EMPTY);
    if (su) onSignup({ name, roll, program, email });
    else onLogin({ email });
    return undefined;
  };

  const field = (key, label, props) => (
    <div className={cx('form-field')}>
      <label className={cx('form-label')} htmlFor={`auth-${key}`}>{label}</label>
      <input
        id={`auth-${key}`}
        ref={refs[key]}
        className={cx('form-input')}
        value={form[key]}
        onChange={set(key)}
        aria-invalid={invalid === key ? 'true' : undefined}
        {...props}
      />
    </div>
  );

  return (
    <Modal
      open={!!mode}
      onClose={onClose}
      labelledBy="authModalTitle"
      tag="Club Access"
      closeLabel="Close login and sign up dialog"
      cardStyle={{ maxWidth: 440 }}
    >
      <div className={cx('auth-tabs')} role="tablist" aria-label="Login or sign up">
        {[['login', 'Login'], ['signup', 'Sign Up']].map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            className={cx('auth-tab', mode === m && 'is-active')}
            aria-selected={mode === m}
            onClick={() => {
              setStatus({ msg: '', ok: false });
              setInvalid(null);
              onModeChange(m);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <h3 className={cx('modal-title')} id="authModalTitle">{su ? 'Join GNIOT CSE Tech Club' : 'Member Login'}</h3>
      <p className={cx('modal-desc')}>
        {su ? 'Create a member profile for workshops, sprints, and demos.' : 'Sign in with your GNIOT CSE club credentials.'}
      </p>
      <p className={cx('preview-note')}>
        Demo mode: there is no login backend yet. Any valid email and password opens the student portal, and nothing is sent anywhere.
      </p>

      <form onSubmit={submit} noValidate>
        {su && field('name', 'Full Name', { type: 'text', autoComplete: 'name', maxLength: 100, placeholder: 'Your full name' })}
        {su && field('roll', 'Roll Number', { type: 'text', autoComplete: 'off', maxLength: 30, placeholder: 'Your college roll number' })}
        {su && field('program', 'Program', { type: 'text', autoComplete: 'off', maxLength: 80, placeholder: 'e.g. B.Tech CSE, Year 2' })}
        {field('email', 'College or Club Email', { type: 'email', autoComplete: 'email', placeholder: 'you@example.com' })}
        {field('password', 'Password', {
          type: 'password',
          autoComplete: su ? 'new-password' : 'current-password',
          placeholder: 'At least 8 characters',
        })}
        <button type="submit" className={cx('btn btn-gold')} style={{ width: '100%', minHeight: 46 }}>
          {su ? 'Create Account' : 'Login'}
        </button>
        <div className={cx('form-status', status.ok && 'ok')} role="status" aria-live="polite">{status.msg}</div>
      </form>

      {/* TEMP-GUEST: temporary 1-click bypass while there is no real auth. Remove before launch. */}
      <div style={{ borderTop: '1px solid var(--line)', marginTop: 8, paddingTop: 16 }}>
        <div className={cx('form-label')} style={{ color: 'var(--mute)' }}>Quick access (preview)</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button type="button" className={cx('btn btn-ghost')} onClick={onGuest}>Continue as Guest</button>
          <button type="button" className={cx('btn btn-ghost')} onClick={onAdmin}>Admin Console</button>
        </div>
      </div>
    </Modal>
  );
}
