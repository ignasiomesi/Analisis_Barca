# Análisis Barça (`estadisticas-barca`)

Aplicación web y motor analítico para el seguimiento estadístico, simulación prepartido y preparación táctica del **FC Barcelona** frente a su **próximo rival oficial detectado dinámicamente**.

Mantiene una ventana activa en base de datos compuesta por:
- Los últimos **20 partidos oficiales completados** del FC Barcelona.
- Los últimos **20 partidos oficiales completados** del próximo rival oficial.
- El **próximo partido oficial programado** del Barcelona (conservando siempre todos los partidos históricos).

---

## Arquitectura y Stack

- **Framework / UI:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4, Recharts 3.
- **Base de datos:** Supabase PostgreSQL (`@supabase/supabase-js`), accedida exclusivamente del lado del servidor (`server-only`) mediante el cliente centralizado en `src/lib/supabase.ts` y tablas protegidas con RLS restringido a `service_role`.
- **Proveedores de datos:**
  - **GOAL API:** descubrimiento de ventanas, resultados, estadísticas de partido y eventos.
  - **API-Football:** estadísticas individuales de jugadores y alineaciones / grid táctico.

### Estructura principal

- `src/app/` — Rutas de Next.js App Router.
- `src/components/` — Componentes de UI (dashboard, simuladores, gráficos, validación postpartido y panel táctico).
- `src/lib/` — Motores server-side (estadístico, simulación, jugadores, táctica, validación postpartido y cliente Supabase).
- `src/types/` — Tipos de dominio TypeScript.
- `scripts/` — Pipeline de sincronización, snapshots, validación postpartido, tests (`scripts/tests/`) y scripts exploratorios (`scripts/probes/`).
- `supabase/migrations/` — Migraciones SQL transaccionales y funciones RPC.
- `.github/workflows/` — Automatización del pipeline en GitHub Actions.

---

## Rutas principales

- `/` — **Dashboard principal:** resumen de ventanas 5/10/20 partidos, comparativa Barcelona vs rival actual, tendencias gráficas, protagonistas del último partido, selector interactivo de modelos de simulación y acceso a la validación postpartido del último encuentro finalizado.
- `/tactica` — **Análisis táctico:** cobertura de alineaciones y grid táctico por equipo, paneles de jugadores relevantes y emparejamientos posicionales ordenados por calidad de evidencia (`sufficient`, `limited`, insuficiente).
- `/partidos/[id]` — **Detalle de partido y validación postpartido:** marcador, goles, tarjetas, córners, posesión, tiros, faltas, fueras de juego y tabla comparativa (`#postmatch-validation`) entre las predicciones congeladas antes del kickoff y los valores observados.

---

## Motores analíticos

1. **Motor estadístico (`src/lib/statistical-engine.ts`, `src/lib/statistics/`):**
   - Evalúa ventanas de **5, 10 y 20 partidos** (generales y por contexto local/visitante).
   - **Manejo estricto de `null`:** los datos ausentes permanecen como `null` y nunca se convierten en `0`; cada métrica calcula su propio denominador, calidad de muestra y cobertura.
2. **Cuatro modelos de simulación activos (`src/lib/simulation/`):**
   - `simulation-v1.2` (`match-simulator-v1-2.ts`)
   - `dixon-coles-v1` (`dixon-coles-simulator.ts`)
   - `recency-poisson-v1` (`recency-poisson-simulator.ts`)
   - `historical-bootstrap-v1` (`bootstrap-simulator.ts`)
   - *(Las versiones `simulation-v1` y `simulation-v1.1` se conservan únicamente por compatibilidad con tests y snapshots históricos).*
3. **Validación postpartido (`src/lib/postmatch-validation.ts`, `scripts/lib/postmatch-*.mjs`):**
   - Verifica que los snapshots de los 4 modelos hayan sido capturados estrictamente **antes del kickoff**.
   - Contrasta resultado 1X2, marcador exacto, goles esperados, córners y tarjetas amarillas contra los datos reales del encuentro, manteniendo `null` / `N/D` cuando falta algún campo.

---

## Variables de entorno

Configurar en `.env.local` (en local) o en **GitHub Secrets** (en CI/Actions). Nunca exponer claves privadas con prefijo `NEXT_PUBLIC_`.

| Variable | Uso |
|---|---|
| `SUPABASE_URL` | URL del proyecto Supabase *(fallback aceptado en runtime: `NEXT_PUBLIC_SUPABASE_URL`)* |
| `SUPABASE_SECRET_KEY` | Clave de servicio server-side de Supabase *(fallback aceptado en runtime: `SUPABASE_SERVICE_ROLE_KEY`)* |
| `GOAL_API_KEY` | Token Bearer de GOAL API (paso 1 del pipeline) |
| `API_FOOTBALL_KEY` | API key de API-Football (pasos 2 y 3 del pipeline) |

---

## Pipeline operativo y comandos

### Pipeline maestro (`scripts/update-analysis-pipeline.mjs`)

Ejecuta **5 pasos secuenciales** distinguiendo entre éxito limpio, completado con pendientes recuperables y error fatal:

1. **Analysis Window** (`scripts/sync-analysis-window.mjs`) — Actualiza los últimos 20 partidos del Barcelona, detecta el próximo partido/rival, sincroniza los últimos 20 del rival y publica la ventana atómicamente en Supabase.
2. **Player Window** (`scripts/sync-api-football-player-window.mjs`) — Sincroniza estadísticas individuales de jugadores con caché y tolerancia a límites de plan/cuota.
3. **Lineup Window** (`scripts/sync-api-football-lineup-window.mjs`) — Sincroniza alineaciones iniciales, grid posicional y roles tácticos.
4. **Pre-match Model Snapshots** (`scripts/save-analysis-snapshot.mjs`) — Guarda de forma idempotente las predicciones prepartido de los 4 modelos (bloqueando escrituras posteriores al kickoff).
5. **Post-match Validation** (`scripts/save-postmatch-validation.mjs`) — Evalúa y guarda la validación postpartido de los encuentros ya finalizados con snapshot completo.

En producción se ejecuta automáticamente cada 6 horas (`15 */6 * * *` UTC) y bajo demanda mediante GitHub Actions en [`.github/workflows/update-analysis.yml`](.github/workflows/update-analysis.yml).

### Comandos útiles

```bash
# Desarrollo y build
npm run dev
npm run build
npm run start
npm run lint

# Pipeline de actualización
npm run update-analysis:preview   # Dry run sin escrituras en Supabase
npm run update-analysis           # Ejecución completa en modo escritura

# Verificación técnica y suite unificada de tests
npx tsc --noEmit
npm test
```

`npm test` descubre y ejecuta automáticamente toda la suite en `scripts/tests/*.test.mjs`, corriendo las pruebas server/core con `--conditions=react-server --import tsx` y las pruebas de UI (`postmatch-validation-ui.test.mjs`) con `--import tsx`.
