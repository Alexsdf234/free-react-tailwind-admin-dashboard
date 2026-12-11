# PANTHER CASINO

Panel administrativo de PANTHER CASINO. La rama `panther-casino-admin` contiene una primera versión integrada con API y PostgreSQL de Supabase para operar una demostración con créditos ficticios.

## Stack

- Frontend: React 19, TypeScript, Vite y Tailwind CSS.
- API: Node.js 22, servidor HTTP nativo.
- Base de datos: PostgreSQL en Supabase.
- Identidad: Supabase Auth; cookies HttpOnly para sesiones administrativas.
- Permisos: roles humanos `owner`, `admin`, `operator`, `auditor`.
- Operación: decisiones manuales por personal autorizado. No hay IA administradora.

## Módulos

- Resumen operativo conectado a métricas del backend.
- Usuarios demo: alta, búsqueda, filtros, suspensión/reactivación y consulta de saldo.
- Créditos virtuales: asignación/retiro manual con motivo, confirmación, idempotencia y libro mayor append-only.
- Juegos: catálogo de demostración, RTP informativo y disponibilidad manual.
- Sesiones y auditoría del servidor.
- Configuración de mantenimiento y confirmación de acciones sensibles.
- Equipo administrativo: invitaciones, roles y activación/desactivación, solo por el propietario.
- PWA instalable en Android/escritorio; el service worker almacena solo recursos estáticos y nunca cachea API ni páginas autenticadas.

## Instalación

Consulta [docs/PANTHER-SETUP.md](./docs/PANTHER-SETUP.md) para crear Supabase, aplicar migraciones, crear manualmente el primer propietario, configurar secretos y ejecutar el panel/API.

## Desarrollo local

Requisitos: Node.js 22 y npm.

```bash
cp .env.example .env
# Completa las variables Supabase en .env.
npm ci
npm run dev:api
```

En otra terminal:

```bash
npm run dev
```

## Verificación

```bash
node --check server/index.mjs
npm run build
npm run lint
```

GitHub Actions valida sintaxis, migraciones y funciones transaccionales en PostgreSQL efímero, además de la compilación de frontend.

La PWA requiere HTTPS (o localhost) para instalarse. La aplicación nativa iOS/Android con Capacitor todavía no está empaquetada.

## Seguridad y alcance

- La clave Supabase service role solo se utiliza en el servidor; nunca en el frontend.
- Las tablas no son accesibles directamente desde roles de navegador.
- La API valida sesión, origen, permisos y datos.
- Las operaciones de crédito se procesan en funciones transaccionales con clave de idempotencia.
- Los libros mayores de créditos y auditoría son append-only.
- Los créditos no tienen valor monetario. No existen depósitos, retiros, pagos ni apuestas con dinero real.
- No existe un motor de juego en producción. El RTP mostrado es informativo y no controla resultados.

No usar datos personales reales en el entorno demo. Cualquier producto de juego con valor económico exige revisión jurídica, autorización aplicable y certificación independiente antes de desarrollarse o activarse.

## Licencia y atribución

La base de interfaz procede de TailAdmin React Admin Dashboard y conserva sus avisos de licencia MIT en [LICENSE.md](./LICENSE.md).
