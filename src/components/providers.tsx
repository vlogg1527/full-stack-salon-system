"use client";
import * as React from "react";
import { Toaster } from "sonner";
import { apiFetch } from "./ui";

export type LinkedProvider = { provider: string; label: string; email: string; createdAt: string };
export type User = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  avatarUrl?: string;
  emailVerified?: boolean;
  authProvider?: string;
  hasPassword?: boolean;
  linkedProviders?: LinkedProvider[];
};

const AuthCtx = React.createContext<{
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}>({ user: null, loading: true, refresh: async () => {}, logout: async () => {} });

export const useAuth = () => React.useContext(AuthCtx);

function useTheme() {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    const saved = localStorage.getItem("mane-theme");
    const prefers = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const init = saved ? saved === "dark" : prefers;
    setDark(init);
    document.documentElement.classList.toggle("dark", init);
  }, []);
  const toggle = () => {
    setDark((d) => {
      const next = !d;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("mane-theme", next ? "dark" : "light");
      return next;
    });
  };
  return { dark, toggle };
}

export const ThemeCtx = React.createContext<{ dark: boolean; toggle: () => void }>({ dark: false, toggle: () => {} });
export const useThemeMode = () => React.useContext(ThemeCtx);

export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);
  const theme = useTheme();

  const refresh = React.useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      setUser(data.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {}
    setUser(null);
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <ThemeCtx.Provider value={theme}>
      <AuthCtx.Provider value={{ user, loading, refresh, logout }}>
        {children}
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{ style: { fontFamily: "inherit" } }}
        />
      </AuthCtx.Provider>
    </ThemeCtx.Provider>
  );
}
