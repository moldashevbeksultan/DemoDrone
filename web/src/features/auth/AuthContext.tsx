import React, { createContext, useContext, useState } from 'react';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { apiClient } from '../../shared/api/apiClient';
import { AuthResponse, UserDto } from '../../shared/api/types';

interface AuthContextValue {
  user: UserDto | null;
  syncProfile: (profile: UserDto) => void;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    preferredLocale?: 'ru' | 'en';
  }) => Promise<void>;
  logout: () => Promise<void>;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setLocale } = useLanguage();
  const readUser = (): UserDto | null => {
    const raw = localStorage.getItem('dronelab_user');
    try { return raw && localStorage.getItem('dronelab_access_token') ? JSON.parse(raw) : null; }
    catch { return null; }
  };
  const [user, setUser] = useState<UserDto | null>(readUser);
  React.useEffect(() => {
    const sync = () => setUser(readUser());
    const clear = () => setUser(null);
    window.addEventListener('storage', sync);
    window.addEventListener('dronelab:logout', clear);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('dronelab:logout', clear);
    };
  }, []);

  const syncProfile = (profile: UserDto) => {
    if (readUser()?.id !== profile.id) return;
    localStorage.setItem('dronelab_user', JSON.stringify(profile));
    setUser(profile);
  };

  const persistAuth = (data: AuthResponse) => {
    localStorage.setItem('dronelab_access_token', data.accessToken);
    localStorage.setItem('dronelab_refresh_token', data.refreshToken);
    localStorage.setItem('dronelab_user', JSON.stringify(data.user));
    setUser(data.user);
    setLocale(data.user.preferredLocale);
  };

  const login = async (email: string, password: string) => {
    const res = await apiClient.post<AuthResponse>('/auth/login', {
      email,
      password,
      platform: 'WEB',
      deviceInfo: navigator.userAgent.slice(0, 120),
    });
    persistAuth(res.data);
  };

  const register = async (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    preferredLocale?: 'ru' | 'en';
  }) => {
    const res = await apiClient.post<AuthResponse>('/auth/register', {
      ...payload,
      platform: 'WEB',
      deviceInfo: navigator.userAgent.slice(0, 120),
    });
    persistAuth(res.data);
  };

  const clearSession = () => {
    localStorage.removeItem('dronelab_access_token');
    localStorage.removeItem('dronelab_refresh_token');
    localStorage.removeItem('dronelab_user');
    setUser(null);
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('dronelab_refresh_token');
    try {
      if (refreshToken) {
        await apiClient.post('/auth/logout', { refreshToken });
      }
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider value={{ user, syncProfile, isAuthenticated: Boolean(user), login, register, logout, clearSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
