# REVISIÓN INDEPENDIENTE INCREMENTAL — Etapa 1

Fecha: 15 de octubre de 2026. Revisor: ChatGPT Nube.

## Identidad y alcance

- Repositorio privado: `marcosfeliz28/cuadre`.
- **Commit evaluado:** `e51aeb9d542df6fa9536efcb815afb26216e711b`.
- **Base del diff:** `10d803f85681164f9e93dba9cf331bad3d0a0b63`, que contiene la revisión anterior sobre `07e63a9` / código `1eff60f`.
- Diff completo examinado como código no confiable: **un commit, 18 archivos, 356 inserciones y 86 eliminaciones**. Incluye aplicación, persistencia, permisos, perfil EAS, pruebas y documentación; no hay cambios de dependencias ni de `money.ts`/`types.ts`.
- Informe leído en esa misma versión: `docs/informes/INFORME_ETAPA_1.md`, **blob `8de8e1f3a6de744f91684c2aabf0271ad5ad0408`**.
- Reglas contrastadas: `AGENTS.md`, `GUIA.md`, `SISTEMA.md` y `DECISIONES_V3_2.md`. Se mantiene la separación entre constructor PC y revisor nube.

La [revisión anterior completa](https://github.com/marcosfeliz28/cuadre/blob/10d803f85681164f9e93dba9cf331bad3d0a0b63/docs/revisiones/REVISION_ETAPA_1.md) conserva las reproducciones originales. Este veredicto corresponde únicamente a `e51aeb9`; no se transfiere a commits posteriores.

## 1. Veredicto

**RECHAZAR el cierre de Etapa 1 en `e51aeb9`.**

Pasaron independientemente **89 pruebas en ocho suites, TypeScript, Expo Doctor 21/21 y exportaciones Android/iOS**. Se verificaron las mejoras de permisos, migraciones y versión del esquema. El fallo original de conexión sin clave fue corregido en el código.

Persisten dos bloqueos reproducidos: **R7, serialización incompleta entre sembrado y guardados**, y **R8, cambiar libro/mes ya no dispara el refresco y puede dejar la carga sin terminar**. Además, los nuevos triggers rechazan un upsert legítimo de un recurrente existente, **R12**. Esta última ruta pertenece a contratos preparados para etapas futuras; su impacto se distingue del de la interfaz manual actual.

El informe afirma que R1–R11 están corregidos; esa afirmación no queda confirmada para R7/R8. El APK anterior sigue rechazado. Esta versión todavía no entrega un nuevo APK ni TestFlight y no tiene pruebas físicas acreditadas.

## 2. Estado específico de R7–R11

| Hallazgo | Resultado de la revisión incremental |
|---|---|
| **R7: SQLCipher/conexión/serialización** | **Parcial.** Migraciones y upsert usan `withTransactionAsync` sobre el mismo `db` que recibió clave y claves foráneas. No queda `withExclusiveTransactionAsync` en `src/`. La cola serializa los mutadores de `repository.ts`, pero no el sembrado que se ejecuta por montaje. Se reprodujo interferencia entre ambas transacciones. SQLCipher en APK sigue pendiente. |
| **R8: refresco de Personal/Negocio/mes** | **No resuelto; regresión.** El refresh estable usa la selección vigente al terminar una escritura, lo cual corrige la captura antigua. Pero cambiar selección no inicia otra lectura. Se reprodujeron datos del libro/mes anterior y `loading:true` sin trabajo que lo termine. |
| **R9: historial y permisos separados** | **Corregido en código/configuración.** Selector sin `disabled`; acciones de crear/editar/borrar/archivar condicionadas por escritura en Home, categoría y Ajustes. La matriz real de permisos pasa para FREE/PRO y preview/production. La consulta completa mediante cambio de libro está bloqueada por R8; no se declara aprobada en dispositivo. |
| **R10: migración con datos v3/v4** | **Corregido para la pérdida/bloqueo antes descritos.** v3 con fila borrada y activa duplicadas pasa por v4/v5 conservando todos sus campos. También se verificó una base con la v4 antigua real y actualización a v5. Inserciones duplicadas y restauraciones conflictivas siguen rechazadas. Hay una regresión adicional de upsert en R12. |
| **R11: versión desde migraciones** | **Corregido en el API.** `readAppSettings` consulta `MAX(version)` de `schema_migrations`; una entrada obsoleta `settings.schemaVersion=999` no altera el resultado 5. `writeAppSettings` ya no escribe una versión paralela. El rótulo fijo de Ajustes todavía dice v4, observación menor separada del API. |

R1–R6 no recibieron cambios de implementación en este diff; las pruebas monetarias/calendario siguen pasando. Las conclusiones previas sobre servicios nativos conservan sus límites, sin declarar nuevas pruebas físicas.

## 3. Hallazgos abiertos

### R8 — ALTO — Cambiar libro o mes no dispara una nueva lectura

**Referencias:** [AppDataContext.tsx:65](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/context/AppDataContext.tsx#L65), [AppDataContext.tsx:98](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/context/AppDataContext.tsx#L98), [AppDataContext.tsx:117](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/context/AppDataContext.tsx#L117).

`refresh` ahora tiene dependencias `[]`. El efecto que lo ejecuta sigue dependiendo solo de `[initialized, refresh]`. Los setters actualizan guard y estado, pero no llaman al refresh. Por tanto, seleccionar Negocio o avanzar de mes actualiza los títulos sin cargar sus datos. El guard descarta respuestas obsoletas, pero nadie inicia su reemplazo.

**Reproducción con el proveedor React original**, repositorios controlados y sin cambios de producto:

```text
after_select_business: {"activeLedger":"business","activeMonth":"2026-10","rows":["personal/2026-10"],"reads":["personal/2026-10"],"loading":false}
after_select_november: {"activeLedger":"business","activeMonth":"2026-11","rows":["personal/2026-10"],"reads":["personal/2026-10"],"loading":false}
```

No hubo una segunda consulta. Tras iniciar manualmente una lectura y cambiar el mes antes de resolverla:

```text
selection_changed_during_pending_read: {"activeLedger":"personal","activeMonth":"2026-12","rows":["personal/2026-11"],"reads":["personal/2026-10","business/2026-11","personal/2026-11","personal/2026-11"],"loading":true}
```

El `finally` de la lectura descartada no termina la carga y no existe lectura nueva. La pantalla puede quedarse esperando. Los agregadores conservan el filtro por libro; no se afirma que los balances se sumen entre libros.

**Qué sí mejoró:** al completar un guardado antiguo y llamar explícitamente al refresh, este usa la selección vigente y no vuelve al libro capturado anteriormente. Se comprobó con promesa controlada.

**Corrección requerida:** disparar una lectura por cada cambio de libro/mes, conservar el rechazo de respuestas obsoletas y asegurar que la carga siempre tenga una operación vigente que la termine. Probar el `AppDataProvider` completo: cambio sin escritura, cambio con lectura pendiente y cambio durante guardar/borrar/deshacer. Las pruebas actuales de `RefreshSelectionGuard` no verifican que el proveedor llame a leer.

### R7 — ALTO, corrección parcial — El sembrado queda fuera de la cola de escrituras

**Referencias:** [repository.ts:21](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/data/repository.ts#L21), [seed.ts:31](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/data/seed.ts#L31), [AppDataContext.tsx:100](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/context/AppDataContext.tsx#L100).

El defecto **crítico anterior de la conexión secundaria sin clave está corregido**. Se revisó también `expo-sqlite@57.0.4`: `withTransactionAsync` ejecuta BEGIN/callback/COMMIT sobre `this`, sin crear otra conexión. La nueva prueba de apertura recorre las cinco migraciones sobre el mismo objeto.

La cola de `repository.ts` cubre upsert, crear/archivar categoría y borrar/restaurar movimiento. Se comprobaron escrituras mixtas concurrentes con resultado correcto. Sin embargo, `seedInitialData` usa su propia `withTransactionAsync` fuera de esa cola. Se llama por montaje del proveedor; el bloqueo desmonta sus hijos y, al desbloquear, vuelve a montarlos. Una escritura pendiente del montaje anterior no se cancela al desmontar.

**Reproducción con funciones originales y SQLite real:** pausar un upsert después de BEGIN, ejecutar `seedInitialData` sobre el mismo `db` y reanudar el upsert. El adaptador implementa el mismo BEGIN/COMMIT/ROLLBACK de Expo, no una transacción exclusiva diferente:

```text
seed_reentry_during_save: {"seedError":"cannot start a transaction within a transaction","saveError":"cannot rollback - no transaction is active","rowPersistedDespiteSaveError":1}
```

El BEGIN del sembrado falla; su manejador hace ROLLBACK de la transacción ajena. El upsert reanudado puede insertar en autocommit y devolver error al confirmar. Se reprodujo una fila guardada pese al error comunicado al llamador. Es un intercalado controlado, no un incidente observado en un teléfono. El arranque inicial antes de mostrar la UI no exige por sí solo concurrencia; el caso relevante es un nuevo montaje mientras sigue pendiente una escritura anterior.

**Corrección requerida:** coordinar todas las escrituras de Etapa 1 mediante el mismo mecanismo, incluido sembrado/reinicialización, o hacer que esa inicialización compartida termine una sola vez antes de publicar la base utilizable. No volver al helper que abre conexiones sin clave. Probar reentrada del sembrado, remontaje con guardado pendiente, rollback y recuperación de la cola después de rechazos.

`futureRepositories.ts` tampoco usa esta cola. Sus escritores todavía no están integrados en las pantallas de Etapa 1; deberán incorporarse al control común antes de integrar los módulos futuros. No se usa esa ausencia futura como prueba de un fallo de usuario actual.

### R12 — MEDIO — El nuevo trigger rechaza editar mediante upsert el mismo recurrente

**Referencias:** [migrations.ts:161](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/data/migrations.ts#L161), [migrations.ts:198](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/data/migrations.ts#L198), [repository.ts:150](https://github.com/marcosfeliz28/cuadre/blob/e51aeb9d542df6fa9536efcb815afb26216e711b/src/data/repository.ts#L150).

El trigger BEFORE INSERT busca cualquier fila con igual regla/mes, sin excluir `existing.id = NEW.id`. SQLite ejecuta ese trigger antes de resolver el `ON CONFLICT(id) DO UPDATE`. Un upsert de la misma entidad recurrente, conservando id, regla y mes, se rechaza aunque solo cambie su descripción.

**Reproducción:** base con la v4 anterior, insertar una entidad recurrente, aplicar v5 y llamar al `upsertTransaction` original sobre el mismo id:

```text
recurring_same_id_upsert: mes recurrente ya reservado
```

El trigger UPDATE sí excluye el id propio; el de INSERT no. La migración conserva las filas, pero este recorrido de edición queda roto.

**Alcance:** las pantallas actuales crean movimientos manuales; recurrentes aún no está integrado. La reproducción prueba el contrato del repositorio con una entidad recurrente y no acredita un fallo observado por usuarios de la UI actual. Sigue pendiente además preservar enlaces de importación/recurrentes en `AppDataContext.saveTransaction`, observación de la revisión anterior.

**Corrección requerida:** permitir el upsert idempotente de la propia fila sin permitir que una segunda fila ocupe la misma reserva. Mantener rechazo de duplicados, incluidos borrados, y restauraciones conflictivas. Añadir prueba de edición/upsert después de actualizar desde v3 y desde la v4 anterior. Si se corrigen triggers ya publicados, contemplar también las bases donde v4/v5 consten como aplicadas.

## 4. Evidencia independiente ejecutada

Entorno: Linux, Node `v24.19.0`, npm `11.9.0`. Checkout separado, HEAD fijado en `e51aeb9`. Instalación `npm ci --ignore-scripts --no-audit --no-fund`: 859 paquetes; sin cambiar lockfile. Se respetó el proxy del entorno.

| Control | Resultado real |
|---|---|
| `git diff --check 10d803f85681164f9e93dba9cf331bad3d0a0b63 e51aeb9d542df6fa9536efcb815afb26216e711b` | Exit 0 |
| `npm test -- --runInBand` | Exit 0; ocho suites, 89 pruebas |
| `npm run typecheck` | Exit 0 |
| `NODE_USE_ENV_PROXY=1 npx expo-doctor` | Exit 0; 21/21 |
| `NODE_USE_ENV_PROXY=1 CI=1 npx expo export --platform all --output-dir /workspace/cuadre-audit-e51aeb9/export` | Exit 0; Android e iOS |
| Reproducción del revisor | Exit 0: confirma los fallos descritos y las correcciones comprobadas; separada de las 89 pruebas del proyecto |

Salida de Jest:

```text
PASS tests/migrations.test.ts
PASS tests/repository.test.ts
PASS tests/aggregates.test.ts
PASS tests/database.test.ts
PASS tests/money.test.ts
PASS tests/architecture.test.ts
PASS tests/futureRepositories.test.ts
PASS tests/refreshSelection.test.ts

Test Suites: 8 passed, 8 total
Tests:       89 passed, 89 total
Snapshots:   0 total
Time:        3.634 s
Ran all test suites.
```

TypeScript y Expo Doctor:

```text
> cuadre@1.0.0 typecheck
> tsc --noEmit

Running 21 checks on your project...
21/21 checks passed. No issues detected!
```

Líneas de la exportación:

```text
iOS Bundled 9288ms node_modules/expo-router/entry.js (1582 modules)
Android Bundled 16038ms node_modules/expo-router/entry.js (1629 modules)
_expo/static/js/ios/entry-a84f1051c1973ebbf93775fd728cc667.hbc (3.4MB)
_expo/static/js/android/entry-2ebaa4980bfdaf0b33e2e352184347d1.hbc (3.7MB)
Exported: /workspace/cuadre-audit-e51aeb9/export
```

La exportación usa la configuración de su comando; no equivale a compilar un APK con el entorno del perfil EAS. La matriz siguiente sí se ejecutó por separado con los valores explícitos de `eas.json`, `__DEV__=false` y las funciones originales:

```text
permissions: {"profile":"preview","read":true,"writePersonal":true,"writeBusiness":true,"writeBusinessPro":true}
permissions: {"profile":"production","read":true,"writePersonal":true,"writeBusiness":false,"writeBusinessPro":true}
```

El perfil preview es interno y establece `EXPO_PUBLIC_INTERNAL_PREVIEW=true`; producción fija false. Se comprobó por inspección que el selector permite abrir ambos libros y las acciones de escritura usan `canWriteLedger`. El flujo completo de lectura sigue afectado por R8.

Actualizaciones verificadas con SQL y datos, además de las pruebas del proyecto:

```text
repository_mixed_writers: serialized, 3 rows, category archived
v3_to_v5: both legacy rows and every field preserved; new duplicate and conflicting restore rejected
old_v4_to_v5: row and every field preserved
settings_schema_version: {"applied":5,"obsoleteSetting":999,"result":5}
INCREMENTAL_REPRODUCTIONS_CONFIRMED
```

La v4 antigua se obtuvo directamente de `10d803f:src/data/migrations.ts`, no reconstruyendo una versión equivalente. Se compararon todas las columnas antes/después y se insertaron registros de migración dentro de transacciones. La reproducción usa SQLite de Node, **no SQLCipher nativo de Android/iOS**. Para el refresco se montó el proveedor real con React y repositorios controlados. El aviso de deprecación de `react-test-renderer` no causó errores de assertions.

### Cómo repetir la evidencia del revisor

[reproduce-incremental.cjs](evidencias/etapa-1-e51aeb9/reproduce-incremental.cjs) es documentación ejecutable fuera del producto y de sus suites. No accede a claves ni datos personales; crea bases en memoria y controla promesas. Ejecutarlo desde un checkout del commit evaluado, con dependencias instaladas, o pasar su ruta como primer argumento:

```bash
node docs/revisiones/evidencias/etapa-1-e51aeb9/reproduce-incremental.cjs
```

Sus assertions verifican tanto correcciones como defectos de **esta versión**. Que termine con exit 0 significa que reprodujo los resultados documentados, no que la aplicación esté aprobada. Las reproducciones previas siguen conservadas bajo `evidencias/etapa-1-1eff60f/` y no deben interpretarse como resultados nuevos de `e51aeb9`.

## 5. Instrucciones para Codex PC

1. Sincronizar `origin/master` conservando el trabajo local y mantenerse en Etapa 1.
2. Resolver R8 en el proveedor, no solo en la clase auxiliar. Cubrir cambio de libro/mes sin mutaciones, lecturas pendientes y recargas posteriores a guardar/borrar/deshacer.
3. Completar R7: incluir sembrado/reinicialización en la coordinación de escrituras o garantizar una única inicialización de la base antes de exponerla. Probar remontaje con operación anterior pendiente y verificar que un rollback no afecta trabajo ajeno.
4. Corregir R12 manteniendo la reserva de recurrentes, el historial legado y la edición idempotente. Incorporar la corrección en una migración que alcance las bases ya actualizadas cuando corresponda.
5. Actualizar el rótulo de esquema v4 de Ajustes, aunque el API ya devuelve correctamente v5. No atribuir al ajuste de texto una corrección de persistencia.
6. Ejecutar pruebas, typecheck, Expo Doctor y exportaciones; publicar SHA e informe con las salidas reales completas. Si se modifican contratos compartidos, respetar el aviso previo exigido por `AGENTS.md`.
7. Generar un candidato nuevo desde la implementación corregida e identificar build, commit y binario. Mantener el APK de `1eff60f` como rechazado y solicitar otra revisión incremental.

La revisión no implementó estos cambios ni modificó código de producto. No se fusionaron ramas Claude; sus revisiones y requisitos de evidencia permanecen vigentes, sin aprobación heredada de este trabajo.

## 6. Preguntas para Marcos

No hace falta una decisión de producto para corregir estos bloqueos. Publicador/identificador de tienda y acceso Apple para TestFlight siguen pendientes antes de distribuir en tienda; no se solicitan para completar esta auditoría.

## 7. Evidencia nativa y pruebas físicas pendientes

**No realizadas ni aprobadas por esta revisión:**

- Nuevo build EAS/APK desde el código corregido, firma, hash y procedencia del binario. El informe de `e51aeb9` declara que aún está pendiente; no hay un nuevo APK que esta auditoría pueda validar.
- Instalación limpia y actualización de bases cifradas reales, SQLCipher presente, clave correcta/incorrecta/ausente, reapertura y persistencia. La corrección de conexión se comprobó en código y mocks, sin afirmar ejecución del puente nativo.
- Android e iPhone: modo avión, US$10 × 60, edición, reembolso, borrado/deshacer y rechazos de entradas inválidas.
- Cambio rápido de libro/mes, bloqueo y remontaje mientras existe un guardado pendiente; selección, datos y carga deben coincidir.
- Historial Negocio con FREE y controles de escritura separados; ambos libros en preview interno y bypass desactivado en producción.
- SecureStore, PIN sin biometría inscrita, Face ID/huella, cancelación, segundo plano y contenido del selector de aplicaciones; restauración/backup iOS y claves THIS_DEVICE_ONLY.
- Letra grande, modo oscuro y navegación. Los avisos de dependencias previos siguen pendientes de tratamiento compatible; no se reejecutó `npm audit` en este incremento sin cambios de dependencias.
- Build firmado y TestFlight para iPhone. Exportar JavaScript iOS no satisface esta entrega.

El cierre necesita corregir los bloqueos de código y aportar evidencia nativa diferenciada. Ninguna prueba física se ha marcado como realizada por pasar Jest, TypeScript, Doctor o Metro.
