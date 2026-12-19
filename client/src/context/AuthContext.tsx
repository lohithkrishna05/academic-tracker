import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import toast from 'react-hot-toast';
import type { User } from '../types/auth';
import * as authApi from '../services/authService';
import { refreshAccessToken } from '../services/api';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  year: number;
  branch: string;
  rollNumber: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  /** Creates the account; the user must verify their email before logging in. */
  register: (payload: RegisterPayload) => Promise<{ retryAfter: number }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * One session restore per page load. React runs effects twice in development, and each run
 * used to start its own restore; sharing the promise keeps reloads from racing.
 */
let bootstrapPromise: Promise<User | null> | null = null;

async function restoreSession(): Promise<User | null> {
  // The access token lives in localStorage but the long-lived session is the refresh cookie,
  // so a missing or expired token is not a logout: try the cookie before giving up.
  if (!localStorage.getItem('accessToken') && !(await refreshAccessToken())) {
    return null;
  }
  try {
    const res = await authApi.getMe();
    return res.data.user;
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) {
      localStorage.removeItem('accessToken');
      return null;
    }
    // Server unreachable or erroring: keep the token so the next reload can still restore
    throw err;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setUser(null);
      return;
    }
    const res = await authApi.getMe();
    setUser(res.data.user);
  }, []);

  useEffect(() => {
    let active = true;
    bootstrapPromise = bootstrapPromise ?? restoreSession();
    bootstrapPromise
      .then((restored) => {
        if (active) setUser(restored);
      })
      .catch(() => {
        if (active) {
          setUser(null);
          toast.error('Could not reach the server. Check your connection and reload.');
        }
      })
      .finally(() => {
        bootstrapPromise = null;
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string, rememberMe = false) => {
    const res = await authApi.login({ email, password, rememberMe });
    localStorage.setItem('accessToken', res.data.accessToken);
    setUser(res.data.user);
    toast.success('Welcome back');
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await authApi.register(payload);
    if (res.data.emailSent) {
      toast.success(res.message || 'Account created');
    } else {
      toast.error(res.message || 'Could not send the verification email');
    }
    return { retryAfter: res.data.retryAfter };
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network errors on logout
    } finally {
      localStorage.removeItem('accessToken');
      setUser(null);
      toast.success('Logged out');
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refreshUser,
      setUser,
    }),
    [user, loading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
