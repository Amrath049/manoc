import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, apiRequest, getStoredTokens, setStoredTokens } from '../lib/api';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  newsletterOptIn?: boolean;
  updatesOptIn?: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<AuthUser>;
  updateProfile: (payload: {
    name?: string;
    phone?: string;
    newsletterOptIn?: boolean;
    updatesOptIn?: boolean;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

let bootstrapSessionPromise: Promise<AuthUser | null> | null = null;

async function fetchCurrentUserOnce(): Promise<AuthUser | null> {
  if (bootstrapSessionPromise) return bootstrapSessionPromise;
  bootstrapSessionPromise = apiRequest<AuthUser>('/auth/me')
    .then((res) => res.data)
    .catch((err) => {
      if (err instanceof ApiError && (err.statusCode === 401 || err.statusCode === 403)) {
        setStoredTokens(null);
        return null;
      }
      throw err;
    })
    .finally(() => {
      bootstrapSessionPromise = null;
    });
  return bootstrapSessionPromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();
    if (!tokens) {
      setLoading(false);
    } else {
      fetchCurrentUserOnce()
        .then((loadedUser) => {
          if (active) setUser(loadedUser);
        })
        .catch(() => {
          // Keep existing tokens on transient network errors (e.g. backend restart)
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    const onCleared = () => {
      if (active) setUser(null);
    };
    const onFocus = () => {
      if (!active || user) return;
      const stored = getStoredTokens();
      if (!stored) return;
      fetchCurrentUserOnce()
        .then((loadedUser) => {
          if (active && loadedUser) setUser(loadedUser);
        })
        .catch(() => {});
    };

    window.addEventListener('manoc-auth-cleared', onCleared);
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.removeEventListener('manoc-auth-cleared', onCleared);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  async function login(email: string, password: string): Promise<AuthUser> {
    const res = await apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: AuthUser;
    }>('/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });
    setStoredTokens({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
    });
    setUser(res.data.user);
    return res.data.user;
  }

  async function register(payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }): Promise<AuthUser> {
    const res = await apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: AuthUser;
    }>('/auth/register', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(payload),
    });
    setStoredTokens({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
    });
    setUser(res.data.user);
    return res.data.user;
  }

  async function updateProfile(payload: {
    name?: string;
    phone?: string;
    newsletterOptIn?: boolean;
    updatesOptIn?: boolean;
  }): Promise<AuthUser> {
    const res = await apiRequest<AuthUser>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setUser(res.data);
    return res.data;
  }

  async function logout(): Promise<void> {
    const tokens = getStoredTokens();
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: tokens?.refreshToken }),
      });
    } catch {
      // Ignore server error when clearing client session.
    } finally {
      setStoredTokens(null);
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useCustomerAuth must be used within AuthProvider');
  return ctx;
}
