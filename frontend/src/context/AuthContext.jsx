/**
 * AuthContext — single source of truth for the current session.
 *
 * Three session modes:
 *   "guest"   — registered account without verified GNIOT email, or public preview.
 *   "student" — verified account with the "student" role; full student portal.
 *   "admin"   — account with admin / event_manager / super_admin role; redirects to admin portal.
 *
 * The API is authoritative for account roles; localStorage only restores UI state between reloads.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import apiClient from '../services/apiClient';

const AuthContext = createContext(null);

const META_KEY = 'gniot_session_meta';
const TOKEN_KEY = 'gniot_auth_token';
// The old mock-data key written by ClubDataContext — we must not let it imply a session
const MOCK_SNAPSHOT_KEY = 'gniot_cse_tech_club_v1';

/** Persist session role + minimal user info so a page refresh works. */
function saveSession(token, user, sessionRole) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(META_KEY, JSON.stringify({ sessionRole, user }));
  } catch {/* ignore */}
}

function loadSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return null;
    const { sessionRole, user } = JSON.parse(raw);
    if (!sessionRole) return null;
    // A real student/admin session must have a token. If there's no token, the
    // session is stale (e.g. from the old mock system) — treat it as logged out.
    if ((sessionRole === 'student' || sessionRole === 'admin') && !token) return null;
    return { token: token || null, sessionRole, user };
  } catch {
    return null;
  }
}

function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(META_KEY);
  } catch {/* ignore */}
}

const ADMIN_ROLES = ['admin', 'event_manager', 'super_admin'];

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => loadSession());

  /* Keep the Axios default header in sync with the token. */
  useEffect(() => {
    if (session?.token) {
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${session.token}`;
    } else {
      delete apiClient.defaults.headers.common['Authorization'];
    }
  }, [session?.token]);

  /**
   * Called by LandingPage after a successful real login.
   * Returns the sessionRole so the caller can navigate.
   */
  const loginWithToken = useCallback((token, user) => {
    const roleNames = (user?.roles || []).map((r) => r.name);
    const sessionRole = roleNames.some((n) => ADMIN_ROLES.includes(n))
      ? 'admin'
      : roleNames.includes('student')
        ? 'student'
        : 'guest';
    saveSession(token, user, sessionRole);
    setSession({ token, sessionRole, user });
    return sessionRole;
  }, []);

  const updateSessionUser = useCallback((user) => {
    setSession((current) => {
      if (!current) return current;
      const roleNames = (user?.roles || []).map((role) => role.name);
      const sessionRole = roleNames.some((name) => ADMIN_ROLES.includes(name))
        ? 'admin'
        : roleNames.includes('student')
          ? 'student'
          : current.token
            ? 'guest'
            : current.sessionRole;
      if (current.token) saveSession(current.token, user, sessionRole);
      return { ...current, sessionRole, user };
    });
  }, []);

  /**
   * Guest entry — no token, session role is "guest".
   * Clears any previous real session first.
   */
  const loginAsGuest = useCallback(() => {
    clearSession();
    try {
      localStorage.setItem(META_KEY, JSON.stringify({ sessionRole: 'guest', user: null }));
    } catch {/* ignore */}
    setSession({ token: null, sessionRole: 'guest', user: null });
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
    apiClient.post('/auth/logout').catch(() => {});
  }, []);

  const isGuest = session?.sessionRole === 'guest';
  const isStudent = session?.sessionRole === 'student';
  const isAdmin = session?.sessionRole === 'admin';
  const isAuthenticated = Boolean(session?.token);

  return (
    <AuthContext.Provider
      value={{
        session,
        isGuest,
        isStudent,
        isAdmin,
        isAuthenticated,
        loginWithToken,
        updateSessionUser,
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

/**
 * Call this once at app boot to wipe the old mock-data snapshot so it can
 * never be mistaken for a real session.  Safe to call every time — it only
 * removes the key; it does not touch the real auth keys.
 */
export function purgeLegacyMockSnapshot() {
  try { localStorage.removeItem(MOCK_SNAPSHOT_KEY); } catch {/* ignore */}
}
