import React, { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

const TOKEN_KEY = 'cleankam_token';
const ADMIN_KEY = 'cleankam_admin';

function loadFromStorage() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const admin = JSON.parse(localStorage.getItem(ADMIN_KEY) || 'null');
    return { token, admin };
  } catch {
    return { token: null, admin: null };
  }
}

export function AuthProvider({ children }) {
  const [state, setState] = useState(() => {
    const { token, admin } = loadFromStorage();
    return {
      token: token || null,
      admin: admin || null,
      isAuthenticated: Boolean(token && admin),
    };
  });

  const login = useCallback((token, admin) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
    setState({ token, admin, isAuthenticated: true });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ADMIN_KEY);
    setState({ token: null, admin: null, isAuthenticated: false });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export { TOKEN_KEY };
