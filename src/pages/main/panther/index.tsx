import { PageMeta } from "@/components/shared/page-meta";
import { apiRequest } from "@/lib/panther-api";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router";

type DemoUser = { id: string; display_name: string; email: string; status: "active" | "review" | "suspended"; created_at: string; demo_credit_accounts?: { balance: number }[] | { balance: number } | null };
type Game = { id: string; slug: string; name: string; category: string; status: "available" | "paused" | "testing"; rtp_percent: number | null; rules_version: string };
type Session = { id: string; status: string; started_at: string; ended_at: string | null; demo_users?: { display_name: string; email: string } | null; games?: { name: string; slug: string } | null };
type AuditEvent = { id: number; action: string; resource_type: string; resource_id: string | null; metadata: Record<string, unknown>; created_at: string; admin_users?: { display_name: string; email: string } | null };
type Setting = { setting_key: string; value: boolean; updated_at: string };
type CreditLedgerEntry = { id: number; entry_type: "grant" | "revoke"; amount: number; balance_after: number; reason: string; created_at: string; admin_users?: { display_name: string; email: string } | null };
type DashboardMetrics = { users: number; active_sessions: number; games: number; audit_events: number; demo_only: boolean };
type Notice = { kind: "success" | "error"; text: string } | null;

const panel = "rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-gray-900";
const field = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10 dark:border-white/10 dark:bg-gray-950 dark:text-gray-100";
const goldButton = "inline-flex items-center justify-center rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-gray-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton = "inline-flex items-center justify-center rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/5";
const formatDate = (value: string) => new Date(value).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
const number = (value: number) => new Intl.NumberFormat("es-CO").format(value);
const balanceOf = (user: DemoUser) => Array.isArray(user.demo_credit_accounts) ? Number(user.demo_credit_accounts[0]?.balance || 0) : Number(user.demo_credit_accounts?.balance || 0);

