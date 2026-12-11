import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { PageMeta } from "@/components/shared/page-meta";
import { apiRequest, type AdminSessionResponse } from "@/lib/panther-api";

export default function PantherLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const destination = (location.state as { from?: string } | null)?.from || "/";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest<AdminSessionResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageMeta title="Acceso administrativo | PANTHER CASINO" description="Acceso seguro para administradores de PANTHER CASINO" />
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090909] px-4 py-12 text-white">
        <div className="pointer-events-none absolute -left-32 -top-40 size-96 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -right-20 size-[30rem] rounded-full bg-amber-700/10 blur-3xl" />
        <div className="relative w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-2xl font-black text-amber-300 shadow-lg shadow-amber-950/30">P</div>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.35em] text-amber-400">PANTHER CASINO</p>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">Acceso administrativo</h1>
            <p className="mt-2 text-sm text-gray-400">Solo para cuentas autorizadas y aprovisionadas manualmente.</p>
          </div>
          <form onSubmit={submit} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-8">
            <label className="mb-2 block text-sm font-medium text-gray-200" htmlFor="admin-email">Correo del administrador</label>
            <input id="admin-email" autoComplete="username" type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/10" placeholder="admin@example.com" />
            <label className="mb-2 mt-5 block text-sm font-medium text-gray-200" htmlFor="admin-password">Contraseña</label>
            <div className="relative">
              <input id="admin-password" autoComplete="current-password" type={showPassword ? "text" : "password"} required minLength={10} maxLength={256} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 pr-20 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/10" placeholder="Contraseña segura" />
              <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-3 text-xs font-semibold text-amber-400 hover:text-amber-300">{showPassword ? "Ocultar" : "Mostrar"}</button>
            </div>
            {error && <div role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-sm text-red-200">{error}</div>}
            <button type="submit" disabled={loading} className="mt-6 flex w-full items-center justify-center rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-gray-950 transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60">{loading ? "Verificando..." : "Iniciar sesión"}</button>
            <p className="mt-5 text-center text-xs leading-5 text-gray-500">No hay registro público. El acceso debe ser concedido por el propietario del proyecto.</p>
          </form>
          <p className="mt-5 text-center text-[10px] uppercase tracking-[0.18em] text-gray-600">Entorno administrativo · Acceso controlado</p>
        </div>
      </main>
    </>
  );
}
