import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore } from '../lib/api';
import { AuthContext, userFromToken } from '../lib/auth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState(() => {
    const u = userFromToken(tokenStore.get());
    if (!u) tokenStore.clear(); // drop expired tokens
    return u;
  });

  const accept = useCallback(({ token, user }: { token: string; user: { id: string; email: string } }) => {
    tokenStore.set(token);
    setUser(user);
  }, []);

  const login = useCallback(async (email: string, password: string) => accept(await api.login(email, password)), [accept]);
  const register = useCallback(
    async (email: string, password: string) => accept(await api.register(email, password)),
    [accept],
  );
  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, register, logout }), [user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
