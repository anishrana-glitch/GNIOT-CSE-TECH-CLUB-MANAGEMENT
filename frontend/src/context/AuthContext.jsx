/**
 * AuthContext — single source of truth for the current session.
 *
 * Three session modes:
 *   "guest"   — no account; student portal works but gated features are locked.
 *   "student" — verified account with the "student" role; full student portal.
 *   "admin"   — account with admin / event_manager / super_admin role; redirects to admin portal.
 *
 * Stored in localStorage under "gniot_auth_token" (JWT) and "gniot_session_meta" (role, user summary).
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import apiClient from '../services/apiClient';

const AuthContext = createContext(null);

const META_KEY = 'gniot_session_meta';
const TOKEN_KEY = 'gniot_auth_token';

/** Persist session role + minimal user info so a page refresh works. */
function saveSession(token, user, sessionRole) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(
      META_KEY,
      JSON.stringify({ sessionRole, user })
    );
  } catch {/* ignore */}
}

function loadSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return null;
    const { sessionRole, user } = JSON.parse(raw);
    if (!sessionRole) return null;
    return { token, sessionRole, user };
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
      : 'student';
    saveSession(token, user, sessionRole);
    setSession({ token, sessionRole, user });
    return sessionRole;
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
    // Fire a no-op logout to the backend (best-effort — no server-side session)
    apiClient.post('/auth/logout').catch(() => {});
  }, []);

  const isGuest = session?.sessionRole === 'guest';
  const isStudent = session?.sessionRole === 'student';
  const isAdmin = session?.sessionRole === 'admin';
  const isAuthenticated = isStudent || isAdmin;

  return (
    <AuthContext.Provider
      value={{
        session,
        isGuest,
        isStudent,
        isAdmin,
        isAuthenticated,
        loginWithToken,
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
