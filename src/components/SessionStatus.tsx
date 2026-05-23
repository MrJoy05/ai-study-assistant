"use client";

import { ShieldCheck, ShieldAlert } from "lucide-react";
import type { NhostSession } from "@/types/nhost";

function minutesLeft(session: NhostSession | null) {
  const exp = session?.decodedToken?.exp;
  if (!exp) {
    return null;
  }

  return Math.max(0, Math.round((exp * 1000 - Date.now()) / 60000));
}

export function SessionStatus({ session }: { session: NhostSession | null }) {
  const remaining = minutesLeft(session);

  return (
    <div className="cyber-panel p-4 text-sm leading-6">
      <div className="flex items-center gap-2 font-black text-cyber-text">
        {session ? (
          <ShieldCheck className="h-5 w-5 text-cyber-mint" />
        ) : (
          <ShieldAlert className="h-5 w-5 text-cyber-gold" />
        )}
        Sesion y seguridad
      </div>
      <p className="mt-2 text-cyber-muted">
        {session
          ? `Sesion activa${remaining !== null ? ` · expira aprox. en ${remaining} min` : ""}. Nhost refresca tokens cuando corresponde.`
          : "Sin cuenta: puedes probar la app, pero tu progreso se guarda solo localmente."}
      </p>
    </div>
  );
}
