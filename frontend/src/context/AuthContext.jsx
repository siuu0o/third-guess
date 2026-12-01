import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/authApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    authApi.me(controller.signal)
      .then(({ user: current }) => setUser(current))
      .catch((error) => { if (error.name !== 'AbortError') setUser(null); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const value = useMemo(() => ({
    user, loading,
    async login(values) {
      const result = await authApi.login(values);
      setUser(result.user);
      return result.user;
    },
    async logout() {
      await authApi.logout();
      setUser(null);
    },
    async updateProfile(values) {
      try {
        const result = await authApi.updateProfile(values);
        setUser(result.user);
        return result.user;
      } catch (error) {
        if (error.status === 401) setUser(null);
        throw error;
      }
    },
    async changePassword(values) {
      try {
        await authApi.changePassword(values);
        setUser(null);
      } catch (error) {
        if (error.status === 401 && error.code !== 'INVALID_CREDENTIALS') setUser(null);
        throw error;
      }
    },
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
