import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router";
import { apiRequest, type AdminSessionResponse } from "@/lib/panther-api";

export default function AdminAuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"checking" | "authenticated" | "unauthenticated">("checking");

  useEffect(() => {
    let active = true;
    apiRequest<AdminSessionResponse>("/api/auth/me")
      .then(() => { if (active) setState("authenticated"); })
      .catch(() => { if (active) setState("unauthenticated"); });
    return () => { active = false; };
  }, []);

  if (state === "checking") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-950 px-5 text-white">
        <div className="text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-xl font-black text-amber-400">P</div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">PANTHER CASINO</p>
          <p className="mt-2 text-sm text-gray-400">Verificando acceso administrativo...</p>
        </div>
      </main>
    );
  }

  if (state === "unauthenticated") return <Navigate to="/admin-login" replace />;
  return <>{children}</>;
}
