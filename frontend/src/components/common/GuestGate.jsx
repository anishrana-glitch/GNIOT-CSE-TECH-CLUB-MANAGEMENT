/**
 * GuestGate — wraps any feature that requires a verified student account.
 *
 * Usage:
 *   <GuestGate feature="event registration">
 *     <RegisterButton />
 *   </GuestGate>
 *
 * When the user is a guest, renders a lock overlay instead of children.
 * When the user is authenticated (student/admin), renders children normally.
 */
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function GuestGate({ children, feature = 'this feature', inline = false }) {
  const { isGuest, session } = useAuth();

  // No session at all (direct URL access) — the router redirects, but gate defensively.
  if (!session) return null;
  if (!isGuest) return children;

  if (inline) {
    return (
      <span
        title={`Sign up or log in to access ${feature}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          opacity: 0.5,
          cursor: 'not-allowed',
          userSelect: 'none',
        }}
        aria-disabled="true"
      >
        🔒 {feature}
      </span>
    );
  }

  return <LockedOverlay feature={feature} hasAccount={Boolean(session.token)} />;
}

function LockedOverlay({ feature, hasAccount }) {
  const navigate = useNavigate();
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: '28px 20px',
        borderRadius: 16,
        border: '1px dashed var(--border, rgba(255,255,255,.15))',
        background: 'color-mix(in srgb, var(--surface, #111) 60%, transparent)',
        textAlign: 'center',
        backdropFilter: 'blur(8px)',
      }}
    >
      <span style={{ fontSize: '1.6rem' }}>🔒</span>
      <p style={{ margin: 0, fontWeight: 600, fontSize: '0.95rem' }}>
        {feature.charAt(0).toUpperCase() + feature.slice(1)} requires a verified account
      </p>
      <p style={{ margin: 0, fontSize: '0.78rem', opacity: 0.6 }}>
        {hasAccount
          ? 'Verify your GNIOT student email in Profile settings to unlock Student features.'
          : 'Sign up and verify your GNIOT student email to unlock Student features.'}
      </p>
      <button
        type="button"
        onClick={() => navigate(hasAccount ? '/student/profile' : '/')}
        style={{
          marginTop: 4,
          padding: '8px 22px',
          borderRadius: 999,
          background: 'linear-gradient(90deg, var(--gold, #FFB000), var(--orange, #FF7A00))',
          color: '#111',
          fontWeight: 700,
          fontSize: '0.8rem',
          border: 0,
          cursor: 'pointer',
        }}
      >
        {hasAccount ? 'Verify GNIOT Email' : 'Sign Up / Log In'}
      </button>
    </div>
  );
}
