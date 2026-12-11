import { PageMeta } from "@/components/shared/page-meta";
import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router";

type UserStatus = "Activo" | "Revisión" | "Suspendido";
type DemoUser = { id: string; name: string; email: string; joined: string; credits: number; status: UserStatus };
type DemoGame = { id: string; name: string; category: string; rtp: string; status: "Disponible" | "Pausado" | "En pruebas"; players: number; note: string };

const initialUsers: DemoUser[] = [
  { id: "PN-10482", name: "Valentina Ríos", email: "valentina.demo@example.com", joined: "10 dic 2026", credits: 12500, status: "Activo" },
  { id: "PN-10481", name: "Mateo Torres", email: "mateo.demo@example.com", joined: "09 dic 2026", credits: 8400, status: "Activo" },
  { id: "PN-10480", name: "Sofía Méndez", email: "sofia.demo@example.com", joined: "08 dic 2026", credits: 22000, status: "Revisión" },
  { id: "PN-10479", name: "Daniel Castro", email: "daniel.demo@example.com", joined: "07 dic 2026", credits: 3100, status: "Suspendido" },
  { id: "PN-10478", name: "Camila Vega", email: "camila.demo@example.com", joined: "06 dic 2026", credits: 15750, status: "Activo" },
];

const initialGames: DemoGame[] = [
  { id: "G-001", name: "Ruleta europea", category: "Mesa", rtp: "97.30%", status: "Disponible", players: 124, note: "37 casillas · una sola ruleta cero" },
  { id: "G-002", name: "Blackjack clásico", category: "Cartas", rtp: "99.50%", status: "Disponible", players: 86, note: "Reglas y pagos publicados antes de jugar" },
  { id: "G-003", name: "Tragamonedas Panther", category: "Slots", rtp: "96.20%", status: "En pruebas", players: 0, note: "Simulación interna pendiente de validación" },
  { id: "G-004", name: "Baccarat", category: "Cartas", rtp: "98.94%", status: "Pausado", players: 0, note: "Configuración de demostración" },
];

const initialSessions = [
  { id: "S-88301", user: "Valentina Ríos", game: "Ruleta europea", started: "11 dic · 08:42", duration: "06:12", result: "Finalizada" },
  { id: "S-88300", user: "Mateo Torres", game: "Blackjack clásico", started: "11 dic · 08:39", duration: "04:51", result: "Finalizada" },
  { id: "S-88299", user: "Sofía Méndez", game: "Ruleta europea", started: "11 dic · 08:34", duration: "En curso", result: "Activa" },
  { id: "S-88298", user: "Camila Vega", game: "Tragamonedas Panther", started: "11 dic · 08:28", duration: "03:17", result: "Finalizada" },
];

const initialAudit = [
  { time: "11 dic 2026 · 08:48:12", actor: "Admin de demostración", action: "Inicio de sesión administrativo", area: "Acceso", level: "Informativo" },
  { time: "11 dic 2026 · 08:42:03", actor: "Sistema de demostración", action: "Sesión S-88301 finalizada", area: "Juegos", level: "Informativo" },
  { time: "11 dic 2026 · 08:31:45", actor: "Admin de demostración", action: "Consulta de usuarios", area: "Usuarios", level: "Informativo" },
  { time: "11 dic 2026 · 08:12:09", actor: "Sistema de demostración", action: "Comprobación de integridad ejecutada", area: "Seguridad", level: "Correcto" },
];

const money = (value: number) => new Intl.NumberFormat("es-CO").format(value);
const panel = "rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-gray-900";
const field = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10 dark:border-white/10 dark:bg-gray-950 dark:text-gray-100";
const goldButton = "inline-flex items-center justify-center rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-gray-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50";
const quietButton = "inline-flex items-center justify-center rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/5";

function Status({ children }: { children: string }) {
  const cls = children === "Activo" || children === "Disponible" || children === "Correcto" || children === "Finalizada"
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
    : children === "Revisión" || children === "En pruebas" || children === "Activa"
      ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
      : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>{children}</span>;
}

function ModuleHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="mb-6"><p className="text-[11px] font-bold uppercase tracking-[0.24em] text-amber-600 dark:text-amber-400">{eyebrow}</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-950 dark:text-white sm:text-3xl">{title}</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500 dark:text-gray-400">{description}</p></div>;
}

function DemoNotice() {
  return <div className="mb-5 flex flex-col gap-1 rounded-xl border border-amber-500/20 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-900 dark:bg-amber-400/5 dark:text-amber-200"><strong>ENTORNO DE DEMOSTRACIÓN</strong><span>Los perfiles, cifras, sesiones y registros de esta pantalla son datos ficticios para validar la interfaz. No representan clientes ni operaciones reales; los cambios locales no se guardan en un servidor.</span></div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="px-4 py-12 text-center text-sm text-gray-500 dark:text-gray-400">{text}</div>;
}

export default function PantherAdminPage() {
  const { pathname } = useLocation();
  const [users, setUsers] = useState(initialUsers);
  const [games, setGames] = useState(initialGames);
  const [userSearch, setUserSearch] = useState("");
  const [userStatus, setUserStatus] = useState("Todos");
  const [sessionFilter, setSessionFilter] = useState("Todas");
  const [auditSearch, setAuditSearch] = useState("");
  const [maintenance, setMaintenance] = useState(false);
  const [requireVerification, setRequireVerification] = useState(true);
  const [showDemoBanner, setShowDemoBanner] = useState(true);
  const [saveMessage, setSaveMessage] = useState("");

  const section = pathname.replace("/", "") || "dashboard";
  const sectionInfo: Record<string, { eyebrow: string; title: string; description: string }> = {
    users: { eyebrow: "Gestión de cuentas", title: "Usuarios", description: "Consulta y administra perfiles de demostración, estados de cuenta y saldos de créditos ficticios." },
    games: { eyebrow: "Catálogo y reglas", title: "Juegos", description: "Controla la disponibilidad del catálogo y consulta los parámetros informativos publicados para cada juego." },
    sessions: { eyebrow: "Actividad de plataforma", title: "Sesiones", description: "Revisa las sesiones de ejemplo y su estado. En producción, este módulo deberá alimentarse desde el backend." },
    audit: { eyebrow: "Trazabilidad", title: "Auditoría", description: "Registro demostrativo de eventos administrativos y del sistema para diseñar controles de supervisión." },
    settings: { eyebrow: "Control de plataforma", title: "Configuración", description: "Define opciones de seguridad y operación para esta demostración. Los cambios solo viven en la sesión actual." },
  };
  const info = sectionInfo[section] ?? sectionInfo.users;

  const filteredUsers = useMemo(() => users.filter((user) => {
    const term = userSearch.trim().toLowerCase();
    const matchesTerm = !term || [user.id, user.name, user.email].some((value) => value.toLowerCase().includes(term));
    return matchesTerm && (userStatus === "Todos" || user.status === userStatus);
  }), [users, userSearch, userStatus]);

  const filteredSessions = initialSessions.filter((session) => sessionFilter === "Todas" || session.result === sessionFilter);
  const filteredAudit = initialAudit.filter((entry) => [entry.actor, entry.action, entry.area].some((value) => value.toLowerCase().includes(auditSearch.toLowerCase())));

  const toggleUser = (id: string) => setUsers((current) => current.map((user) => user.id === id ? { ...user, status: user.status === "Suspendido" ? "Activo" : "Suspendido" } : user));
  const toggleGame = (id: string) => setGames((current) => current.map((game) => game.id === id ? { ...game, status: game.status === "Disponible" ? "Pausado" : "Disponible" } : game));

  const nav = [
    { to: "/", label: "Resumen", active: pathname === "/" },
    { to: "/users", label: "Usuarios", active: pathname === "/users" },
    { to: "/games", label: "Juegos", active: pathname === "/games" },
    { to: "/sessions", label: "Sesiones", active: pathname === "/sessions" },
    { to: "/audit", label: "Auditoría", active: pathname === "/audit" },
    { to: "/settings", label: "Configuración", active: pathname === "/settings" },
  ];

  return (
    <div className="min-h-full space-y-6">
      <PageMeta title={`PANTHER CASINO | ${info.title}`} description={info.description} />
      <header className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-[#101010] px-5 py-5 text-white shadow-lg sm:px-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-lg font-black text-amber-300">P</div>
            <div><p className="text-[10px] font-bold uppercase tracking-[0.28em] text-amber-400">Panther casino</p><p className="mt-0.5 text-sm font-semibold text-white">Centro de administración</p></div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-300"><span className="size-2 rounded-full bg-emerald-400" /> Demo local</div>
        </div>
      </header>

      <nav aria-label="Navegación administrativa" className="flex gap-1 overflow-x-auto rounded-2xl border border-gray-200 bg-white p-1.5 shadow-sm dark:border-white/10 dark:bg-gray-900">
        {nav.map((item) => <Link key={item.to} to={item.to} className={`whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${item.active ? "bg-gray-950 text-amber-300 dark:bg-amber-400 dark:text-gray-950" : "text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"}`}>{item.label}</Link>)}
      </nav>

      {section === "users" && <>
        <ModuleHeading {...info} />{showDemoBanner && <DemoNotice />}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className={`${panel} p-4`}><p className="text-xs text-gray-500">Cuentas de muestra</p><p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{users.length}</p></div>
          <div className={`${panel} p-4`}><p className="text-xs text-gray-500">Activas</p><p className="mt-2 text-2xl font-bold text-emerald-600">{users.filter((u) => u.status === "Activo").length}</p></div>
          <div className={`${panel} p-4`}><p className="text-xs text-gray-500">Créditos ficticios agregados</p><p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{money(users.reduce((sum, user) => sum + user.credits, 0))}</p></div>
        </div>
        <section className={`${panel} p-4 sm:p-5`}>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row"><input className={field} value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Buscar por nombre, correo o ID..." aria-label="Buscar usuarios" /><select className={`${field} sm:max-w-48`} value={userStatus} onChange={(e) => setUserStatus(e.target.value)} aria-label="Filtrar estado"><option>Todos</option><option>Activo</option><option>Revisión</option><option>Suspendido</option></select></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400 dark:border-white/10"><th className="pb-3 font-medium">Usuario</th><th className="pb-3 font-medium">ID / Alta</th><th className="pb-3 font-medium">Créditos demo</th><th className="pb-3 font-medium">Estado</th><th className="pb-3 text-right font-medium">Acción local</th></tr></thead><tbody>{filteredUsers.map((user) => <tr key={user.id} className="border-b border-gray-50 last:border-0 dark:border-white/5"><td className="py-4"><p className="font-semibold text-gray-800 dark:text-gray-100">{user.name}</p><p className="mt-1 text-xs text-gray-500">{user.email}</p></td><td className="py-4 text-gray-500"><p>{user.id}</p><p className="mt-1 text-xs">{user.joined}</p></td><td className="py-4 font-medium tabular-nums text-gray-800 dark:text-gray-200">{money(user.credits)}</td><td className="py-4"><Status>{user.status}</Status></td><td className="py-4 text-right"><button type="button" onClick={() => toggleUser(user.id)} className={quietButton}>{user.status === "Suspendido" ? "Reactivar demo" : "Suspender demo"}</button></td></tr>)}</tbody></table>{filteredUsers.length === 0 && <EmptyState text="No hay usuarios que coincidan con la búsqueda." />}</div>
        </section>
      </>}

      {section === "games" && <>
        <ModuleHeading {...info} />{showDemoBanner && <DemoNotice />}
        {maintenance && <div className="rounded-xl border border-amber-500/30 bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-400/5 dark:text-amber-200">Modo mantenimiento de demostración activo: el catálogo queda en modo de solo lectura.</div>}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">{games.map((game) => <article key={game.id} className={`${panel} p-5`}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">{game.category} · {game.id}</p><h2 className="mt-2 text-lg font-bold text-gray-900 dark:text-white">{game.name}</h2><p className="mt-1 text-xs text-gray-500">{game.note}</p></div><Status>{game.status}</Status></div><div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5"><p className="text-xs text-gray-500">RTP publicado (referencial)</p><p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{game.rtp}</p></div><div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5"><p className="text-xs text-gray-500">Sesiones de ejemplo</p><p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{game.players}</p></div></div><div className="mt-4 flex items-center justify-between gap-3"><p className="max-w-xs text-xs leading-5 text-gray-400">El RTP es información del diseño, no un control para alterar resultados.</p><button type="button" disabled={game.status === "En pruebas" || maintenance} onClick={() => toggleGame(game.id)} className={quietButton}>{game.status === "Disponible" ? "Pausar demo" : "Habilitar demo"}</button></div></article>)}</div>
        <div className={`${panel} p-5`}><h2 className="font-semibold text-gray-900 dark:text-white">Estándar de transparencia</h2><p className="mt-2 text-sm leading-6 text-gray-500 dark:text-gray-400">Cada juego debe mostrar sus reglas, tabla de pagos, probabilidades aplicables y RTP cuando corresponda. Los resultados deben generarse de forma independiente y verificable en un backend seguro; nunca deben ajustarse para perjudicar a una persona o sesión.</p></div>
      </>}

      {section === "sessions" && <>
        <ModuleHeading {...info} />{showDemoBanner && <DemoNotice />}
        <section className={`${panel} p-4 sm:p-5`}><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold text-gray-900 dark:text-white">Sesiones recientes</h2><select className={`${field} max-w-44`} value={sessionFilter} onChange={(e) => setSessionFilter(e.target.value)} aria-label="Filtrar sesiones"><option>Todas</option><option>Activa</option><option>Finalizada</option></select></div><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400 dark:border-white/10"><th className="pb-3 font-medium">Sesión</th><th className="pb-3 font-medium">Usuario</th><th className="pb-3 font-medium">Juego</th><th className="pb-3 font-medium">Inicio</th><th className="pb-3 font-medium">Duración</th><th className="pb-3 font-medium">Estado</th></tr></thead><tbody>{filteredSessions.map((s) => <tr key={s.id} className="border-b border-gray-50 last:border-0 dark:border-white/5"><td className="py-4 font-semibold text-gray-800 dark:text-gray-200">{s.id}</td><td className="py-4 text-gray-600 dark:text-gray-300">{s.user}</td><td className="py-4 text-gray-600 dark:text-gray-300">{s.game}</td><td className="py-4 text-gray-500">{s.started}</td><td className="py-4 text-gray-500">{s.duration}</td><td className="py-4"><Status>{s.result}</Status></td></tr>)}</tbody></table>{filteredSessions.length === 0 && <EmptyState text="No hay sesiones en este estado." />}</div></section>
      </>}

      {section === "audit" && <>
        <ModuleHeading {...info} />{showDemoBanner && <DemoNotice />}
        <section className={`${panel} p-4 sm:p-5`}><div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><h2 className="font-semibold text-gray-900 dark:text-white">Eventos de auditoría de muestra</h2><input className={`${field} sm:max-w-72`} value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} placeholder="Buscar eventos..." aria-label="Buscar auditoría" /></div><div className="space-y-3">{filteredAudit.map((entry, index) => <div key={entry.time} className="flex flex-col gap-2 rounded-xl border border-gray-100 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-3"><div className="mt-1 size-2 shrink-0 rounded-full bg-amber-400" /><div><p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{entry.action}</p><p className="mt-1 text-xs text-gray-500">{entry.actor} · {entry.area}</p><p className="mt-1 text-xs text-gray-400">{entry.time}</p></div></div><Status>{entry.level}</Status></div>)}</div>{filteredAudit.length === 0 && <EmptyState text="No se encontraron eventos." />}</section>
        <div className={`${panel} p-5`}><h2 className="font-semibold text-gray-900 dark:text-white">Requisitos para auditoría real</h2><p className="mt-2 text-sm leading-6 text-gray-500 dark:text-gray-400">En producción, los eventos deberán generarse desde el servidor, incluir identidad del actor, fecha UTC, dirección IP tratada conforme a la normativa, acción, recurso y resultado. Los registros deben ser append-only y contar con controles de acceso y retención.</p></div>
      </>}

      {section === "settings" && <>
        <ModuleHeading {...info} />{showDemoBanner && <DemoNotice />}
        <section className={`${panel} max-w-3xl p-5 sm:p-6`}>
          <div className="border-b border-gray-100 pb-5 dark:border-white/10"><h2 className="font-semibold text-gray-900 dark:text-white">Controles de operación</h2><p className="mt-1 text-xs text-gray-500">Preferencias interactivas de esta sesión, no persistentes.</p></div>
          <div className="divide-y divide-gray-100 dark:divide-white/10">
            <label className="flex cursor-pointer items-center justify-between gap-4 py-5"><span><span className="block text-sm font-medium text-gray-800 dark:text-gray-100">Modo mantenimiento</span><span className="mt-1 block text-xs text-gray-500">Muestra un aviso de mantenimiento en el catálogo de juegos.</span></span><input type="checkbox" checked={maintenance} onChange={(e) => { setMaintenance(e.target.checked); setSaveMessage(""); }} className="size-5 accent-amber-500" /></label>
            <label className="flex cursor-pointer items-center justify-between gap-4 py-5"><span><span className="block text-sm font-medium text-gray-800 dark:text-gray-100">Verificación adicional en acciones administrativas</span><span className="mt-1 block text-xs text-gray-500">Recomendado para cambios sensibles y accesos privilegiados.</span></span><input type="checkbox" checked={requireVerification} onChange={(e) => { setRequireVerification(e.target.checked); setSaveMessage(""); }} className="size-5 accent-amber-500" /></label>
            <label className="flex cursor-pointer items-center justify-between gap-4 py-5"><span><span className="block text-sm font-medium text-gray-800 dark:text-gray-100">Aviso visible de entorno de pruebas</span><span className="mt-1 block text-xs text-gray-500">Mantiene visible la advertencia de datos simulados.</span></span><input type="checkbox" checked={showDemoBanner} onChange={(e) => { setShowDemoBanner(e.target.checked); setSaveMessage(""); }} className="size-5 accent-amber-500" /></label>
          </div>
          {maintenance && <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-400/5 dark:text-amber-200">Modo mantenimiento activado en esta vista de demostración.</div>}
          {!showDemoBanner && <div className="mt-4 rounded-xl border border-red-500/20 bg-red-50 p-3 text-xs text-red-800 dark:bg-red-400/5 dark:text-red-200">El aviso de demostración está oculto para esta sesión. Los datos siguen siendo ficticios.</div>}
          <div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" className={goldButton} onClick={() => setSaveMessage("Preferencias aplicadas únicamente a esta sesión del navegador.")}>Aplicar preferencias</button><button type="button" className={quietButton} onClick={() => { setMaintenance(false); setRequireVerification(true); setShowDemoBanner(true); setSaveMessage("Valores de demostración restablecidos."); }}>Restablecer</button></div>
          {saveMessage && <p role="status" className="mt-3 text-xs text-emerald-600 dark:text-emerald-400">{saveMessage}</p>}
        </section>
        <section className={`${panel} max-w-3xl p-5 sm:p-6`}><h2 className="font-semibold text-gray-900 dark:text-white">Antes de habilitar dinero real</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-gray-500 dark:text-gray-400"><li>Validar la autorización y los requisitos regulatorios aplicables en cada jurisdicción.</li><li>Implementar KYC/edad, AML, privacidad, geolocalización y controles de juego responsable.</li><li>Auditar el generador de números aleatorios, las reglas y el cálculo del RTP con terceros competentes.</li><li>Separar los servicios de identidad, billetera, juegos, pagos y auditoría; no confiar en valores enviados por el navegador.</li></ul></section>
      </>}
    </div>
  );
}
