import { PageMeta } from "@/components/shared/page-meta";
import { apiRequest } from "@/lib/panther-api";
import { useEffect, useState } from "react";
import { Link } from "react-router";

type DashboardData = { users: number; active_sessions: number; games: number; audit_events: number; demo_only: boolean };
const card = "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-900";

export default function EcommercePage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<DashboardData>("/api/dashboard")
      .then((result) => { if (active) setData(result); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "No se pudo cargar el resumen."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const metrics = [
    { label: "Usuarios de demostración", value: data?.users },
    { label: "Sesiones activas", value: data?.active_sessions },
    { label: "Juegos configurados", value: data?.games },
    { label: "Eventos de auditoría", value: data?.audit_events },
  ];

  return (
    <>
      <PageMeta title="PANTHER CASINO | Resumen" description="Resumen operativo del panel administrativo de PANTHER CASINO" />
      <div className="space-y-6">
        <section className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-gray-950 p-6 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div><p className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-400">Centro de operaciones</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">PANTHER <span className="text-amber-400">CASINO</span></h1><p className="mt-2 max-w-xl text-sm text-gray-300">Panel de administración operado por personas autorizadas. Sin IA administradora ni decisiones comerciales automáticas.</p></div>
            <div className="flex items-center gap-2 self-start rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-300 sm:self-center"><span className="size-2 rounded-full bg-emerald-400" /> Backend protegido</div>
          </div>
        </section>

        <div className="rounded-xl border border-amber-500/20 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-900 dark:bg-amber-400/5 dark:text-amber-200"><strong>ENTORNO DE DEMOSTRACIÓN.</strong> Solo se gestionan perfiles y créditos virtuales sin valor monetario. No hay depósitos, retiros ni apuestas con dinero real.</div>

        {error && <div role="alert" className="rounded-xl border border-red-500/20 bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-400/5 dark:text-red-200">{error}</div>}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => <div key={metric.label} className={card}><p className="text-sm text-gray-500 dark:text-gray-400">{metric.label}</p><p className="mt-3 text-3xl font-bold tracking-tight text-gray-900 dark:text-white">{loading ? "—" : (metric.value ?? 0).toLocaleString("es-CO")}</p><p className="mt-2 text-xs text-gray-400">Dato consultado desde PostgreSQL</p></div>)}
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className={`${card} xl:col-span-2`}><h2 className="font-semibold text-gray-900 dark:text-white">Operaciones administrativas</h2><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Accesos directos a los módulos de gestión manual.</p><div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">{[{to:"/users",title:"Gestionar usuarios",description:"Cuentas demo, estados y créditos virtuales."},{to:"/games",title:"Administrar juegos",description:"Catálogo y disponibilidad del entorno demo."},{to:"/sessions",title:"Consultar sesiones",description:"Actividad registrada en la base de datos."},{to:"/audit",title:"Revisar auditoría",description:"Trazabilidad de cambios administrativos."}].map((item) => <Link key={item.to} to={item.to} className="rounded-xl border border-gray-100 p-4 transition hover:border-amber-400/50 hover:bg-amber-50/40 dark:border-white/10 dark:hover:bg-amber-400/5"><p className="font-semibold text-gray-800 dark:text-gray-100">{item.title}</p><p className="mt-1 text-xs leading-5 text-gray-500">{item.description}</p><span className="mt-3 inline-block text-xs font-semibold text-amber-600 dark:text-amber-400">Abrir módulo →</span></Link>)}</div></div>
          <div className={`${card} flex flex-col justify-between bg-gray-950 text-white dark:border-amber-500/20`}><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">Control humano</p><h2 className="mt-3 text-xl font-semibold">Tú tienes el control</h2><p className="mt-2 text-sm leading-6 text-gray-300">Las acciones se realizan desde tu cuenta administrativa. No hay agente de IA ni automatismos que gestionen clientes, dinero o configuración.</p></div><Link to="/settings" className="mt-6 inline-flex w-fit rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-gray-950 hover:bg-amber-300">Configuración</Link></div>
        </section>
      </div>
    </>
  );
}
