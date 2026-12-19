import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://academic-tracker-api-xwvl.onrender.com/api' : '/api');

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshing: Promise<string | null> | null = null;

/**
 * Gets a new access token from the refresh cookie. Calls made while one is in flight share
 * it: the server rotates the refresh token, so a second parallel call would present the old
 * one, fail, and clear the session (this is what logged people out on reload).
 */
export function refreshAccessToken(): Promise<string | null> {
  refreshing =
    refreshing ??
    requestNewAccessToken().finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function requestNewAccessToken(): Promise<string | null> {
  try {
    const { data } = await axios.post(
      `${API_BASE_URL}/auth/refresh`,
      {},
      { withCredentials: true }
    );
    const accessToken = data?.data?.accessToken as string | undefined;
    if (accessToken) {
      localStorage.setItem('accessToken', accessToken);
      return accessToken;
    }
    return null;
  } catch {
    localStorage.removeItem('accessToken');
    return null;
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      const token = await refreshAccessToken();
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
