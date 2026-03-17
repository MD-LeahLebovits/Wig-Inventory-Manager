import React, { createContext, useContext, useState, useEffect } from "react";

export type Role = "admin" | "seller";

export interface SellerIdentity {
  id: string;
  name: string;
}

interface AuthState {
  role: Role | null;
  seller: SellerIdentity | null;
}

interface AuthContextValue extends AuthState {
  login: (role: Role, seller?: SellerIdentity) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = "natureal_auth";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as AuthState;
    } catch {}
    return { role: null, seller: null };
  });

  function login(role: Role, seller?: SellerIdentity) {
    const next: AuthState = { role, seller: seller ?? null };
    setState(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function logout() {
    setState({ role: null, seller: null });
    localStorage.removeItem(STORAGE_KEY);
  }

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
