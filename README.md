# PANTHER CASINO

Panel administrativo frontend para el proyecto PANTHER CASINO. Esta rama contiene un MVP de interfaz, navegación y módulos de demostración; todavía no es una plataforma de juego operativa.

## Iniciar el proyecto

Requisitos: Node.js 22 y npm.

```bash
npm ci
npm run dev
```

Compilar para producción:

```bash
npm run build
```

Comprobaciones:

```bash
npm run lint
npm run build
```

## Módulos

| Módulo | Alcance actual |
|---|---|
| Resumen | Indicadores y actividad de ejemplo |
| Usuarios | Búsqueda, filtro y cambios de estado locales |
| Juegos | Catálogo, disponibilidad y RTP informativo de muestra |
| Sesiones | Listado y filtros sobre sesiones simuladas |
| Auditoría | Eventos ficticios para diseñar trazabilidad |
| Configuración | Controles de interfaz locales |

La interfaz es adaptable a escritorio y móvil. La navegación está disponible en español, inglés, alemán y árabe.

## Estado técnico y límites

**Frontend únicamente.** Los perfiles, saldos de créditos, sesiones, métricas y eventos son datos ficticios del cliente. Las acciones modifican la interfaz; no hay persistencia en servidor.

Aún no están implementados el backend, la base de datos, la autenticación real, los roles y permisos, el libro mayor de créditos, el motor de juego, el RNG verificable, los pagos ni la auditoría inviolable. No hay depósitos, retiros ni apuestas con dinero real. No usar datos personales reales en este entorno de demostración.

Consulta [PANTHER-IMPLEMENTATION.md](./PANTHER-IMPLEMENTATION.md) para el alcance y la secuencia técnica siguiente.

## CI

GitHub Actions ejecuta `npm ci` y `npm run build` en la rama `panther-casino-admin` y en pull requests dirigidos a `main`.

## Licencia y atribución

La base de interfaz procede de TailAdmin React Admin Dashboard y conserva su licencia MIT y avisos de copyright en [LICENSE.md](./LICENSE.md). Las modificaciones propias de PANTHER CASINO están contenidas en esta rama.
