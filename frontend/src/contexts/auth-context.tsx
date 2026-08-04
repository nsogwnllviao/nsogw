"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getSession,
  login as mockLogin,
  logout as mockLogout,
  register as mockRegister,
  updateProfile as mockUpdateProfile,
} from "@/lib/auth/mock-auth";
import type {
  AuthCredentials,
  RegisterInput,
  Session,
  UpdateProfileInput,
  User,
} from "@/lib/auth/types";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  session: Session | null;
  login: (input: AuthCredentials) => Promise<Session>;
  register: (input: RegisterInput) => Promise<Session>;
  logout: () => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<Session>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [session, setSession] = useState<Session | null>(null);

  const refresh = useCallback(async () => {
    const next = await getSession();
    setSession(next);
    setStatus(next ? "authenticated" : "unauthenticated");
  }, []);

  useEffect(() => {
    let active = true;
    getSession().then((next) => {
      if (!active) return;
      setSession(next);
      setStatus(next ? "authenticated" : "unauthenticated");
    });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: AuthCredentials) => {
    const next = await mockLogin(input);
    setSession(next);
    setStatus("authenticated");
    return next;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const next = await mockRegister(input);
    setSession(next);
    setStatus("authenticated");
    return next;
  }, []);

  const logout = useCallback(async () => {
    await mockLogout();
    setSession(null);
    setStatus("unauthenticated");
  }, []);

  const updateProfile = useCallback(async (input: UpdateProfileInput) => {
    const next = await mockUpdateProfile(input);
    setSession(next);
    setStatus("authenticated");
    return next;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      session,
      login,
      register,
      logout,
      updateProfile,
      refresh,
    }),
    [status, session, login, register, logout, updateProfile, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
