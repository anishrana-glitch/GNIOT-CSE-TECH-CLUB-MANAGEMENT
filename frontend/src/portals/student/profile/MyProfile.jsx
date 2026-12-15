import { useEffect, useState } from 'react';
import { Save, UserCircle } from 'lucide-react';
import { apiClient } from '../../../services/apiClient';
import { useAuth } from '../../../context/AuthContext';

const PROFILE_FIELDS = [
  ['full_name', 'Full name', 'text'],
  ['program', 'Program', 'text'],
  ['department', 'Department', 'text'],
  ['year', 'Year', 'text'],
  ['section', 'Section', 'text'],
  ['roll_no', 'Roll number', 'text'],
  ['phone', 'Phone', 'tel'],
];

function requestError(error, fallback) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).join(' ');
  return detail || fallback;
}

export function MyProfile() {
  const { session, updateSessionUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({});
  const [profileLoadedToken, setProfileLoadedToken] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const loading = Boolean(session?.token) && profileLoadedToken !== session.token;

  useEffect(() => {
    if (!session?.token) return undefined;

    let active = true;
    apiClient.get('/profile')
      .then(({ data }) => {
        if (!active) return;
        setProfile(data);
        setForm(Object.fromEntries(
          PROFILE_FIELDS.map(([key]) => [key, data[key] || ''])
        ));
      })
      .catch((requestFailure) => {
        if (active) setError(requestError(requestFailure, 'Could not load your profile.'));
      })
      .finally(() => {
        if (active) setProfileLoadedToken(session.token);
      });

    return () => {
      active = false;
    };
  }, [session?.token]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data } = await apiClient.patch('/profile', form);
      setProfile(data);
      const accountResponse = await apiClient.get('/auth/me');
      updateSessionUser(accountResponse.data);
      setMessage('Profile saved.');
    } catch (requestFailure) {
      setError(requestError(requestFailure, 'Could not save your profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="border-b pb-4" style={{ borderColor: 'var(--border)' }}>
        <p className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--cyan)' }}>
          Account Settings
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">My Profile</h1>
      </header>

      <GniotEmailSettings />

      {error && (
        <p role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </p>
      )}
      {!session?.token ? (
        <section className="vibrant-card p-6 text-sm" style={{ color: 'var(--text-mute)' }}>
          Sign in to view and update your account profile.
        </section>
      ) : loading ? (
        <section className="vibrant-card p-6 text-sm" style={{ color: 'var(--text-mute)' }}>
          Loading your profile…
        </section>
      ) : profile ? (
        <form onSubmit={saveProfile} className="vibrant-card p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
            <UserCircle className="w-4 h-4" style={{ color: 'var(--orange)' }} />
            <h2 className="font-display font-bold">Account information</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <span className="block text-xs" style={{ color: 'var(--text-mute)' }}>Login email</span>
              <p className="text-sm break-all">{profile.email}</p>
            </div>
            <div className="space-y-1">
              <span className="block text-xs" style={{ color: 'var(--text-mute)' }}>Account / student ID</span>
              <p className="text-sm font-mono">{profile.student_identifier || 'Not set'}</p>
            </div>
            {PROFILE_FIELDS.map(([key, label, type]) => (
              <label key={key} className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--text-mute)' }}>{label}</span>
                <input
                  type={type}
                  value={form[key] || ''}
                  onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                  maxLength={key === 'full_name' ? 200 : 100}
                  required={key === 'full_name'}
                  className="w-full rounded-xl border px-3 py-2.5 text-sm"
                  style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                />
              </label>
            ))}
          </div>

          {message && <p role="status" className="text-sm" style={{ color: 'var(--emerald)' }}>{message}</p>}
          <button type="submit" disabled={saving} className="btn-vibrant px-5 py-2.5 text-xs disabled:opacity-50">
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      ) : (
        <section className="vibrant-card p-6 text-sm" style={{ color: 'var(--text-mute)' }}>
          No profile information is available for this account yet.
        </section>
      )}
    </div>
  );
}

function GniotEmailSettings() {
  const { session, updateSessionUser } = useAuth();
  const existingProfile = session?.user?.student_profile;
  const verifiedAt = existingProfile?.gniot_email_verified_at;
  const [email, setEmail] = useState(existingProfile?.gniot_email || '');
  const [challengeId, setChallengeId] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const sendCode = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const { data } = await apiClient.post('/auth/gniot-email/verification', { email });
      setChallengeId(data.challenge_id);
      setCode('');
      setMessage(data.message);
    } catch (error) {
      setMessage(requestError(error, 'Could not send a verification code.'));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await apiClient.post('/auth/gniot-email/verify', { challenge_id: challengeId, code });
      const { data } = await apiClient.get('/auth/me');
      updateSessionUser(data);
      setChallengeId('');
      setCode('');
      setMessage('GNIOT email verified. Student access is enabled.');
    } catch (error) {
      setMessage(requestError(error, 'Could not verify this code.'));
    } finally {
      setBusy(false);
    }
  };

  if (!session?.token) {
    return (
      <section className="vibrant-card p-5 space-y-2">
        <h2 className="font-display font-bold">GNIOT student email</h2>
        <p className="text-sm" style={{ color: 'var(--text-mute)' }}>
          Sign in to add and verify your GNIOT student email. A verified address grants Student access.
        </p>
      </section>
    );
  }

  return (
    <section className="vibrant-card p-5 space-y-4">
      <div>
        <h2 className="font-display font-bold">GNIOT student email</h2>
        <p className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>
          Only addresses ending in @gniot.net.in are accepted. Verification confirms access to that mailbox.
        </p>
      </div>
      {verifiedAt && (
        <p className="text-sm" style={{ color: 'var(--emerald)' }}>
          Verified: {existingProfile.gniot_email}
        </p>
      )}
      {!challengeId ? (
        <form onSubmit={sendCode} className="flex flex-col sm:flex-row gap-3">
          <label className="sr-only" htmlFor="gniot-email">GNIOT student email</label>
          <input
            id="gniot-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="firstname_studentid@gniot.net.in"
            className="flex-1 px-3.5 py-2.5 rounded-xl border text-sm"
            style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          />
          <button
            type="submit"
            disabled={busy || (verifiedAt && email.toLowerCase() === existingProfile.gniot_email?.toLowerCase())}
            className="btn-vibrant px-5 py-2.5 text-xs disabled:opacity-50"
          >
            {busy ? 'Sending…' : verifiedAt ? 'Change email' : 'Send verification code'}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="flex flex-col sm:flex-row gap-3">
          <label className="sr-only" htmlFor="gniot-email-code">Six-digit verification code</label>
          <input
            id="gniot-email-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Six-digit code"
            className="flex-1 px-3.5 py-2.5 rounded-xl border text-sm"
            style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          />
          <button type="submit" disabled={busy || code.length !== 6} className="btn-vibrant px-5 py-2.5 text-xs disabled:opacity-50">
            {busy ? 'Verifying…' : 'Verify email'}
          </button>
          <button type="button" disabled={busy} onClick={() => setChallengeId('')} className="btn-ghost px-4 py-2.5 text-xs">
            Cancel
          </button>
        </form>
      )}
      {message && <p role="status" aria-live="polite" className="text-xs">{message}</p>}
    </section>
  );
}
