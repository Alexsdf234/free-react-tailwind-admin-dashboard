# PANTHER CASINO — instalación del backend y panel

## Arquitectura

- Panel: React + TypeScript + Vite.
- API: Node.js 22 con servidor HTTP nativo.
- Persistencia: PostgreSQL administrado por Supabase.
- Identidad: Supabase Auth y cookies HttpOnly.
- Acceso: roles humanos `owner`, `admin`, `operator` y `auditor`.
- Créditos: exclusivamente ficticios, en un libro mayor transaccional append-only.

No existe IA con acceso al panel, API, base de datos, cuentas o configuración. Las decisiones operativas las toman personas autorizadas. CI automatiza únicamente comprobaciones técnicas.

## 1. Crear el proyecto Supabase

1. Crea un proyecto en Supabase.
2. En Authentication, configura el proveedor Email.
3. Desactiva el registro público. Las cuentas administrativas se aprovisionan manualmente; las invitaciones posteriores solo las puede enviar el propietario desde el panel.
4. Configura correo transaccional y confirmación de correo para invitaciones.
5. En SQL Editor, ejecuta en este orden:
   - `supabase/migrations/202612110001_initial_schema.sql`
   - `supabase/migrations/202612110002_admin_staff_management.sql`

No ejecutes la segunda migración antes de la primera.

## 2. Crear manualmente la cuenta propietaria

1. En Supabase Authentication → Users, crea el usuario propietario con su correo, establece una contraseña fuerte y confirma el correo.
2. Sustituye los dos valores indicados y ejecuta este SQL en Supabase SQL Editor. Este paso inicial se hace manualmente; no existe un endpoint público para crear propietarios.

```sql
do $$
declare
  v_auth_user_id uuid;
begin
  select id into v_auth_user_id
  from auth.users
  where lower(email) = lower('REEMPLAZAR_POR_CORREO_DEL_PROPIETARIO');

  if v_auth_user_id is null then
    raise exception 'No existe ese usuario en Supabase Auth';
  end if;

  if exists (
    select 1 from public.admin_users
    where role = 'owner' and is_active = true
  ) then
    raise exception 'Ya existe un propietario activo; no se ejecutará otro bootstrap';
  end if;

  insert into public.admin_users(auth_user_id, email, display_name, role, is_active)
  select id, lower(email), 'REEMPLAZAR_POR_NOMBRE_DEL_PROPIETARIO', 'owner', true
  from auth.users
  where id = v_auth_user_id;
end
$$;
```

Después inicia sesión en `/admin-login`. El propietario puede invitar a otros administradores desde el módulo Administradores. No compartas contraseñas por correo o chat.

## 3. Variables del backend

Copia `.env.example` a `.env` y completa los valores de Project Settings → API de Supabase:

- `SUPABASE_URL`: URL del proyecto.
- `SUPABASE_ANON_KEY`: clave pública anon.
- `SUPABASE_SERVICE_ROLE_KEY`: clave privilegiada, solo en el servidor.
- `WEB_ORIGIN`: origen exacto del frontend.
- `NODE_ENV`: `production` al desplegar.
- `PORT`: puerto asignado por el hosting.

**Nunca** guardes la clave service role en React, en variables `VITE_*`, en GitHub ni en el navegador. No la compartas conmigo ni la pegues en un chat.

## 4. Ejecución local

Requisitos: Node.js 22 y npm.

```bash
cp .env.example .env
# Edita .env con tus credenciales locales.
npm ci
npm run dev:api
```

En otra terminal:

```bash
npm run dev
```

Vite reenvía `/api` al backend local en el puerto 3001. Comprueba `http://localhost:3001/api/health` y abre la URL local de Vite.

## 5. Despliegue

Despliega el frontend como sitio estático y la API como servicio Node.js 22. Configura un reverse proxy o rewrite para que las llamadas `/api/*` del frontend lleguen al servicio API bajo el mismo origen. Configura `WEB_ORIGIN` con el origen HTTPS exacto. En producción, `NODE_ENV=production` activa la marca Secure en las cookies.

Guarda secretos únicamente en el gestor de secretos del proveedor de hosting. Usa HTTPS, dominio propio, copias de seguridad, monitorización y pruebas de restauración. No despliegues antes de completar una revisión de seguridad.

## 6. Verificación

```bash
node --check server/index.mjs
npm run build
npm run lint
```

GitHub Actions valida sintaxis de API, aplica las migraciones en una instancia PostgreSQL efímera, prueba funciones transaccionales y compila el frontend.

## Límites de esta versión

Esta entrega es una plataforma administrativa para una demostración con créditos sin valor monetario. No implementa pagos, depósitos, retiros, apuestas con dinero real ni un motor de juego. No uses datos personales reales en el entorno demo.

Antes de cualquier operación de juego con valor económico, se requiere revisión jurídica y autorización aplicable en cada jurisdicción, controles de edad e identidad, prevención de lavado, protección de datos, juego responsable y certificación independiente del motor y sus probabilidades. No basta con activar una opción técnica.
