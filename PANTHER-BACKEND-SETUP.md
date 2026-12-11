# Configuración del backend de PANTHER CASINO

El backend no contiene IA ni toma decisiones operativas. Las acciones administrativas las realizan personas con cuentas y permisos explícitos.

## Arquitectura

- Node.js 22 para la API HTTP.
- Supabase Auth para autenticar cuentas administrativas.
- PostgreSQL/Supabase para usuarios de demostración, catálogo, sesiones, créditos virtuales y auditoría.
- El backend usa la clave de servicio para acceder a PostgREST. Esa clave se guarda únicamente en las variables de entorno del servidor.
- El navegador solo recibe cookies HttpOnly, Secure en producción y SameSite=Strict. No guarda tokens de administrador en localStorage.

## 1. Crear el proyecto de Supabase

Crea un proyecto en Supabase y conserva la URL del proyecto, la clave pública anon/publishable y la clave de servicio para el backend. No publiques la clave de servicio ni la incluyas en variables con prefijo `VITE_`.

En Authentication:
1. Habilita Email/Password.
2. Deshabilita el registro público de usuarios.
3. Crea manualmente una cuenta de administrador en Authentication → Users. Usa una contraseña fuerte y verifica el correo.
4. No habilites acceso administrativo mediante una cuenta compartida.

## 2. Crear las tablas y funciones

Abre SQL Editor en Supabase y ejecuta íntegramente:

`supabase/migrations/202612110001_initial_schema.sql`

Después ejecuta también la migración `supabase/migrations/202612110002_admin_staff_management.sql`, que añade invitaciones, roles de personal y protección contra desactivar al último propietario activo.

La migración crea las tablas de administradores, usuarios demo, cuentas de créditos, libro mayor, juegos, sesiones, ajustes y auditoría. Activa RLS sin políticas para el navegador, de modo que el acceso a los datos pase exclusivamente por la API con la clave de servicio.

Las funciones SQL de ajustes de créditos, cambios de estado, creación de usuarios y juegos verifican el rol activo y escriben el evento de auditoría dentro de la misma transacción. El libro mayor y la auditoría son append-only: no se editan ni eliminan registros; las correcciones se hacen con nuevas entradas compensatorias.

## 3. Dar de alta al primer administrador

Después de crear la cuenta en Authentication → Users, copia su UUID. Ejecuta esta consulta sustituyendo los tres valores:

```sql
insert into public.admin_users (auth_user_id, email, display_name, role)
values (
  'UUID_DE_AUTH_USERS',
  'tu-correo-administrador@example.com',
  'Administrador principal',
  'owner'
);
```

Roles incluidos:
- `owner`: control completo.
- `admin`: gestión de usuarios, juegos, configuración y revisión.
- `operator`: usuarios demo y créditos demo; sin cambios de catálogo o configuración.
- `auditor`: solo lectura.

No existe registro público ni autoelevación. El primer propietario se aprovisiona manualmente desde Supabase. Después, el propietario puede enviar invitaciones desde el módulo **Administradores** del panel y asignar roles de administrador, operador o auditor. Solo el propietario puede cambiar roles o desactivar cuentas; la base de datos impide editar la propia cuenta y desactivar al último propietario activo. Cada cambio queda en auditoría.

## 4. Configurar entorno local

Copia `.env.example` a `.env` y completa:

- `SUPABASE_URL`: URL del proyecto.
- `SUPABASE_ANON_KEY`: clave pública anon/publishable usada por Supabase Auth.
- `SUPABASE_SERVICE_ROLE_KEY`: clave de servicio exclusivamente en el servidor.
- `WEB_ORIGIN`: origen exacto de Vite en desarrollo: `http://localhost:5173`.

No guardes secretos reales en Git. El archivo `.env` está ignorado por Git.

En dos terminales:

```bash
npm ci
npm run api
```

```bash
npm run dev
```

La API escucha en el puerto 3001 y Vite reenvía `/api` a ese servicio. Comprueba `http://localhost:3001/api/health`.

## 5. Despliegue

Despliega `server/index.mjs` en un servicio Node.js 22 con variables de entorno configuradas en el panel del proveedor. Configura un proxy inverso para que la web y `/api` usen el mismo origen o subdominios del mismo sitio. Define `NODE_ENV=production`, `WEB_ORIGIN` con el origen público exacto y habilita HTTPS. No uses un dominio de API de otro sitio con cookies SameSite=Strict sin diseñar y validar esa topología.

Activa además MFA desde el proveedor de identidad para todas las cuentas de administración antes de usar el entorno con datos reales. La política de MFA forzada desde esta aplicación todavía no está implementada.

## API implementada

- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- `GET /api/dashboard`.
- `GET/POST /api/users`, `PATCH /api/users/:id/status`, `POST /api/users/:id/credits`, `GET /api/users/:id/ledger`.
- `GET/POST /api/games`, `PATCH /api/games/:id/status`.
- `GET/POST /api/admins`, `PATCH /api/admins/:id` (invitaciones y gestión de roles, solo propietario).
- `GET /api/sessions`, `GET /api/audit`.
- `GET /api/settings`, `PATCH /api/settings/:key`.

La API limita la edición de créditos a créditos de demostración, exige una razón y un monto entero acotado, y requiere una cabecera `Idempotency-Key` UUID. La base de datos garantiza que un reintento de la misma operación no vuelva a aplicar el ajuste. El panel consulta los datos en el servidor; la lista de usuarios usa búsqueda, filtros y páginas de 50 registros. No existen rutas de depósito, retiro, métodos de pago ni apuestas con dinero real.

## Estado actual y tareas manuales pendientes

El panel ya consulta la API para usuarios, administradores, juegos, sesiones, auditoría, configuración y resumen. El módulo Administradores envía invitaciones con Supabase Auth; debes configurar SMTP y URLs de redirección en Supabase para que los correos de invitación lleguen correctamente. Los cambios administrativos pasan por el backend y las funciones transaccionales de PostgreSQL. GitHub Actions comprueba sintaxis del servidor, aplica la migración en PostgreSQL de prueba, prueba las funciones de administración y compila el frontend.

La conexión con un proyecto Supabase real todavía debe configurarse manualmente:

1. Crear el proyecto y ejecutar la migración SQL.
2. Crear tu usuario desde Authentication → Users y asignarle el rol `owner` con la sentencia SQL anterior.
3. Colocar las claves en el gestor de secretos del servidor (o en `.env` local), nunca en el repositorio ni en React.
4. Iniciar `npm run api` y `npm run dev` localmente, o desplegar el backend y la web en una topología HTTPS del mismo sitio.

Antes de producción todavía se requiere MFA obligatorio, revisión externa de seguridad, pruebas end-to-end y de concurrencia, límites y alertas en la infraestructura, copias de seguridad, recuperación ante incidentes y revisión legal/regulatoria. La clave service-role no debe compartirse ni copiarse en mensajes.

No hay IA administradora. La creación, suspensión, ajustes de créditos, publicación de juegos y configuración son acciones humanas con permisos. Los créditos siguen siendo ficticios y sin valor monetario.
