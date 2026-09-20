# Ventanas de análisis con GOAL API

Ejecutar desde la raíz del proyecto, solo en un servidor o terminal de confianza:

```sh
npm run sync:analysis -- --preview
npm run sync:analysis
npm run sync:analysis -- --verify-repeat
npm run test:analysis
```

Requiere `GOAL_API_KEY`, `SUPABASE_URL` y `SUPABASE_SECRET_KEY` en `.env.local` o en el entorno. Nunca usar prefijos `NEXT_PUBLIC_`. No se imprimen credenciales ni se crean copias de las respuestas.

Aplicar previamente `supabase/migrations/202609190001_goal_analysis.sql` en el SQL Editor de Supabase. La clave de servicio REST no permite ejecutar DDL. La migración añade únicamente los siete pares de estadísticas que faltaban, tres columnas de seguimiento a `partido_fuentes`, dos tablas de contexto/membresía y funciones transaccionales restringidas a `service_role`. No elimina partidos históricos. Los índices únicos fallan si ya hay duplicados, para exigir revisión en lugar de borrarlos automáticamente.

`--preview` no escribe: consulta resultados (hasta 100) de cada equipo y próximos partidos del Barça (hasta 50), informa las ventanas y las llamadas necesarias. Las competiciones oficiales se clasifican explícitamente, incluyendo liga, copas nacionales, Champions y otras competiciones UEFA/FIFA. Una competición desconocida detiene la actualización para revisar su clasificación. No se descartan automáticamente copas por no ser LaLiga. Se excluyen amistosos y Gamper. Si faltan 20 completados, no hay próximo partido o el límite de upcoming está saturado, se conserva el contexto anterior.

La sincronización consulta eventos y estadísticas de cada fixture único (un encuentro compartido se enriquece una vez). No consulta alineaciones, jugadores ni endpoints de apuestas. Primero busca el vínculo GOAL API y después la identidad por día UTC, equipos y competición, normalizando alias contra las referencias existentes de API-Football. Las ambigüedades detienen el proceso. Se conservan nombres existentes y se añade una segunda fuente al partido coincidente.

Solo se publica el contexto cuando toda la descarga terminó sin errores. La función RPC toma un bloqueo transaccional, revalida identidades y guarda referencias, partidos, enriquecimiento y las dos ventanas en una sola transacción. Los índices protegen frente a duplicados. La repetición actualiza registros y membresías; nunca borra históricos. Una corrección de fecha conocida se resuelve por el ID externo; si colisiona con otro partido se cancela.

## Ausencias y caché

Los campos ausentes se guardan como `null`; cero solo si el proveedor lo devuelve. Se usa exclusivamente `data.match.fullTime` y se agrupa por etiqueta exacta, sin mezclar etiquetas similares. Los duplicados con valores local/visitante idénticos se colapsan; si difieren, ambos campos quedan en `null` y se registra una advertencia con fixture ID, etiqueta y valores, conservando las demás estadísticas. El porcentaje de pases se calcula con pases correctos / totales si falta el porcentaje y el denominador es positivo, pero nunca cuando `Passes %` es contradictorio.

Se evitan consultas cuando ya existe información completa, incluso de API-Football. Además se registra por separado que cada endpoint GOAL API fue consultado correctamente, con una firma de estado/marcador. Esto significa **consulta completada**, no cobertura completa: una respuesta válida con campos nulos o eventos vacíos se conserva y no se vuelve a pedir indefinidamente. No se marcan respuestas HTTP fallidas. Los cambios de estado/marcador invalidan esta caché. Correcciones tardías sin cambio de marcador requieren invalidar explícitamente las marcas de consulta; esta versión no las detecta automáticamente.

Las estadísticas preservan valores anteriores cuando GOAL API no aporta un dato. Los eventos de GOAL API se reemplazan atómicamente por fuente; los de otros proveedores se conservan. La deduplicación de eventos cruza tipo, minuto, añadido, equipo y nombre exacto; nombres abreviados de proveedores distintos pueden necesitar reconciliación manual. No se infiere cero tarjetas de una lista de eventos vacía.

`getAnalysisWindow()` en `src/lib/analysis-window.ts` lee el contexto publicado y su detalle desde Supabase con una sola consulta server-side. La interfaz y su lectura histórica siguen independientes.

## Verificación operativa

Ejecutar la sincronización dos veces. La segunda debe mostrar `inserted: 0`, conservar los totales de partidos, fuentes, eventos y estadísticas, y evitar dos llamadas por partido único ya consultado. Siempre se realizan tres llamadas de descubrimiento. El informe verifica las 20 membresías de cada equipo, que no desaparezcan históricos y que no haya duplicados por día/equipos/competición. Programar este mismo comando periódicamente en el entorno de ejecución elegido; este repositorio no configura un cron ni expone un endpoint público de escritura.

`--verify-repeat` ejecuta y compara las dos sincronizaciones automáticamente. Las pruebas SQL opcionales usan PGlite instalado fuera del proyecto: `node scripts/tests/goal-sql-check.mjs <ruta-a-pglite/dist/index.js>`. Usan datos sintéticos en memoria y verifican la migración repetible, coincidencia con API-Football, importación repetida, conservación de nulos, rollback y permisos.
