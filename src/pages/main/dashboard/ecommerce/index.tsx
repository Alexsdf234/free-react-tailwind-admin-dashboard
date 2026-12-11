import { PageMeta } from "@/components/shared/page-meta";

const metrics = [
  { label: "Usuarios registrados", value: "12,840", change: "+8.2%", detail: "vs. periodo anterior" },
  { label: "Créditos virtuales en circulación", value: "8.42M", change: "+3.1%", detail: "saldo ficticio agregado" },
  { label: "Partidas jugadas", value: "24,691", change: "+12.4%", detail: "últimos 30 días" },
  { label: "Sesiones activas", value: "386", change: "En vivo", detail: "usuarios conectados ahora" },
];

const games = [
  { name: "Ruleta", status: "Disponible", players: "124", tone: "emerald" },
  { name: "Blackjack", status: "Disponible", players: "86", tone: "emerald" },
  { name: "Tragamonedas", status: "En pruebas", players: "—", tone: "amber" },
  { name: "Baccarat", status: "Próximamente", players: "—", tone: "slate" },
];

const activity = [
  { event: "Nuevo usuario registrado", detail: "Cuenta de demostración · hace 2 min", type: "Usuario" },
  { event: "Sesión de ruleta finalizada", detail: "Mesa ROU-04 · hace 7 min", type: "Juego" },
  { event: "Alerta de revisión de actividad", detail: "Regla de seguridad · hace 13 min", type: "Seguridad" },
  { event: "Configuración de juego actualizada", detail: "Blackjack · hace 28 min", type: "Sistema" },
];

function MetricCard({ label, value, change, detail }: (typeof metrics)[number]) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
        <p className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-white">{value}</p>
        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">{change}</span>
      </div>
      <p className="mt-2 text-xs text-gray-400">{detail}</p>
    </div>
  );
}

export default function EcommercePage() {
  return (
    <>
      <PageMeta title="PANTHER CASINO | Panel de administración" description="Panel administrativo de PANTHER CASINO" />
      <div className="space-y-6">
        <section className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-gray-950 p-6 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-400">Centro de operaciones</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">PANTHER <span className="text-amber-400">CASINO</span></h1>
              <p className="mt-2 max-w-xl text-sm text-gray-300">Panel de control de la plataforma. Entorno de demostración con créditos virtuales sin valor monetario.</p>
            </div>
            <div className="flex items-center gap-2 self-start rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-300 sm:self-center">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> Sistema de demostración
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900 xl:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-gray-900 dark:text-white">Estado de los juegos</h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Disponibilidad del catálogo</p>
              </div>
              <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs text-gray-600 dark:bg-white/5 dark:text-gray-300">4 juegos configurados</span>
            </div>
            <div className="mt-5 divide-y divide-gray-100 dark:divide-white/10">
              {games.map((game) => (
                <div key={game.name} className="flex items-center justify-between gap-4 py-4">
                  <div><p className="font-medium text-gray-800 dark:text-gray-100">{game.name}</p><p className="mt-1 text-xs text-gray-500">Jugadores activos: {game.players}</p></div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${game.tone === "emerald" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" : game.tone === "amber" ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300"}`}>{game.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-gray-950 to-gray-900 p-5 text-white shadow-sm xl:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">Integridad y transparencia</p>
            <h2 className="mt-3 text-xl font-semibold">Controles de juego responsable</h2>
            <ul className="mt-5 space-y-4 text-sm text-gray-300">
              <li className="flex gap-3"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400" /><span>Créditos ficticios: sin depósitos ni retiros reales.</span></li>
              <li className="flex gap-3"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400" /><span>Probabilidades y reglas visibles para cada juego.</span></li>
              <li className="flex gap-3"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400" /><span>Registro de cambios administrativos y eventos.</span></li>
              <li className="flex gap-3"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-400" /><span>Sin habilitar apuestas con dinero real.</span></li>
            </ul>
            <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-5 text-gray-400">Los indicadores mostrados son datos de interfaz de ejemplo. No representan usuarios, partidas ni transacciones reales.</div>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold text-gray-900 dark:text-white">Actividad reciente</h2><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Eventos de muestra del panel</p></div>
            <span className="text-xs text-gray-400">Últimos eventos</span>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead><tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400 dark:border-white/10"><th className="pb-3 font-medium">Evento</th><th className="pb-3 font-medium">Detalle</th><th className="pb-3 text-right font-medium">Categoría</th></tr></thead>
              <tbody>{activity.map((item) => <tr key={item.event} className="border-b border-gray-50 last:border-0 dark:border-white/5"><td className="py-4 font-medium text-gray-800 dark:text-gray-200">{item.event}</td><td className="py-4 text-gray-500 dark:text-gray-400">{item.detail}</td><td className="py-4 text-right"><span className="rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600 dark:bg-white/5 dark:text-gray-300">{item.type}</span></td></tr>)}</tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
