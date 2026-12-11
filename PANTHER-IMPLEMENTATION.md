# PANTHER CASINO — estado de implementación

## Decisión de producto

PANTHER es administrado exclusivamente por personas. No se utilizará IA para gestionar cuentas, conceder créditos, cambiar juegos, establecer reglas, modificar configuraciones ni tomar decisiones operativas. El propietario controla manualmente al equipo administrativo y sus permisos.

## Implementado en esta rama

- Panel React/TypeScript con marca PANTHER y navegación de administración.
- API Node.js con login Supabase Auth, cookies HttpOnly, renovación de sesión, logout, validación de origen y permisos por rol.
- Roles humanos: owner, admin, operator y auditor.
- PostgreSQL/Supabase con migraciones para administradores, usuarios de demostración, cuentas de créditos, libro mayor, catálogo, sesiones, auditoría y configuración.
- Alta y suspensión/reactivación manual de usuarios demo.
- Ajustes de créditos ficticios con motivo, confirmación, transacciones e idempotencia.
- Gestión manual del catálogo y estado de juegos.
- Consulta de sesiones, auditoría y ajustes de mantenimiento.
- Invitaciones y control de acceso administrativo por el propietario.
- CI que valida sintaxis de API, migraciones y funciones de base de datos y compila el frontend.

## No implementado

- Despliegue de Supabase, frontend o API.
- Aprovisionamiento real del primer propietario.
- Configuración de secretos en hosting.
- Juego funcional, motor RNG, matchmaking o cliente de juego.
- Pagos, depósitos, retiros, monedero monetario o apuestas con dinero real.
- App móvil nativa/Capacitor (pendiente de empaquetado).
- Certificación de seguridad independiente o auditoría legal.

## Próximas fases

1. Configurar el proyecto Supabase y aplicar migraciones siguiendo [la guía de instalación](./docs/PANTHER-SETUP.md).
2. Crear manualmente el propietario inicial en Supabase Auth y asignar el rol owner mediante SQL.
3. Ejecutar API y frontend en local; probar login, roles, créditos demo, catálogo y auditoría.
4. Desplegar API y frontend con HTTPS, reverse proxy, secretos del servidor, límites de red, copias de seguridad y monitorización; validar la instalación PWA en Android.
5. Empaquetar la PWA con Capacitor para Android/iOS, configurar identificadores de app, permisos mínimos y firmas de distribución.
5. Completar pruebas de seguridad, accesibilidad y operación antes de abrir la demo a usuarios externos.
6. Mantener el proyecto sin dinero real. Cualquier cambio de alcance requiere autorización jurídica y regulatoria previa.

## Rama

Todo el trabajo se mantiene en `panther-casino-admin`. La rama `main` no se modifica.
