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
const EMPTY = {
  name: '',
  roll: '',
  program: '',
  email: '',
  password: '',
  hasGniotEmail: false,
  gniotEmail: '',
};

/*
 * `mode` is 'login' | 'signup' | null (closed). The parent remounts it (key) on each open to reset state.
 */
export function AuthModal({
  mode,
  onModeChange,
  onClose,
  onLogin,
  onSignup,
  onVerifyGniotEmail,
  onGuest,
}) {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState({ msg: '', ok: false });
  const [invalid, setInvalid] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [signupResult, setSignupResult] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const refs = {
    name: useRef(null),
    roll: useRef(null),
    program: useRef(null),
    email: useRef(null),
    password: useRef(null),
    gniotEmail: useRef(null),
  };
  const su = mode === 'signup';

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const fail = (msg, field) => {
    setStatus({ msg, ok: false });
    setInvalid(field);
    refs[field]?.current?.focus();
  };

  const submit = async (e) => {
    e.preventDefault();
    setInvalid(null);
    const name = form.name.trim();
    const roll = form.roll.trim();
    const program = form.program.trim();
    const email = form.email.trim();
    const gniotEmail = form.gniotEmail.trim().toLowerCase();
    if (su && !name) return fail('Please enter your full name.', 'name');
    if (su && !roll) return fail('Please enter your roll number.', 'roll');
    if (su && !program) return fail('Please enter your program.', 'program');
    if (!EMAIL_RE.test(email)) return fail('Please enter a valid email address.', 'email');
    if (su && form.hasGniotEmail && !EMAIL_RE.test(gniotEmail)) {
      return fail('Please enter a valid GNIOT student email address.', 'gniotEmail');
    }
    if (su && form.hasGniotEmail && !gniotEmail.endsWith('@gniot.net.in')) {
      return fail('GNIOT student email must end with @gniot.net.in.', 'gniotEmail');
    }
    if (form.password.length < (su ? 8 : 1)) {
      return fail(su ? 'Password must be at least 8 characters.' : 'Please enter your password.', 'password');
    }

    setSubmitting(true);
    setStatus({ msg: su ? 'Submitting registration…' : 'Checking credentials…', ok: false });
    try {
      if (su) {
        const result = await onSignup({
          name,
          roll,
          program,
          email,
          password: form.password,
          hasGniotEmail: form.hasGniotEmail,
          gniotEmail: form.hasGniotEmail ? gniotEmail : '',
        });
        setSignupResult({
          challengeId: result.verification_challenge_id,
          message: result.message,
          complete: !result.verification_challenge_id,
        });
        setForm((current) => ({ ...EMPTY, email: current.email }));
        setStatus({ msg: '', ok: false });
      } else {
        await onLogin({ email, password: form.password });
        setForm(EMPTY);
        setStatus({ msg: 'Signed in successfully.', ok: true });
      }
    } catch (error) {
      setStatus({
        msg: error.message || (su ? 'Registration failed. Try again.' : 'Sign in failed. Check your credentials and try again.'),
        ok: false,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const verifySignupEmail = async (e) => {
    e.preventDefault();
    if (!signupResult?.challengeId || !/^\d{6}$/.test(otpCode)) {
      setStatus({ msg: 'Enter the six-digit verification code.', ok: false });
      return;
    }
    setSubmitting(true);
    setStatus({ msg: 'Verifying GNIOT email…', ok: false });
    try {
      await onVerifyGniotEmail(signupResult.challengeId, otpCode);
      setSignupResult((current) => ({
        ...current,
        complete: true,
        message: 'GNIOT email verified. Your account now has Student access. You can sign in.',
      }));
      setOtpCode('');
      setStatus({ msg: '', ok: false });
    } catch (error) {
      setStatus({ msg: error.message || 'Could not verify this code.', ok: false });
    } finally {
      setSubmitting(false);
    }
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
              setSignupResult(null);
              setOtpCode('');
              onModeChange(m);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <h3 className={cx('modal-title')} id="authModalTitle">{su ? 'Join GNIOT CSE Tech Club' : 'Member Login'}</h3>
      <p className={cx('modal-desc')}>
        {su
          ? 'Create an account with your email and password. A GNIOT student email is optional; verifying it unlocks Student access.'
          : 'Sign in with your account email and password. Admins are redirected to the Admin Console.'}
      </p>

      {su && signupResult ? (
        <div>
          {signupResult.challengeId && !signupResult.complete ? (
            <form onSubmit={verifySignupEmail} noValidate>
              <p className={cx('modal-desc')}>{signupResult.message}</p>
              {field('otp', 'Six-digit verification code', {
                type: 'text',
                inputMode: 'numeric',
                autoComplete: 'one-time-code',
                maxLength: 6,
                placeholder: '000000',
                value: otpCode,
                onChange: (event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6)),
              })}
              <button type="submit" disabled={submitting} className={cx('btn btn-gold')} style={{ width: '100%', minHeight: 46 }}>
                {submitting ? 'Verifying…' : 'Verify GNIOT Email'}
              </button>
              <div className={cx('form-status')} role="status" aria-live="polite">{status.msg}</div>
            </form>
          ) : (
            <div className={cx('form-status', 'ok')} role="status" aria-live="polite">
              {signupResult.message}
              <button
                type="button"
                className={cx('btn', 'btn-gold')}
                style={{ width: '100%', minHeight: 46, marginTop: 16 }}
                onClick={() => {
                  setSignupResult(null);
                  onModeChange('login');
                }}
              >
                Continue to Login
              </button>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          {su && field('name', 'Full Name', { type: 'text', autoComplete: 'name', maxLength: 100, placeholder: 'Your full name' })}
          {su && field('roll', 'Roll Number', { type: 'text', autoComplete: 'off', maxLength: 30, placeholder: 'Your college roll number' })}
          {su && field('program', 'Program', { type: 'text', autoComplete: 'off', maxLength: 80, placeholder: 'e.g. B.Tech CSE, Year 2' })}
          {field('email', 'Login Email', { type: 'email', autoComplete: 'email', placeholder: 'you@example.com' })}
          {su && (
            <fieldset className={cx('form-field')}>
              <legend className={cx('form-label')}>Do you have a GNIOT student email?</legend>
              <label>
                <input
                  type="radio"
                  name="has-gniot-email"
                  checked={form.hasGniotEmail}
                  onChange={() => setForm((current) => ({ ...current, hasGniotEmail: true }))}
                />{' '}
                Yes
              </label>
              <label style={{ marginLeft: 18 }}>
                <input
                  type="radio"
                  name="has-gniot-email"
                  checked={!form.hasGniotEmail}
                  onChange={() => setForm((current) => ({ ...current, hasGniotEmail: false, gniotEmail: '' }))}
                />{' '}
                No
              </label>
            </fieldset>
          )}
          {su && form.hasGniotEmail && field('gniotEmail', 'GNIOT Student Email', {
            type: 'email',
            autoComplete: 'email',
            placeholder: 'firstname_studentid@gniot.net.in',
          })}
          {field('password', su ? 'Create Password' : 'Password', {
            type: 'password',
            autoComplete: su ? 'new-password' : 'current-password',
            placeholder: 'At least 8 characters',
          })}
          <button type="submit" disabled={submitting} className={cx('btn btn-gold')} style={{ width: '100%', minHeight: 46 }}>
            {submitting ? (su ? 'Registering…' : 'Signing in…') : su ? 'Register' : 'Login'}
          </button>
          <div className={cx('form-status', status.ok && 'ok')} role="status" aria-live="polite">{status.msg}</div>
        </form>
      )}

      <div style={{ borderTop: '1px solid var(--line)', marginTop: 8, paddingTop: 16 }}>
        <div className={cx('form-label')} style={{ color: 'var(--mute)', textAlign: 'center' }}>OR</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
          <button type="button" className={cx('btn btn-ghost')} onClick={onGuest}>
            Browse without an account
          </button>
        </div>
      </div>
    </Modal>
  );
}
