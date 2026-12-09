import axios from 'axios';
import { supabase } from './supabaseClient';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the current Supabase JWT to every request automatically.
apiClient.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers['Authorization'] = `Bearer ${session.access_token}`;
  }
  // Media manager headers (kept for the SQLite media backend).
  config.headers['X-Role'] = 'super_admin';
  config.headers['X-User'] = session?.user?.user_metadata?.full_name || 'GNIOT User';
  return config;
});

export default apiClient;
