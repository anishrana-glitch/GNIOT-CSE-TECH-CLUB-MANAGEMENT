/**
 * AuthContext — Supabase-backed session management.
 *
 * Three session modes:
 *   "guest"   — no account; student portal opens but gated features are locked.
 *   "student" — verified Supabase account (default for all sign-ups).
 *   "admin"   — Supabase account whose user_metadata.role === 'admin'.
 *               Set this in the Supabase dashboard:
 *               Auth → Users → (user) → Edit → user_metadata → { "role": "admin" }
 *
 * Supabase handles token storage, refresh, and persistence automatically.
 * We only store the guest flag ourselves.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext(null);

const GUEST_KEY = 'gniot_guest_session';
// Legacy keys from the old custom-JWT system — purge them so they can't interfere.
const LEGACY_KEYS = ['gniot_auth_token', 'gniot_session_meta', 'gniot_cse_tech_club_v1'];

function purgeLegacyKeys() {
  LEGACY_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch {/**/} });
}

function getSessionRole(supabaseUser) {
  if (!supabaseUser) return null;
  const role = supabaseUser.user_metadata?.role;
  return role === 'admin' ? 'admin' : 'student';
}

export function AuthProvider({ children }) {
  const [supabaseSession, setSupabaseSession] = useState(null);
  // null = loading, false = no session / guest, object = Supabase session
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    purgeLegacyKeys();

    // Restore existing Supabase session on mount.
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSupabaseSession(session);
      // If there's a real session, clear any leftover guest flag.
      if (session) {
        try { localStorage.removeItem(GUEST_KEY); } catch {/**/}
        setIsGuest(false);
      } else {
        // Restore guest flag if set.
        setIsGuest(localStorage.getItem(GUEST_KEY) === '1');
      }
      setLoading(false);
    });

    // Listen for auth state changes (login, logout, token refresh).
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSupabaseSession(session);
      if (session) {
        try { localStorage.removeItem(GUEST_KEY); } catch {/**/}
        setIsGuest(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  /**
   * Sign up with email + password.
   * Supabase sends a confirmation email by default — you can disable that in
   * the Supabase dashboard under Auth → Settings → "Enable email confirmations".
   * Pass extra profile fields via `options.data` — stored in user_metadata.
   */
  const signUp = useCallback(async ({ email, password, fullName, roll, program }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          roll_number: roll,
          program,
          role: 'student', // default role; admin sets their own to 'admin' in dashboard
        },
      },
    });
    if (error) throw error;
    return data;
  }, []);

  /**
   * Sign in with email + password.
   * Returns the session role so the caller can navigate.
   */
  const signIn = useCallback(async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return getSessionRole(data.user);
  }, []);

  /** Guest — no Supabase account, limited portal access. */
  const loginAsGuest = useCallback(() => {
    try { localStorage.setItem(GUEST_KEY, '1'); } catch {/**/}
    setIsGuest(true);
  }, []);

  /** Sign out from Supabase and clear guest flag. */
  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    try { localStorage.removeItem(GUEST_KEY); } catch {/**/}
    setIsGuest(false);
  }, []);

  const user = supabaseSession?.user ?? null;
  const sessionRole = isGuest ? 'guest' : getSessionRole(user);
  const isStudent = sessionRole === 'student';
  const isAdmin = sessionRole === 'admin';
  const isAuthenticated = isStudent || isAdmin;

  // Expose the Supabase JWT so apiClient can attach it to backend requests.
  const accessToken = supabaseSession?.access_token ?? null;

  return (
    <AuthContext.Provider
      value={{
        loading,
        user,
        accessToken,
        sessionRole,
        isGuest,
        isStudent,
        isAdmin,
        isAuthenticated,
        signUp,
        signIn,
        loginAsGuest,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** No-op export kept so main.jsx import doesn't break — purge now happens inside AuthProvider. */
export function purgeLegacyMockSnapshot() {}
