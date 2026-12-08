import React, { createContext, useContext, useState } from 'react';
import { apiClient } from '../../shared/api/apiClient';
import { AuthResponse, UserDto } from '../../shared/api/types';

interface AuthContextValue {
  user: UserDto | null;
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
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserDto | null>(() => {
    const raw = localStorage.getItem('dronelab_user');
    return raw ? (JSON.parse(raw) as UserDto) : null;
  });

  const persistAuth = (data: AuthResponse) => {
    localStorage.setItem('dronelab_access_token', data.accessToken);
    localStorage.setItem('dronelab_refresh_token', data.refreshToken);
    localStorage.setItem('dronelab_user', JSON.stringify(data.user));
    setUser(data.user);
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

  const logout = async () => {
    const refreshToken = localStorage.getItem('dronelab_refresh_token');
    try {
      if (refreshToken) {
        await apiClient.post('/auth/logout', { refreshToken });
      }
    } finally {
      localStorage.removeItem('dronelab_access_token');
      localStorage.removeItem('dronelab_refresh_token');
      localStorage.removeItem('dronelab_user');
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: Boolean(user), login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
