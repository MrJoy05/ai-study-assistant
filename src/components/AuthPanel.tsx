"use client";

import { LogIn, LogOut, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { isNhostConfigured, nhost } from "@/lib/nhost";
import { InlineLoader } from "@/components/InlineLoader";
import type { NhostSession } from "@/types/nhost";

const authRedirectUrl =
  process.env.NEXT_PUBLIC_AUTH_REDIRECT_URL ||
  "https://ai-study-assistant-ptdev07.vercel.app/";

type AuthPanelProps = {
  onSessionChange: (session: NhostSession | null) => void;
};

function messageFromError(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && error && "message" in error) {
    return String(error.message);
  }

  return "No se pudo completar la accion.";
}

function isSessionFresh(session: NhostSession | null, marginSeconds = 60) {
  const expiresAt = session?.decodedToken?.exp;

  if (!session?.accessToken) {
    return false;
  }

  if (!expiresAt) {
    return true;
  }

  return expiresAt * 1000 > Date.now() + marginSeconds * 1000;
}

export function AuthPanel({ onSessionChange }: AuthPanelProps) {
  const [session, setSession] = useState<NhostSession | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!isNhostConfigured) {
      return;
    }

    void nhost
      .refreshSession(60)
      .then((nextSession) => {
        const typedSession = nextSession as NhostSession | null;
        const freshSession = isSessionFresh(typedSession) ? typedSession : null;

        setSession(freshSession);
        onSessionChange(freshSession);
      })
      .catch(() => {
        nhost.clearSession();
        setSession(null);
        onSessionChange(null);
      });

    return nhost.sessionStorage.onChange((nextSession) => {
      const typedSession = nextSession as NhostSession | null;
      setSession(typedSession);
      onSessionChange(typedSession);
    });
  }, [onSessionChange]);

  async function signIn() {
    setNotice("");
    setIsLoading(true);

    try {
      await nhost.auth.signInEmailPassword({ email, password });
      const nextSession = nhost.getUserSession() as NhostSession | null;
      setSession(nextSession);
      onSessionChange(nextSession);
    } catch (error) {
      setNotice(messageFromError(error));
    } finally {
      setIsLoading(false);
    }
  }

  async function signUp() {
    setNotice("");
    setIsLoading(true);

    try {
      await nhost.auth.signUpEmailPassword({
        email,
        password,
        options: {
          redirectTo: authRedirectUrl
        }
      });
      const nextSession = nhost.getUserSession() as NhostSession | null;
      setSession(nextSession);
      onSessionChange(nextSession);
      setNotice(
        nextSession
          ? "Cuenta creada."
          : "Cuenta creada. Revisa tu correo si Nhost requiere verificacion."
      );
    } catch (error) {
      setNotice(messageFromError(error));
    } finally {
      setIsLoading(false);
    }
  }

  async function sendPasswordReset() {
    setNotice("");
    setIsLoading(true);

    try {
      await nhost.auth.sendPasswordResetEmail({
        email,
        options: {
          redirectTo: authRedirectUrl
        }
      });
      setNotice("Te enviamos un correo para recuperar tu password.");
    } catch (error) {
      setNotice(messageFromError(error));
    } finally {
      setIsLoading(false);
    }
  }

  async function signOut() {
    const refreshToken = session?.refreshTokenId;
    setNotice("");
    setIsLoading(true);

    try {
      if (refreshToken) {
        await nhost.auth.signOut({ refreshToken });
      }
      nhost.clearSession();
      setSession(null);
      onSessionChange(null);
    } catch (error) {
      setNotice(messageFromError(error));
    } finally {
      setIsLoading(false);
    }
  }

  if (!isNhostConfigured) {
    return (
      <div className="cyber-panel p-4 text-sm leading-6 text-cyber-muted">
        <p className="font-black text-cyber-text">Cuentas no configuradas</p>
        <p>Agrega `NEXT_PUBLIC_NHOST_SUBDOMAIN` y `NEXT_PUBLIC_NHOST_REGION` en `.env`.</p>
      </div>
    );
  }

  if (session?.user) {
    return (
      <div className="cyber-panel p-4">
        <p className="text-sm font-black uppercase tracking-wide text-cyber-muted">
          Cuenta
        </p>
        <p className="mt-2 break-words font-bold text-cyber-text">
          {session.user.email || session.user.displayName || session.user.id}
        </p>
        <button
          className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md border border-white/10 px-3 text-sm font-bold text-cyber-text transition hover:border-cyber-cyan/60 disabled:opacity-60"
          disabled={isLoading}
          onClick={signOut}
          type="button"
        >
          <LogOut className="h-4 w-4" />
          {isLoading ? <InlineLoader label="Cerrando" /> : "Salir"}
        </button>
      </div>
    );
  }

  return (
    <div className="cyber-panel p-4">
      <p className="text-sm font-black uppercase tracking-wide text-cyber-muted">
        Cuenta
      </p>
      <div className="mt-3 grid gap-2">
        <input
          className="min-h-10 rounded-md border border-white/10 bg-[#080d18] px-3 text-sm text-cyber-text outline-none focus:border-cyber-cyan"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="correo@ejemplo.com"
          type="email"
          value={email}
        />
        <input
          className="min-h-10 rounded-md border border-white/10 bg-[#080d18] px-3 text-sm text-cyber-text outline-none focus:border-cyber-cyan"
          onChange={(event) => setPassword(event.target.value)}
          placeholder="password"
          type="password"
          value={password}
        />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-cyber-cyan px-3 text-sm font-bold text-[#061015] transition hover:bg-cyber-mint disabled:opacity-60"
          disabled={isLoading || !email || !password}
          onClick={signIn}
          type="button"
        >
          <LogIn className="h-4 w-4" />
          {isLoading ? <InlineLoader label="Entrando" /> : "Entrar"}
        </button>
        <button
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-white/10 px-3 text-sm font-bold text-cyber-text transition hover:border-cyber-cyan/60 disabled:opacity-60"
          disabled={isLoading || !email || !password}
          onClick={signUp}
          type="button"
        >
          <UserPlus className="h-4 w-4" />
          {isLoading ? <InlineLoader label="Creando" /> : "Crear"}
        </button>
      </div>
      <button
        className="mt-3 text-left text-xs font-bold text-cyber-muted transition hover:text-cyber-cyan disabled:opacity-60"
        disabled={isLoading || !email}
        onClick={sendPasswordReset}
        type="button"
      >
        Olvide mi password
      </button>
      {notice ? <p className="mt-3 text-sm leading-6 text-cyber-pink">{notice}</p> : null}
    </div>
  );
}