function Status({ value }: { value: string }) {
  const label: Record<string, string> = { active: "Activo", review: "En revisión", suspended: "Suspendido", available: "Disponible", paused: "Pausado", testing: "En pruebas", completed: "Finalizada", cancelled: "Cancelada" };
  const positive = ["active", "available", "completed"].includes(value);
  const warning = ["review", "testing"].includes(value);
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${positive ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" : warning ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300"}`}>{label[value] || value}</span>;
}

function Heading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="mb-6"><p className="text-[11px] font-bold uppercase tracking-[0.24em] text-amber-600 dark:text-amber-400">{eyebrow}</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-950 dark:text-white sm:text-3xl">{title}</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500 dark:text-gray-400">{description}</p></div>;
}

function DemoNotice() {
  return <div className="mb-5 flex flex-col gap-1 rounded-xl border border-amber-500/20 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-900 dark:bg-amber-400/5 dark:text-amber-200"><strong>ENTORNO DE DEMOSTRACIÓN</strong><span>Todos los datos y créditos de esta instalación son ficticios. No se admiten depósitos, retiros ni apuestas con dinero real.</span></div>;
}

function NoticeBox({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return <div role="status" className={`mb-4 rounded-xl border px-4 py-3 text-sm ${notice.kind === "success" ? "border-emerald-500/20 bg-emerald-50 text-emerald-800 dark:bg-emerald-400/5 dark:text-emerald-200" : "border-red-500/20 bg-red-50 text-red-800 dark:bg-red-400/5 dark:text-red-200"}`}>{notice.text}</div>;
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-12 text-center text-sm text-gray-500 dark:text-gray-400">{children}</div>;
}

export default function PantherAdminPage() {
  const { pathname } = useLocation();
  const section = pathname.replace("/", "") || "dashboard";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [dashboard, setDashboard] = useState<DashboardMetrics | null>(null);
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [games, setGames] = useState<Game[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [settings, setSettings] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showCreateGame, setShowCreateGame] = useState(false);
  const [creditUser, setCreditUser] = useState<string | null>(null);
  const [creditRequestKeys, setCreditRequestKeys] = useState<Record<string, string>>({});
  const [ledgerForUser, setLedgerForUser] = useState<string | null>(null);
  const [ledgerRows, setLedgerRows] = useState<CreditLedgerEntry[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const can = (permission: string) => permissions.includes(permission);

  const info: Record<string, { eyebrow: string; title: string; description: string }> = {
    dashboard: { eyebrow: "Centro de control", title: "Resumen operativo", description: "Indicadores consultados directamente desde el backend de PANTHER. Todas las operaciones y decisiones son gestionadas por personas autorizadas." },
    users: { eyebrow: "Gestión de cuentas", title: "Usuarios", description: "Crea cuentas de demostración, consulta sus saldos ficticios y administra sus estados." },
    games: { eyebrow: "Catálogo y reglas", title: "Juegos", description: "Gestiona manualmente el catálogo y los estados de los juegos de demostración." },
    sessions: { eyebrow: "Actividad de plataforma", title: "Sesiones", description: "Consulta las sesiones registradas por el backend." },
    audit: { eyebrow: "Trazabilidad", title: "Auditoría", description: "Revisa las acciones administrativas registradas por PostgreSQL." },
    settings: { eyebrow: "Control de plataforma", title: "Configuración", description: "Administra manualmente las opciones operativas permitidas para esta instalación." },
  };
  const heading = info[section] || info.dashboard;

  async function reload() {
    setLoading(true);
    try {
      if (section === "dashboard") {
        const data = await apiRequest<DashboardMetrics>("/api/dashboard");
        setDashboard(data);
      } else if (section === "users") {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (statusFilter !== "all") params.set("status", statusFilter);
        params.set("page", String(usersPage));
        const [data, settingsData] = await Promise.all([
          apiRequest<{ users: DemoUser[]; total: number; page: number; per_page: number }>(`/api/users?${params.toString()}`),
          apiRequest<{ settings: Setting[] }>("/api/settings"),
        ]);
        setUsers(data.users);
        setUsersTotal(data.total);
        setSettings(Object.fromEntries(settingsData.settings.map((setting) => [setting.setting_key, setting.value])));
      } else if (section === "games") {
        const [data, settingsData] = await Promise.all([
          apiRequest<{ games: Game[] }>("/api/games"),
          apiRequest<{ settings: Setting[] }>("/api/settings"),
        ]);
        setGames(data.games);
        setSettings(Object.fromEntries(settingsData.settings.map((setting) => [setting.setting_key, setting.value])));
      } else if (section === "sessions") {
        const data = await apiRequest<{ sessions: Session[] }>("/api/sessions");
        setSessions(data.sessions);
      } else if (section === "audit") {
        const data = await apiRequest<{ events: AuditEvent[] }>("/api/audit");
        setEvents(data.events);
      } else if (section === "settings") {
        const data = await apiRequest<{ settings: Setting[] }>("/api/settings");
        setSettings(Object.fromEntries(data.settings.map((setting) => [setting.setting_key, setting.value])));
      }
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo cargar la información." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiRequest<{ permissions: string[] }>("/api/auth/me").then((session) => setPermissions(session.permissions)).catch(() => setPermissions([]));
  }, []);

    useEffect(() => { void reload(); }, [section, search, statusFilter, usersPage]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    try {
      await apiRequest("/api/users", { method: "POST", body: JSON.stringify({ display_name: form.get("display_name"), email: form.get("email") }) });
      setShowCreateUser(false);
      setUsersPage(1);
      setNotice({ kind: "success", text: "Usuario de demostración creado." });
      await reload();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo crear el usuario." });
    } finally { setSaving(false); }
  }

  async function updateUserStatus(user: DemoUser) {
    const next = user.status === "suspended" ? "active" : "suspended";
    const action = next === "suspended" ? "suspender" : "reactivar";
    if (!window.confirm(`¿Confirmas ${action} la cuenta demo de ${user.display_name}?`)) return;
    setSaving(true);
    try {
      await apiRequest(`/api/users/${user.id}/status`, { method: "PATCH", body: JSON.stringify({ status: next, reason: "Cambio manual confirmado desde el panel." }) });
      setNotice({ kind: "success", text: `Estado actualizado: ${next}.` });
      await reload();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo actualizar el usuario." });
    } finally { setSaving(false); }
  }

  async function toggleCreditLedger(userId: string) {
    if (ledgerForUser === userId) { setLedgerForUser(null); return; }
    setLedgerForUser(userId);
    try {
      const result = await apiRequest<{ ledger: CreditLedgerEntry[] }>(`/api/users/${userId}/ledger`);
      setLedgerRows(result.ledger);
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo consultar el libro mayor." });
    }
  }

  async function adjustCredits(event: FormEvent<HTMLFormElement>, userId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    const direction = String(form.get("direction"));
    const reason = String(form.get("reason") || "");
    const confirmation = form.get("confirmation") === "on";
    const idempotencyKey = creditRequestKeys[userId] || crypto.randomUUID();
    setCreditRequestKeys((current) => ({ ...current, [userId]: idempotencyKey }));
    setSaving(true);
    try {
      await apiRequest(`/api/users/${userId}/credits`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({ amount, direction, reason, confirmation }),
      });
      setCreditUser(null);
      setCreditRequestKeys((current) => {
        const next = { ...current };
        delete next[userId];
        return next;
      });
      setNotice({ kind: "success", text: "Movimiento de créditos demo registrado en el libro mayor." });
      await reload();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo ajustar el saldo." });
    } finally { setSaving(false); }
  }

  async function createGame(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const rtpValue = String(form.get("rtp_percent") || "").trim();
    setSaving(true);
    try {
      await apiRequest("/api/games", { method: "POST", body: JSON.stringify({ slug: form.get("slug"), name: form.get("name"), category: form.get("category"), rtp_percent: rtpValue ? Number(rtpValue) : null }) });
      setShowCreateGame(false);
      setNotice({ kind: "success", text: "Juego creado en estado pausado. Revisa sus reglas antes de habilitarlo." });
      await reload();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo crear el juego." });
    } finally { setSaving(false); }
  }

  async function updateGame(game: Game) {
    const next = game.status === "available" ? "paused" : "available";
    const action = next === "paused" ? "pausar" : "habilitar";
    if (!window.confirm(`¿Confirmas ${action} el juego ${game.name}?`)) return;
    setSaving(true);
    try {
      await apiRequest(`/api/games/${game.id}/status`, { method: "PATCH", body: JSON.stringify({ status: next }) });
      setNotice({ kind: "success", text: `Estado del juego actualizado a ${next}.` });
      await reload();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo actualizar el juego." });
    } finally { setSaving(false); }
  }

  async function updateSetting(key: string, value: boolean) {
    const previous = settings[key];
    setSettings((current) => ({ ...current, [key]: value }));
    setSaving(true);
    try {
      await apiRequest(`/api/settings/${key}`, { method: "PATCH", body: JSON.stringify({ value }) });
      setNotice({ kind: "success", text: "Configuración guardada en el servidor." });
    } catch (error) {
      setSettings((current) => ({ ...current, [key]: previous }));
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "No se pudo guardar la configuración." });
    } finally { setSaving(false); }
  }

  const activeUsers = useMemo(() => users.filter((user) => user.status === "active").length, [users]);
  const totalDemoCredits = useMemo(() => users.reduce((sum, user) => sum + balanceOf(user), 0), [users]);

  return (
    <div className="min-h-full space-y-6">
      <PageMeta title={`PANTHER CASINO | ${heading.title}`} description={heading.description} />
      <header className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-[#101010] px-5 py-5 text-white shadow-lg sm:px-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3"><div className="flex size-11 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-lg font-black text-amber-300">P</div><div><p className="text-[10px] font-bold uppercase tracking-[0.28em] text-amber-400">Panther casino</p><p className="mt-0.5 text-sm font-semibold text-white">Centro de administración</p></div></div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-300"><span className="size-2 rounded-full bg-emerald-400" /> Operación humana</div>
        </div>
      </header>
      <nav aria-label="Navegación administrativa" className="flex gap-1 overflow-x-auto rounded-2xl border border-gray-200 bg-white p-1.5 shadow-sm dark:border-white/10 dark:bg-gray-900">
        {[{to:"/",label:"Resumen"},{to:"/users",label:"Usuarios"},{to:"/admins",label:"Administradores",permission:"admins:read"},{to:"/games",label:"Juegos"},{to:"/sessions",label:"Sesiones"},{to:"/audit",label:"Auditoría"},{to:"/settings",label:"Configuración"}].filter((item) => !("permission" in item) || can(String(item.permission))).map((item) => <Link key={item.to} to={item.to} className={`whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${pathname === item.to ? "bg-gray-950 text-amber-300 dark:bg-amber-400 dark:text-gray-950" : "text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"}`}>{item.label}</Link>)}
      </nav>

      <Heading {...heading} />
      <DemoNotice />
      <NoticeBox notice={notice} />

      {loading ? <div className={`${panel} p-10 text-center text-sm text-gray-500`}>Consultando el backend...</div> : <>
        {section === "dashboard" && dashboard && <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[{label:"Usuarios demo",value:dashboard.users,detail:"Cuentas ficticias registradas"},{label:"Sesiones activas",value:dashboard.active_sessions,detail:"Actividad registrada"},{label:"Juegos en catálogo",value:dashboard.games,detail:"Fichas configuradas"},{label:"Eventos de auditoría",value:dashboard.audit_events,detail:"Acciones administrativas"}].map((metric) => <article key={metric.label} className={`${panel} p-5`}><p className="text-xs font-medium text-gray-500">{metric.label}</p><p className="mt-3 text-3xl font-bold tabular-nums text-gray-950 dark:text-white">{number(metric.value)}</p><p className="mt-2 text-xs text-gray-400">{metric.detail}</p></article>)}
          </div>
          <section className={`${panel} p-5 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-gray-900 dark:text-white">Control humano de la plataforma</h2><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">No hay IA con permisos de administración. Las acciones sensibles requieren una persona autenticada con el rol correspondiente.</p></div><span className="rounded-full border border-emerald-500/20 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">Administración manual</span></div>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[{to:"/users",title:"Gestionar usuarios",description:"Estados, créditos ficticios y trazabilidad."},{to:"/games",title:"Gestionar juegos",description:"Catálogo y disponibilidad manual."},{to:"/admins",title:"Equipo administrativo",description:"Invitaciones y permisos por rol."},{to:"/sessions",title:"Consultar sesiones",description:"Actividad de demostración."},{to:"/audit",title:"Revisar auditoría",description:"Historial de cambios administrativos."},{to:"/settings",title:"Configuración",description:"Mantenimiento y confirmaciones."}].map((item) => <Link key={item.to} to={item.to} className="rounded-xl border border-gray-100 p-4 transition hover:border-amber-400/50 hover:bg-amber-50/30 dark:border-white/10 dark:hover:bg-amber-400/5"><p className="text-sm font-semibold text-gray-900 dark:text-white">{item.title}</p><p className="mt-1 text-xs leading-5 text-gray-500">{item.description}</p></Link>)}
            </div>
          </section>
        </>}
        {section === "users" && <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className={`${panel} p-4`}><p className="text-xs text-gray-500">Usuarios encontrados</p><p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{number(usersTotal)}</p></div>
            <div className={`${panel} p-4`}><p className="text-xs text-gray-500">Activos en esta página</p><p className="mt-2 text-2xl font-bold text-emerald-600">{activeUsers}</p></div>
            <div className={`${panel} p-4`}><p className="text-xs text-gray-500">Créditos ficticios en esta página</p><p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{number(totalDemoCredits)}</p></div>
          </div>
          <section className={`${panel} p-4 sm:p-5`}>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center"><input className={field} value={search} maxLength={100} onChange={(e) => { setSearch(e.target.value); setUsersPage(1); }} placeholder="Buscar por nombre, correo o ID..." aria-label="Buscar usuarios" /><select className={`${field} sm:max-w-48`} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setUsersPage(1); }} aria-label="Filtrar estado"><option value="all">Todos los estados</option><option value="active">Activos</option><option value="review">En revisión</option><option value="suspended">Suspendidos</option></select>{can("users:write") && <button type="button" className={goldButton} onClick={() => setShowCreateUser((value) => !value)}>Crear usuario demo</button>}</div>
            {showCreateUser && <form onSubmit={createUser} className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-amber-500/20 bg-amber-50/40 p-4 dark:bg-amber-400/5 sm:grid-cols-3"><input className={field} name="display_name" required minLength={2} maxLength={100} placeholder="Nombre visible" /><input className={field} name="email" type="email" required maxLength={254} placeholder="Correo ficticio" /><button className={goldButton} disabled={saving}>Guardar usuario</button></form>}
            <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead><tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400 dark:border-white/10"><th className="pb-3 font-medium">Usuario</th><th className="pb-3 font-medium">Alta</th><th className="pb-3 font-medium">Créditos demo</th><th className="pb-3 font-medium">Estado</th><th className="pb-3 text-right font-medium">Acciones manuales</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-b border-gray-50 last:border-0 dark:border-white/5"><td className="py-4"><p className="font-semibold text-gray-800 dark:text-gray-100">{user.display_name}</p><p className="mt-1 text-xs text-gray-500">{user.email}</p></td><td className="py-4 text-gray-500">{formatDate(user.created_at)}</td><td className="py-4 font-semibold tabular-nums text-gray-800 dark:text-gray-200">{number(balanceOf(user))}</td><td className="py-4"><Status value={user.status} /></td><td className="space-x-2 py-4 text-right">{can("users:read") && <button type="button" onClick={() => void toggleCreditLedger(user.id)} className={quietButton}>Libro mayor</button>}{can("credits:write") && <button type="button" disabled={saving} onClick={() => { if (creditUser === user.id) setCreditUser(null); else { setCreditUser(user.id); setCreditRequestKeys((current) => ({ ...current, [user.id]: current[user.id] || crypto.randomUUID() })); } }} className={quietButton}>Ajustar créditos</button>}{can("users:write") && <button type="button" disabled={saving} onClick={() => void updateUserStatus(user)} className={quietButton}>{user.status === "suspended" ? "Reactivar" : "Suspender"}</button>}</td></tr>)}</tbody></table>{users.length === 0 && <Empty>No hay usuarios. Crea una cuenta de demostración para comenzar.</Empty>}</div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 dark:border-white/10">
              <p className="text-xs text-gray-500">Página {usersPage} de {Math.max(1, Math.ceil(usersTotal / 50))} · {number(usersTotal)} usuarios · 50 por página</p>
              <div className="flex items-center gap-2">
                <button type="button" className={quietButton} disabled={usersPage <= 1 || loading} onClick={() => setUsersPage((page) => Math.max(1, page - 1))}>Anterior</button>
                <button type="button" className={quietButton} disabled={usersPage >= Math.ceil(usersTotal / 50) || loading} onClick={() => setUsersPage((page) => page + 1)}>Siguiente</button>
              </div>
            </div>
            {ledgerForUser && <div className="mt-5 overflow-x-auto rounded-xl border border-gray-200 p-4 dark:border-white/10"><div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-semibold text-gray-900 dark:text-white">Libro mayor de créditos demo</h3><button type="button" className={quietButton} onClick={() => setLedgerForUser(null)}>Cerrar</button></div><table className="w-full min-w-[640px] text-left text-sm"><thead><tr className="border-b border-gray-100 text-xs uppercase text-gray-400 dark:border-white/10"><th className="pb-3 font-medium">Movimiento</th><th className="pb-3 font-medium">Cantidad</th><th className="pb-3 font-medium">Saldo posterior</th><th className="pb-3 font-medium">Motivo / administrador</th><th className="pb-3 font-medium">Fecha</th></tr></thead><tbody>{ledgerRows.map((entry) => <tr key={entry.id} className="border-b border-gray-50 last:border-0 dark:border-white/5"><td className="py-3">{entry.entry_type === "grant" ? "Asignación" : "Retiro demo"}</td><td className="py-3 font-semibold tabular-nums">{number(Math.abs(entry.amount))}</td><td className="py-3 tabular-nums">{number(entry.balance_after)}</td><td className="py-3"><p>{entry.reason}</p><p className="mt-1 text-xs text-gray-400">{entry.admin_users?.display_name || "Administrador"}</p></td><td className="py-3 text-xs text-gray-500">{formatDate(entry.created_at)}</td></tr>)}</tbody></table>{ledgerRows.length === 0 && <Empty>No hay movimientos para esta cuenta.</Empty>}</div>}
            {creditUser && <form onSubmit={(event) => void adjustCredits(event, creditUser)} className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-amber-500/20 p-4 sm:grid-cols-2"><h3 className="font-semibold text-gray-900 dark:text-white sm:col-span-2">Movimiento de créditos virtuales</h3><select className={field} name="direction"><option value="grant">Asignar créditos</option><option value="revoke">Retirar créditos demo</option></select><input className={field} name="amount" type="number" min="1" max="1000000" step="1" required placeholder="Cantidad entera" /><input className={`${field} sm:col-span-2`} name="reason" required minLength={5} maxLength={500} placeholder="Motivo obligatorio para auditoría" /><label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 sm:col-span-2"><input name="confirmation" type="checkbox" className="size-4 accent-amber-500" required={settings.confirm_sensitive_actions !== false} /> Confirmo que este movimiento es exclusivamente de créditos virtuales.</label><div className="flex gap-2 sm:col-span-2"><button className={goldButton} disabled={saving}>Registrar movimiento</button><button type="button" className={quietButton} onClick={() => setCreditUser(null)}>Cancelar</button></div></form>}
          </section>
        </>}

        {section === "games" && <>
          <section className={`${panel} p-4 sm:p-5`}><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-gray-900 dark:text-white">Catálogo de juegos</h2><p className="mt-1 text-xs text-gray-500">Los juegos nuevos comienzan pausados por defecto.</p></div>{can("games:write") && <button className={goldButton} type="button" onClick={() => setShowCreateGame((value) => !value)}>Añadir juego</button>}</div>
            {showCreateGame && <form onSubmit={createGame} className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-amber-500/20 bg-amber-50/40 p-4 dark:bg-amber-400/5 sm:grid-cols-2"><input className={field} name="name" required minLength={2} maxLength={100} placeholder="Nombre del juego" /><input className={field} name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={64} placeholder="slug-unico" /><input className={field} name="category" required minLength={2} maxLength={40} placeholder="Categoría" /><input className={field} name="rtp_percent" type="number" min="0.01" max="100" step="0.01" placeholder="RTP de referencia (%) — opcional" /><div className="flex gap-2 sm:col-span-2"><button className={goldButton} disabled={saving}>Crear pausado</button><button type="button" className={quietButton} onClick={() => setShowCreateGame(false)}>Cancelar</button></div></form>}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">{games.map((game) => <article key={game.id} className="rounded-xl border border-gray-200 p-5 dark:border-white/10"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">{game.category} · {game.slug}</p><h3 className="mt-2 text-lg font-bold text-gray-900 dark:text-white">{game.name}</h3><p className="mt-1 text-xs text-gray-500">Versión de reglas: {game.rules_version}</p></div><Status value={game.status} /></div><div className="mt-4 flex items-center justify-between gap-3"><div><p className="text-xs text-gray-500">RTP informativo</p><p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{game.rtp_percent === null ? "No definido" : `${Number(game.rtp_percent).toFixed(2)}%`}</p></div>{can("games:write") && <button type="button" disabled={saving || game.status === "testing"} className={quietButton} onClick={() => void updateGame(game)}>{game.status === "available" ? "Pausar" : "Habilitar demo"}</button>}</div></article>)}</div>{games.length === 0 && <Empty>El catálogo está vacío. Añade un juego para configurar su ficha.</Empty>}
          </section>
          <div className={`${panel} p-5`}><h2 className="font-semibold text-gray-900 dark:text-white">Control de integridad</h2><p className="mt-2 text-sm leading-6 text-gray-500 dark:text-gray-400">El RTP es informativo y debe corresponder a reglas y probabilidades aprobadas. La interfaz no modifica resultados ni probabilidades de una partida. El motor verificable de juego todavía no forma parte del backend.</p></div>
        </>}

        {section === "sessions" && <section className={`${panel} overflow-x-auto p-4 sm:p-5`}><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400 dark:border-white/10"><th className="pb-3 font-medium">ID</th><th className="pb-3 font-medium">Usuario</th><th className="pb-3 font-medium">Juego</th><th className="pb-3 font-medium">Inicio</th><th className="pb-3 font-medium">Estado</th></tr></thead><tbody>{sessions.map((session) => <tr key={session.id} className="border-b border-gray-50 last:border-0 dark:border-white/5"><td className="py-4 font-semibold text-gray-800 dark:text-gray-200">{session.id.slice(0, 8)}</td><td className="py-4 text-gray-600 dark:text-gray-300">{session.demo_users?.display_name || "—"}</td><td className="py-4 text-gray-600 dark:text-gray-300">{session.games?.name || "—"}</td><td className="py-4 text-gray-500">{formatDate(session.started_at)}</td><td className="py-4"><Status value={session.status} /></td></tr>)}</tbody></table>{sessions.length === 0 && <Empty>No hay sesiones registradas en el backend.</Empty>}</section>}

        {section === "audit" && <section className={`${panel} p-4 sm:p-5`}><div className="space-y-3">{events.map((event) => <article key={event.id} className="flex flex-col gap-2 rounded-xl border border-gray-100 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{event.action}</p><p className="mt-1 text-xs text-gray-500">{event.admin_users?.display_name || "Sistema"} · {event.resource_type} · {event.resource_id || "—"}</p><p className="mt-1 text-xs text-gray-400">{formatDate(event.created_at)}</p></div><span className="rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600 dark:bg-white/5 dark:text-gray-300">#{event.id}</span></article>)}</div>{events.length === 0 && <Empty>Aún no hay eventos administrativos registrados.</Empty>}</section>}

        {section === "settings" && <section className={`${panel} max-w-3xl p-5 sm:p-6`}><h2 className="font-semibold text-gray-900 dark:text-white">Controles de plataforma</h2><p className="mt-1 text-xs text-gray-500">Los cambios se guardan en PostgreSQL y generan una entrada de auditoría.</p><div className="mt-4 divide-y divide-gray-100 dark:divide-white/10">
          {[{key:"maintenance_mode",label:"Modo mantenimiento",description:"Indica que la plataforma está en mantenimiento."},{key:"confirm_sensitive_actions",label:"Confirmación de acciones sensibles",description:"Exige confirmación adicional al ajustar créditos demo."}].map((setting) => <label key={setting.key} className="flex cursor-pointer items-center justify-between gap-4 py-5"><span><span className="block text-sm font-medium text-gray-800 dark:text-gray-100">{setting.label}</span><span className="mt-1 block text-xs text-gray-500">{setting.description}</span></span><input type="checkbox" checked={Boolean(settings[setting.key])} disabled={saving || !can("settings:write")} onChange={(e) => void updateSetting(setting.key, e.target.checked)} className="size-5 accent-amber-500" /></label>)}
        </div><div className="mt-5 rounded-xl border border-amber-500/20 bg-amber-50/60 p-4 text-xs leading-5 text-amber-900 dark:bg-amber-400/5 dark:text-amber-200">No hay IA administradora ni decisiones automáticas de negocio. La configuración y las operaciones son responsabilidad del personal autorizado.</div></section>}
      </>}
    </div>
  );
}
