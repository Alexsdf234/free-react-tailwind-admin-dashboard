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

No existe endpoint de registro, de asignación de roles ni de autoelevación. Las cuentas administrativas se aprovisionan manualmente desde Supabase y mediante SQL controlado.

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
- `GET /api/sessions`, `GET /api/audit`.
- `GET /api/settings`, `PATCH /api/settings/:key`.

La API limita la edición de créditos a créditos de demostración, exige una razón y un monto entero acotado. No existen rutas de depósito, retiro, métodos de pago ni apuestas con dinero real.

## Límites pendientes antes de producción

- Conectar las pantallas React a estos endpoints y eliminar los datos locales de ejemplo.
- Completar revisión de seguridad, MFA obligatorio, alertas, copias de seguridad y pruebas end-to-end.
- Configurar limitación de acceso y protección contra abuso en la infraestructura.
- Ejecutar pruebas de concurrencia del libro mayor y revisar la migración en un proyecto Supabase de staging.
- Revisar la normativa y obtener las autorizaciones correspondientes antes de cualquier operación de juego con dinero real.
