import axios from 'axios';

/* ============================================================================
   AXIOS API CLIENT STUB
   ----------------------------------------------------------------------------
   Backend teammates:
   1. Set VITE_API_BASE_URL in frontend/.env (defaults to FastAPI localhost:8000)
   2. Uncomment the auth token interceptor below once JWT endpoints are ready.
   ============================================================================ */

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// TODO (Backend Team): Attach JWT bearer token from auth storage
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('gniot_auth_token');
  config.headers['X-Role'] = localStorage.getItem('gniot_media_role') || 'super_admin';
  config.headers['X-User'] = localStorage.getItem('gniot_media_user') || 'GNIOT Admin';
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default apiClient;
