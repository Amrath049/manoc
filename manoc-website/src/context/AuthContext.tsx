import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, getStoredTokens, setStoredTokens } from '../lib/api';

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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();
    if (!tokens) {
      setLoading(false);
      return;
    }

    apiRequest<AuthUser>('/auth/me')
      .then((res) => {
        if (active) setUser(res.data);
      })
      .catch(() => {
        if (active) {
          setStoredTokens(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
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
