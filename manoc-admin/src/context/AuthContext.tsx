import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, apiRequest, getStoredTokens, setStoredTokens } from '../lib/api';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  adminSubRole: string | null;
}

interface AuthContextValue {
  user: AdminUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();
    if (!tokens) {
      setLoading(false);
      return;
    }

    apiRequest<AdminUser>('/auth/me')
      .then((res) => {
        if (!active) return;
        if (res.data.role !== 'ADMIN') {
          setStoredTokens(null);
          setUser(null);
        } else {
          setUser(res.data);
        }
      })
      .catch(() => {
        if (!active) return;
        setStoredTokens(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function login(email: string, password: string): Promise<void> {
    const res = await apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: AdminUser;
    }>('/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });

    if (res.data.user.role !== 'ADMIN') {
      throw new ApiError(403, 'Administrator access is required for this panel.');
    }

    setStoredTokens({
      accessToken: res.data.accessToken,
      refreshToken: res.data.refreshToken,
    });
    setUser(res.data.user);
  }

  async function logout(): Promise<void> {
    const tokens = getStoredTokens();
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: tokens?.refreshToken }),
      });
    } catch {
      // Clear local tokens even if server session already expired.
    } finally {
      setStoredTokens(null);
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AuthProvider');
  return ctx;
}
