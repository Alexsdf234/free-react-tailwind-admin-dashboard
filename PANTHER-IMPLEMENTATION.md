# PANTHER CASINO — estado del proyecto

Este branch contiene el primer MVP visual del panel administrativo de PANTHER CASINO.

## Ejecutar en desarrollo

Requisitos: Node.js 22 y npm.

```bash
npm ci
npm run dev
```

Verificación de producción:

```bash
npm run build
```

## Módulos incluidos

- Resumen operativo con indicadores de ejemplo.
- Usuarios: búsqueda, filtro de estado y acciones locales de suspensión/reactivación.
- Juegos: catálogo, estado de disponibilidad y RTP informativo de muestra.
- Sesiones: listado y filtro de actividad simulada.
- Auditoría: eventos ficticios para definir la futura trazabilidad.
- Configuración: controles locales de demostración.
- Navegación y marca PANTHER en español, inglés, alemán y árabe.
- Workflow de GitHub Actions para comprobar typecheck y build.

## Límite importante del MVP

El proyecto es todavía una interfaz frontend. Los usuarios, los créditos, las sesiones, los eventos y los parámetros mostrados son datos de ejemplo definidos en el cliente. Las acciones de esta versión solo modifican el estado de la pantalla y no se guardan en un servidor.

No hay aún backend, base de datos, autenticación real, roles/permisos, monedero, pagos, motor de juego, generador aleatorio, ni registro de auditoría inviolable. No se aceptan depósitos, retiros ni apuestas con dinero real. No usar datos personales reales en esta demo.

## Siguiente secuencia técnica

1. Backend API con autenticación robusta, sesiones seguras, roles y permisos por acción.
2. PostgreSQL con migraciones, constraints, auditoría append-only y datos de prueba.
3. Servicio de créditos virtuales con libro mayor transaccional; nunca confiar en saldos enviados por el navegador.
4. Motor de juegos independiente con reglas publicadas, RNG verificable y pruebas estadísticas.
5. API de administración, límites operativos, monitoreo, copias de seguridad y pruebas automatizadas.
6. Evaluación legal y de cumplimiento antes de activar cualquier producto con dinero real en cualquier jurisdicción.

## Rama de trabajo

Desarrollo aislado en `panther-casino-admin`. La rama `main` no se utiliza para estos cambios.
