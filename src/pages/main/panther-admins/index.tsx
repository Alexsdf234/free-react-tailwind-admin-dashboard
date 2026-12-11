import { PageMeta } from "@/components/shared/page-meta";
import { apiRequest, type AdminSessionResponse } from "@/lib/panther-api";
import { useEffect, useState, type FormEvent } from "react";

type AdminUser = {
  id: string;
  email: string;
  display_name: string;
  role: "owner" | "admin" | "operator" | "auditor";
  is_active: boolean;
  created_at: string;
  updated_at: string;
};
type Notice = { kind: "success" | "error"; text: string } | null;

const panel = "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900";
const field = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10 dark:border-white/10 dark:bg-gray-950 dark:text-gray-100";
const goldButton = "inline-flex items-center justify-center rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-gray-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton = "inline-flex items-center justify-center rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/5";

const roleLabels: Record<AdminUser["role"], string> = {
  owner: "Propietario",
  admin: "Administrador",
  operator: "Operador",
  auditor: "Auditor",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
}

export default function PantherAdminsPage() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [currentAdminId, setCurrentAdminId] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [roles, setRoles] = useState<Record<string, AdminUser["role"]>>({});
  const [activeStates, setActiveStates] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const canManage = permissions.includes("admins:write");

  async function load() {
    setLoading(true);
    try {
      const [session, response] = await Promise.all([
        apiRequest<AdminSessionResponse>("/api/auth/me"),
        apiRequest<{ admins: AdminUser[] }>("/api/admins"),
      ]);
      setCurrentAdminId(session.user.id);
      setPermissions(session.permissions);
      setAdmins(response.admins);
      setRoles(Object.fromEntries(response.admins.map((admin) => [admin.id, admin.role])));
      setActiveStates(Object.fromEntries(response.admins.map((admin) => [admin.id, admin.is_active])));
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo cargar el equipo administrativo." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get("display_name") || "").trim();
    const email = String(form.get("email") || "").trim();
    const role = String(form.get("role") || "operator");
    if (!window.confirm("Enviar invitación administrativa a " + email + "?")) return;

    setSaving(true);
    setNotice(null);
    try {
      await apiRequest("/api/admins", {
        method: "POST",
        body: JSON.stringify({ display_name: displayName, email, role }),
      });
      setShowInvite(false);
      setNotice({ kind: "success", text: "Invitación enviada. La persona deberá aceptar el correo y definir su contraseña." });
      await load();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo enviar la invitación." });
    } finally {
      setSaving(false);
    }
  }

  async function saveAccess(admin: AdminUser) {
    if (admin.id === currentAdminId) {
      setNotice({ kind: "error", text: "No puedes modificar tu propia cuenta desde el panel." });
      return;
    }
    const role = roles[admin.id] || admin.role;
    const isActive = activeStates[admin.id] ?? admin.is_active;
    if (role === admin.role && isActive === admin.is_active) return;
    if (!window.confirm("Confirmas actualizar el acceso de " + admin.display_name + "?")) return;

    const reason = window.prompt("Motivo obligatorio para auditoría:");
    if (!reason || reason.trim().length < 5) {
      setNotice({ kind: "error", text: "Debes introducir un motivo de al menos cinco caracteres." });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      await apiRequest("/api/admins/" + admin.id, {
        method: "PATCH",
        body: JSON.stringify({ role, is_active: isActive, reason: reason.trim() }),
      });
      setNotice({ kind: "success", text: "Acceso administrativo actualizado y registrado en auditoría." });
      await load();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo actualizar el acceso." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-full space-y-6">
      <PageMeta title="PANTHER CASINO | Administradores" description="Gestión manual de accesos administrativos de PANTHER CASINO" />
      <header className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-gray-950 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-400">Acceso y equipo</p>
            <h1 className="mt-2 text-3xl font-bold">Administradores</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-300">Invitaciones, roles y accesos gestionados manualmente por el propietario.</p>
          </div>
          <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300">Sin IA administradora</span>
        </div>
      </header>

      <div className="rounded-xl border border-amber-500/20 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-900 dark:bg-amber-400/5 dark:text-amber-200">
        Solo las personas autorizadas tienen acceso. La invitación depende del correo transaccional configurado en Supabase.
      </div>

      {notice && <div role="status" className={"rounded-xl border px-4 py-3 text-sm " + (notice.kind === "success" ? "border-emerald-500/20 bg-emerald-50 text-emerald-800 dark:bg-emerald-400/5 dark:text-emerald-200" : "border-red-500/20 bg-red-50 text-red-800 dark:bg-red-400/5 dark:text-red-200")}>{notice.text}</div>}

      <section className={panel}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-gray-900 dark:text-white">Equipo administrativo</h2><p className="mt-1 text-xs text-gray-500">{admins.length} cuentas registradas</p></div>
          {canManage && <button type="button" className={goldButton} onClick={() => setShowInvite((value) => !value)}>Invitar administrador</button>}
        </div>

        {showInvite && canManage && <form onSubmit={invite} className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-amber-500/20 bg-amber-50/40 p-4 dark:bg-amber-400/5 sm:grid-cols-3">
          <input className={field} name="display_name" required minLength={2} maxLength={100} placeholder="Nombre completo" />
          <input className={field} name="email" type="email" required maxLength={254} placeholder="Correo electrónico" />
          <select className={field} name="role" defaultValue="operator">
            <option value="operator">Operador</option>
            <option value="auditor">Auditor</option>
            <option value="admin">Administrador</option>
          </select>
          <div className="flex gap-2 sm:col-span-3">
            <button className={goldButton} disabled={saving}>Enviar invitación</button>
            <button type="button" className={quietButton} onClick={() => setShowInvite(false)}>Cancelar</button>
          </div>
          <p className="text-xs leading-5 text-gray-500 sm:col-span-3">La invitación se enviará desde Supabase Auth. No se comparte ninguna contraseña con el administrador que invita.</p>
        </form>}

        {loading ? <div className="py-12 text-center text-sm text-gray-500">Cargando administradores...</div> : admins.length === 0 ? <div className="py-12 text-center text-sm text-gray-500">No hay administradores registrados.</div> : (
          <div className="space-y-3">
            {admins.map((admin) => {
              const isSelf = admin.id === currentAdminId;
              return (
                <article key={admin.id} className="rounded-xl border border-gray-100 p-4 dark:border-white/10">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-gray-900 dark:text-white">{admin.display_name}</p>
                        {isSelf && <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">TU CUENTA</span>}
                        <span className={"rounded-full px-2.5 py-1 text-xs font-medium " + (admin.is_active ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300")}>{admin.is_active ? "Activo" : "Desactivado"}</span>
                      </div>
                      <p className="mt-1 break-all text-xs text-gray-500">{admin.email}</p>
                      <p className="mt-1 text-[11px] text-gray-400">Añadido: {formatDate(admin.created_at)}</p>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:min-w-[440px]">
                      <select className={field} value={roles[admin.id] || admin.role} disabled={!canManage || isSelf || saving} onChange={(event) => setRoles((current) => ({ ...current, [admin.id]: event.target.value as AdminUser["role"] }))}>
                        <option value="owner">Propietario</option>
                        <option value="admin">Administrador</option>
                        <option value="operator">Operador</option>
                        <option value="auditor">Auditor</option>
                      </select>
                      <select className={field} value={(activeStates[admin.id] ?? admin.is_active) ? "active" : "inactive"} disabled={!canManage || isSelf || saving} onChange={(event) => setActiveStates((current) => ({ ...current, [admin.id]: event.target.value === "active" }))}>
                        <option value="active">Activo</option>
                        <option value="inactive">Desactivado</option>
                      </select>
                      <button type="button" className={goldButton} disabled={!canManage || isSelf || saving || ((roles[admin.id] || admin.role) === admin.role && (activeStates[admin.id] ?? admin.is_active) === admin.is_active)} onClick={() => void saveAccess(admin)}>Guardar cambios</button>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] leading-5 text-gray-400">Rol actual: {roleLabels[admin.role]}. Los cambios necesitan una razón y quedan registrados en auditoría. No puedes editar tu propia cuenta.</p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className={panel}>
        <h2 className="font-semibold text-gray-900 dark:text-white">Protección del propietario</h2>
        <p className="mt-2 text-sm leading-6 text-gray-500 dark:text-gray-400">La base de datos impide que te modifiques a ti mismo o que se desactive el último propietario activo. La creación del primer propietario se realiza manualmente durante la instalación. Ningún agente de IA puede invitar personas, cambiar roles ni ejecutar operaciones administrativas.</p>
      </section>
    </div>
  );
}
