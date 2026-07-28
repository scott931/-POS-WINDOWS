import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  permissions: string[];
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  hasPermission: (perm: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const saved = sessionStorage.getItem('reqpro_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [permissions, setPermissions] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      window.reqPro.auth.getPermissions(user.role).then(setPermissions);
    } else {
      setPermissions([]);
    }
  }, [user]);

  const login = async (username: string, password: string) => {
    const result = await window.reqPro.auth.login(username, password);
    if (result.success && result.user) {
      setUser(result.user);
      sessionStorage.setItem('reqpro_user', JSON.stringify(result.user));
      return { success: true };
    }
    return { success: false, error: result.error };
  };

  const logout = () => {
    setUser(null);
    sessionStorage.removeItem('reqpro_user');
  };

  const hasPermission = (perm: string) =>
    permissions.includes('*') || permissions.includes(perm);

  return (
    <AuthContext.Provider value={{ user, permissions, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
