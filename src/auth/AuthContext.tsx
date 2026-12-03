import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, type AuthUser } from "../lib/api";

type AuthValue = {
  user: AuthUser | null;
  recovery: boolean;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

function recoveryTokenFromUrl() {
  const query = new URLSearchParams(window.location.search);
  return query.get("mode") === "reset" ? query.get("token") : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [recoveryToken, setRecoveryToken] = useState<string | null>(recoveryTokenFromUrl);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.auth.me()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Não foi possível verificar sua sessão.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const value = useMemo<AuthValue>(() => ({
    user,
    recovery: Boolean(recoveryToken),
    loading,
    error,
    signIn: async (email, password) => {
      setError(null);
      try {
        const result = await api.auth.login(email, password);
        setUser(result.user);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Não foi possível entrar.");
        throw caught;
      }
    },
    signUp: async (name, email, password) => {
      setError(null);
      try {
        const result = await api.auth.register(name, email, password);
        setUser(result.user);
        return true;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Não foi possível criar a conta.");
        throw caught;
      }
    },
    signOut: async () => {
      setError(null);
      await api.auth.logout();
      setUser(null);
    },
    sendPasswordReset: async (email) => {
      setError(null);
      try {
        await api.auth.forgotPassword(email);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Não foi possível enviar as instruções.");
        throw caught;
      }
    },
    updatePassword: async (password) => {
      if (!recoveryToken) throw new Error("O link de redefinição é inválido ou expirou.");
      setError(null);
      try {
        await api.auth.resetPassword(recoveryToken, password);
        setRecoveryToken(null);
        setUser(null);
        window.history.replaceState({}, "", window.location.pathname);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Não foi possível redefinir a senha.");
        throw caught;
      }
    },
  }), [error, loading, recoveryToken, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth precisa ser usado dentro de AuthProvider.");
  return value;
}
