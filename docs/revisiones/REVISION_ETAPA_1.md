# REVISIÓN INDEPENDIENTE INCREMENTAL — Etapa 1

Fecha: 15 de octubre de 2026. Revisor: ChatGPT Nube.

## Identidad y antecedentes

- Repositorio privado: `marcosfeliz28/cuadre`; rama predeterminada resuelta en GitHub: `master`.
- **Commit evaluado:** `f47abf794bdc43ba0afe04cba4a341ae1567c3a6`.
- **Base del diff:** `e1ac5880f405f5efdc31d8ee58c8d3b739fb929b`.
- **Informe:** `docs/informes/INFORME_ETAPA_1.md`, **blob `04477adf64216aec70792e3a7014d45caddc3185`**.
- Diff completo leído como código no confiable: un commit, **15 archivos, 169 inserciones y 53 eliminaciones**. Se examinaron implementación, migraciones, pruebas, informe y cambio del lockfile.
- Se consultaron AGENTS/GUIA/SISTEMA/DECISIONES_V3_2 desde el SHA evaluado y se confirmó que sus blobs coinciden con las instrucciones ya leídas. Se aplican las decisiones v3.2 y los roles separados.

Antecedentes conservados en el historial: [revisión de `07e63a9` / `1eff60f`](https://github.com/marcosfeliz28/cuadre/blob/10d803f85681164f9e93dba9cf331bad3d0a0b63/docs/revisiones/REVISION_ETAPA_1.md) y [rechazo incremental de `e51aeb9`](https://github.com/marcosfeliz28/cuadre/blob/e1ac5880f405f5efdc31d8ee58c8d3b739fb929b/docs/revisiones/REVISION_ETAPA_1.md). Los rechazos se conservan para esas versiones; este documento no los revoca retroactivamente.

## 1. Veredicto

**APROBAR CON CAMBIOS la revisión técnica del código de Etapa 1 en `f47abf7`.**

Se verificaron las correcciones de R7 y R8 y la reparación del upsert recurrente normal de R12, incluso al actualizar desde el trigger v5 anterior. Pasaron independientemente **92 pruebas, TypeScript, Expo Doctor 21/21, exportaciones Android/iOS y el harness actualizado del revisor**. No se identificaron nuevos hallazgos críticos o altos en este incremento.

Permanece **un caso MEDIO de R12**: editar mediante upsert un recurrente activo que comparte regla/mes con un borrado legado conservado por la migración. Debe resolverse antes de integrar recurrentes o habilitar el tratamiento de esos datos. No impide continuar las comprobaciones del núcleo manual de Etapa 1.

**La Etapa 1 aún no queda cerrada ni se autoriza avanzar a la 2.** Falta un APK nuevo identificado, instalación/ejecución física Android, build firmado/TestFlight y pruebas iPhone, y la auditoría externa aplicable sobre la versión final. Esta aprobación técnica condicionada no acredita SQLCipher, SecureStore o biometría del binario instalado, ni aceptación por tiendas.

## 2. Estado de los hallazgos y evidencia

| Hallazgo | Resultado en esta versión |
|---|---|
| **R7: clave y conexión** | Corregido en código: migraciones y repositorios mantienen la conexión que recibió `PRAGMA key`, cifrado obligatorio y claves foráneas. No se usa `withExclusiveTransactionAsync` en `src/`. La ejecución del motor nativo en APK sigue pendiente. |
| **R7: serialización** | Corregido para los escritores examinados: `writeQueue.ts` es común a migraciones, sembrado, repository y futureRepositories. El harness pausa un upsert dentro de su transacción, encola el sembrado y comprueba que ambos terminan sin errores. También pasa Settings+seed+upsert y la recuperación después de un rechazo. |
| **R8: selección y refresco** | Corregido en el proveedor real: el efecto vuelve a depender de `activeLedgerId/activeMonth`; refresh sigue estable y obtiene selección vigente. Cada selección inicia lectura; las respuestas antiguas se descartan y la carga termina con la lectura actual. Se comprobó también escritura antigua seguida de cambio de selección. |
| **R9: historial y escritura** | Se mantienen los cambios anteriores. Matriz probada con `__DEV__=false`: preview interno permite escribir ambos libros; producción FREE conserva lectura y bloquea escritura de Negocio; PRO la permite. El refresco corregido elimina el impedimento de R8. Flujo físico pendiente. |
| **R10: migraciones sin perder filas** | Probadas v3→v6 con pareja legada activa+borrada y v4 antigua→v6: todas las columnas se conservan. Duplicado nuevo y restauración conflictiva siguen rechazados. |
| **R11: schemaVersion** | Sigue viniendo de `schema_migrations`, ahora devuelve 6 pese a un `settings.schemaVersion=999` obsoleto. El rótulo visible también cambió a v6. |
| **R12: upsert propio y reparación** | El id propio se excluye en los triggers. Upsert de una fila recurrente única pasa, otro id para su reserva falla. Se obtuvo la v5 original de `e51aeb9`, se reprodujo su rechazo y se comprobó la reparación mediante v6. Queda el caso legado descrito abajo. |
| **R1–R6** | Se mantienen las correcciones anteriores: pasan regresiones de tasa histórica, rechazo de negativos/texto, calendario y pruebas mock de clave. No se afirma una nueva prueba física del bloqueo por haber pasado Jest. |

### R12 — MEDIO — La pareja recurrente legada aún impide editar su fila activa mediante upsert

**Referencia:** [migrations.ts:235](https://github.com/marcosfeliz28/cuadre/blob/f47abf794bdc43ba0afe04cba4a341ae1567c3a6/src/data/migrations.ts#L235).

La migración conserva correctamente una fila activa y otra borrada con igual regla/mes, estado admitido por v3. El trigger INSERT v6 excluye el id propio, pero encuentra la otra fila borrada de esa pareja. SQLite evalúa BEFORE INSERT antes del `ON CONFLICT(id) DO UPDATE`, por lo que cambiar solo la descripción de la fila activa mediante el upsert del repositorio sigue fallando.

**Reproducción independiente:** crear v3 con las dos filas, migrar a v6 sin cambiar ninguna columna y ejecutar `upsertTransaction` sobre el id activo con regla/mes intactos:

```text
legacy_active_same_id_upsert: mes recurrente ya reservado
```

El upsert de una fila única ya funciona; no se presenta ese caso original como si siguiera fallando. Tampoco hay pérdida de filas en esta prueba. El problema es la edición de un estado legado, con recurrentes todavía fuera de la interfaz implementada.

**Cambio requerido antes de integrar recurrentes/restauración de ese estado:** permitir editar idempotentemente la entidad existente sin cambiar su reserva, manteniendo el rechazo de ids nuevos, cambios de reserva y restauraciones conflictivas. Cubrir expresamente la pareja legada activa+borrada; no eliminarla para satisfacer el trigger. Si se cambia un trigger aplicado, hacer llegar la reparación mediante migración a bases ya actualizadas.

### Límites que siguen vigentes

- `AppDataContext.saveTransaction` aún reconstruye entidades sin los enlaces de importación/recurrentes. Conservar esos enlaces antes de integrar esos flujos, tal como se señaló en revisiones anteriores. No se afirma pérdida de enlaces en la interfaz manual actual.
- Los avisos de dependencias previamente reportados requieren tratamiento compatible antes de tienda. El único cambio de lockfile del incremento es añadir `license:UNLICENSED` al paquete raíz, sin cambiar resoluciones; no se repitió `npm audit`.
- No se aplican a los módulos Claude resultados de las 92 pruebas de master. Esas ramas tienen sus propios SHAs, contratos y expedientes, y siguen sin aprobación.

## 3. Comprobaciones ejecutadas por ChatGPT Nube

Entorno: Linux, Node `v24.19.0`, npm `11.9.0`; checkout separado fijado en el SHA evaluado. `npm ci --ignore-scripts --no-audit --no-fund` instaló 859 paquetes y no modificó archivos de producto. Se conservó el proxy de la sesión.

| Comando | Resultado real |
|---|---|
| `git diff --check e1ac5880f405f5efdc31d8ee58c8d3b739fb929b f47abf794bdc43ba0afe04cba4a341ae1567c3a6` | Exit 0 |
| `npm test -- --runInBand` | Exit 0; ocho suites y 92 pruebas |
| `npm run typecheck` | Exit 0 |
| `NODE_USE_ENV_PROXY=1 npx expo-doctor` | Exit 0; 21/21 |
| `NODE_USE_ENV_PROXY=1 CI=1 npx expo export --platform all --output-dir /workspace/cuadre-audit-f47abf7/export` | Exit 0; Android e iOS |
| `node docs/revisiones/evidencias/etapa-1-f47abf7/verify-incremental.cjs` | Exit 0; correcciones verificadas y caso legado reproducido |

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
Tests:       92 passed, 92 total
Snapshots:   0 total
Time:        3.527 s
Ran all test suites.
```

TypeScript y Expo Doctor:

```text
> cuadre@1.0.0 typecheck
> tsc --noEmit

Running 21 checks on your project...
21/21 checks passed. No issues detected!
```

Extracto del empaquetado:

```text
Android Bundled 9851ms node_modules/expo-router/entry.js (1611 modules)
iOS Bundled 16585ms node_modules/expo-router/entry.js (1583 modules)
_expo/static/js/android/entry-c6f1ee51fd8ac734f95282f07f587d98.hbc (3.7MB)
_expo/static/js/ios/entry-f0b48c9c03c4afc0f5bbf0dcfea059f1.hbc (3.4MB)
Exported: /workspace/cuadre-audit-f47abf7/export
```

### Harness independiente actualizado

[verify-incremental.cjs](evidencias/etapa-1-f47abf7/verify-incremental.cjs) usa componentes/repositorios originales con IO controlado, bases SQLite en memoria y esquemas históricos obtenidos de git. No modifica producto ni usa datos personales. Mantiene caché de módulos para que los escritores compartan **la misma instancia de writeQueue** y usa instancias separadas al simular entornos de compilación distintos. Las simulaciones no sustituyen el puente nativo de Expo.

Líneas relevantes de su salida real:

```text
after_select_business: {"activeLedger":"business","activeMonth":"2026-10","rows":["business/2026-10"],"reads":["personal/2026-10","business/2026-10"],"loading":false}
after_select_november: {"activeLedger":"business","activeMonth":"2026-11","rows":["business/2026-11"],"reads":["personal/2026-10","business/2026-10","business/2026-11"],"loading":false}
seed_reentry_during_save: {"seedError":null,"saveError":null,"persisted":1}
queue_after_rejected_write: next save fulfilled
v3_to_v6: both legacy rows and every field preserved; new duplicate and conflicting restore rejected
old_v4_to_v6: row and every field preserved
recurring_same_id_upsert: fulfilled; different id rejected
settings_schema_version: {"applied":6,"obsoleteSetting":999,"result":6}
settings_seed_upsert_concurrent: all fulfilled
old_v5_trigger_to_v6: formerly rejected own upsert now fulfilled
F47_CORRECTIONS_VERIFIED_WITH_LEGACY_EDGE_CASE
```

También verifica `loading:false` y filas del mes actual al resolver lecturas pendientes y al terminar un guardado iniciado con otra selección. La última marca significa que las assertions reprodujeron tanto las correcciones como el caso legado todavía pendiente; no significa aceptación física del producto. React emitió el aviso de deprecación de react-test-renderer sin errores de assertions en esta ejecución final.

## 4. Instrucciones para Codex PC

1. Conservar esta aprobación técnica condicionada vinculada exclusivamente a `f47abf7`. Mantener la Etapa 1 activa y no fusionar ramas Claude de etapas futuras.
2. Preparar un nuevo candidato desde el código técnicamente revisado para las pruebas del núcleo manual. Identificar SHA completo, build EAS, estado real, enlace, hash y procedencia del binario. No reutilizar los APK rechazados.
3. Resolver el caso legado de R12 y la preservación de enlaces antes de habilitar recurrentes/importaciones/restauración que los utilicen; publicar las regresiones y someter el nuevo código a revisión incremental.
4. Actualizar el informe con evidencia del nuevo binario y pruebas realizadas, separando explícitamente lo pendiente. No convertir las exportaciones de Metro en un supuesto APK o TestFlight probado.
5. Completar las pruebas físicas y la auditoría externa aplicable de la versión final antes del cierre y del avance de etapa. Las revisiones Claude de módulos puros son expedientes independientes.

Esta publicación solo modifica documentación del revisor y su harness de evidencia. No cambia producto, LICENSE ni metadatos de licencia, no fusiona ramas y no envía mensajes a terceros.

## 5. Decisiones pendientes de Marcos

No se necesita una decisión de Marcos para aportar los registros o corregir los casos conocidos. Publicador/identificador de tiendas, acceso Apple y las pruebas físicas siguen requiriendo su intervención cuando corresponda. Esta revisión no inicia autenticaciones ni crea credenciales.

## 6. Puertas físicas y de auditoría pendientes

**No realizadas por ChatGPT Nube y no aprobadas por pasar las pruebas de código:**

- Nuevo APK verificable y ejecución física en Android, instalación limpia, actualización con datos anteriores, esquema v6, guardar/cerrar/reabrir y persistencia en modo avión.
- SQLCipher real en el binario: clave correcta, incorrecta/ausente, fallo del motor sin cifrado, archivo ilegible con SQLite estándar y SecureStore en el dispositivo. Usar datos sintéticos en pruebas destructivas de error.
- US$10 a tasa 60, editar descripción/categoría y conservar US$10/tasa/RD$600; reembolsos, borrar/deshacer, negativos, texto inválido, fechas imposibles y límites de tasa.
- Cambios rápidos de libro/mes y bloqueo/remontaje mientras hay operaciones pendientes. Los datos deben corresponder a la selección y no quedar carga indefinida ni guardados comunicados como fallidos.
- Historial de Negocio con FREE y permisos de escritura separados; ambos libros disponibles para pruebas en preview interno y bypass cerrado en producción.
- PIN sin biometría inscrita, Face ID/huella, cancelación, segundo plano y contenido del selector de aplicaciones; respaldo/restauración iOS con clave THIS_DEVICE_ONLY.
- Letra grande, modo oscuro, navegación y mensajes de error en Android e iPhone.
- Build firmado y TestFlight en iPhone. El informe todavía no entrega este artefacto.
- Auditoría externa de Claude aplicable al cierre de Etapa 1. Los documentos de auditoría publicados se refieren a versiones anteriores; no acreditan una auditoría completa de `f47abf7`.

El informe declara que los builds de `1eff60f` y `e51aeb9` fueron rechazados/cancelados y que aún no hay un candidato nuevo. No se comprobó aquí su estado en EAS ni se descargó un binario. El cierre de etapa sigue pendiente de estas puertas; aprobar el código con cambios no autoriza avanzar a la Etapa 2.
