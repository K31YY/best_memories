import axios, { AxiosError } from 'axios';

export const AUTH_EXPIRED_EVENT = 'ols:auth-expired';

export const readCsrfToken = (): string | undefined => {
  const match = document.cookie.match(/(?:^|;\s*)ols_csrf=([^;]+)/);
  return match?.[1];
};

// Same-origin by default (Vercel serves the SPA and the API together). A split
// deployment sets VITE_API_URL, e.g. https://api.example.com/api.
const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = readCsrfToken();
  if (token) config.headers['x-csrf-token'] = token;
  return config;
});

const PUBLIC_ENDPOINTS = ['/auth/login', '/auth/session', '/auth/logout'];

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    const url = error.config?.url || '';
    const isPublic = PUBLIC_ENDPOINTS.some((endpoint) => url.includes(endpoint));
    if (error.response?.status === 401 && !isPublic) {
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    if (error.code === 'ERR_NETWORK') return 'We could not reach the server. Please check your connection.';
    if (error.code === 'ECONNABORTED') return 'That took too long. Please try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export default api;
