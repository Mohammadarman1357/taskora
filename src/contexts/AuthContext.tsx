import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, setAuthToken } from '../services/api';
import { signInWithGooglePopup } from '../services/firebase';
import type { PublicConfig, User } from '../types';

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  photoURL?: string;
  role: 'worker' | 'buyer';
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  config: PublicConfig | null;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  loginWithGoogle: (role?: 'worker' | 'buyer') => Promise<{ user: User; isNew: boolean }>;
  bootstrapAdmin: (input: { name: string; email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  refreshConfig: () => Promise<void>;
  updateLocalCoins: (coins: number, reservedCoins?: number) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<PublicConfig | null>(null);

  const refreshConfig = useCallback(async () => {
    try {
      const { data } = await api.get<PublicConfig>('/public/config');
      setConfig(data);
    } catch {
      // Non-fatal fallback config
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const { data } = await api.get<{ user: User; token?: string }>('/auth/me');
      if (data.token) setAuthToken(data.token);
      setUser(data.user);
      return data.user;
    } catch {
      setAuthToken(null);
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([refreshConfig(), refreshUser()]);
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshConfig, refreshUser]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const { data } = await api.post<{ user: User; token: string }>('/auth/login', {
      email,
      password,
    });
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<User> => {
    const { data } = await api.post<{ user: User; token: string }>('/auth/register', input);
    setAuthToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const loginWithGoogle = useCallback(
    async (role: 'worker' | 'buyer' = 'worker'): Promise<{ user: User; isNew: boolean }> => {
      const idToken = await signInWithGooglePopup();
      const { data } = await api.post<{ user: User; token: string; isNew: boolean }>('/auth/google', {
        idToken,
        role,
      });
      setAuthToken(data.token);
      setUser(data.user);
      return { user: data.user, isNew: data.isNew };
    },
    []
  );

  const bootstrapAdmin = useCallback(
    async (input: { name: string; email: string; password: string }): Promise<User> => {
      const { data } = await api.post<{ user: User; token: string }>('/auth/admin-bootstrap', input);
      setAuthToken(data.token);
      setUser(data.user);
      await refreshConfig();
      return data.user;
    },
    [refreshConfig]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const updateLocalCoins = useCallback((coins: number, reservedCoins?: number) => {
    setUser((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        coins,
        ...(typeof reservedCoins === 'number' ? { reserved_coins: reservedCoins } : {}),
      };
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      config,
      login,
      register,
      loginWithGoogle,
      bootstrapAdmin,
      logout,
      refreshUser,
      refreshConfig,
      updateLocalCoins,
    }),
    [
      user,
      loading,
      config,
      login,
      register,
      loginWithGoogle,
      bootstrapAdmin,
      logout,
      refreshUser,
      refreshConfig,
      updateLocalCoins,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
