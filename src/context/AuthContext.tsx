import React, { createContext, useContext, useState, useEffect } from 'react';
import { AdminUser, AdminRole } from '../types';
import { apiClient } from '../api/client';
import { useQueryClient } from '@tanstack/react-query';

interface AuthContextType {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, refreshToken: string, admin: AdminUser) => void;
  logout: () => Promise<void>;
  hasRole: (...roles: AdminRole[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const checkAuth = async () => {
      const token = localStorage.getItem('revoo_admin_token');
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const profile = await queryClient.fetchQuery<AdminUser>({
          queryKey: ['admin-profile'],
          queryFn: async () => (await apiClient.get('/auth/admin/profile')).data.data,
          staleTime: 60_000,
          retry: false,
        });
        if (mounted) setAdmin(profile);
      } catch (err) {
        if (!mounted) return;
        localStorage.removeItem('revoo_admin_token');
        localStorage.removeItem('revoo_admin_refresh_token');
        setAdmin(null);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    checkAuth();
    return () => { mounted = false; };
  }, [queryClient]);

  const login = (token: string, refreshToken: string, adminUser: AdminUser) => {
    queryClient.clear();
    localStorage.setItem('revoo_admin_token', token);
    localStorage.setItem('revoo_admin_refresh_token', refreshToken);
    setAdmin(adminUser);
  };

  const logout = async () => {
    try {
      // Ends only this computer's session; other signed-in devices stay signed in
      await apiClient.post('/auth/admin/logout', {
        refreshToken: localStorage.getItem('revoo_admin_refresh_token'),
      });
    } catch (err) {
      // Continue cleanup regardless
    } finally {
      queryClient.clear();
      localStorage.removeItem('revoo_admin_token');
      localStorage.removeItem('revoo_admin_refresh_token');
      setAdmin(null);
      window.location.href = '/login';
    }
  };

  const hasRole = (...roles: AdminRole[]) => {
    if (!admin) return false;
    if (admin.role === 'SUPER_ADMIN') return true;
    return roles.includes(admin.role);
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        isAuthenticated: !!admin,
        isLoading,
        login,
        logout,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

