import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './authContext';
import * as authApi from '../api/auth';
import { tokenStore, UNAUTHORIZED_EVENT } from '../api/client';

/**
 * Holds the logged-in user. On start-up it checks a saved token with
 * GET /auth/me; any 401 from the API logs the user out.
 */
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "checking" until we know whether a saved token is still valid.
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'checking' : 'ready'));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    if (!tokenStore.get()) return;
    authApi
      .fetchMe()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setStatus('ready'));
  }, []);

  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const startSession = ({ user: u, token }) => {
    tokenStore.set(token);
    setUser(u);
  };

  const value = useMemo(
    () => ({
      user,
      status,
      login: async (email, password) => startSession(await authApi.login(email, password)),
      register: async (name, email, password) => startSession(await authApi.register(name, email, password)),
      logout,
    }),
    [user, status, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
