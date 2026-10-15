# REVISIÓN INDEPENDIENTE INCREMENTAL — Etapa 1

Fecha: 15 de octubre de 2026. Revisor: ChatGPT Nube.

## Identidad y alcance

- Repositorio privado: `marcosfeliz28/cuadre`. Rama predeterminada resuelta mediante GitHub: `master`.
- **Commit evaluado: `839e2b33592507350155b6d23be6b451170d1de2`.**
- **Base solicitada: `f47abf794bdc43ba0afe04cba4a341ae1567c3a6`.**
- **Informe: `docs/informes/INFORME_ETAPA_1.md`, blob `13ff5eeddc13a8b024e0fcd563454e0bcdf708d4`.**
- GitHub y el checkout local coinciden. La comparación completa tiene 21 archivos: ocho de producto/pruebas/informe (**124 inserciones, 20 eliminaciones**) y trece de revisiones/evidencias del propio revisor ya publicadas. Estas últimas coinciden íntegramente con `c5d9ccf`; no introducen producto. Se leyó el diff de implementación, pruebas e informe completo, sin truncamiento pendiente.
- Se consultaron desde este SHA `AGENTS.md`, `docs/GUIA.md`, `docs/SISTEMA.md` y `docs/DECISIONES_V3_2.md`: sus blobs son los mismos ya leídos. Prevalecen v3.2 y los roles separados.
- La revisión es incremental del código y evidencia disponibles. Las exportaciones y el SQLite de Node no acreditan un binario nativo ni pruebas físicas.

Antecedentes: [rechazo de 07e63a9/1eff60f](https://github.com/marcosfeliz28/cuadre/blob/10d803f85681164f9e93dba9cf331bad3d0a0b63/docs/revisiones/REVISION_ETAPA_1.md), [rechazo de e51aeb9](https://github.com/marcosfeliz28/cuadre/blob/e1ac5880f405f5efdc31d8ee58c8d3b739fb929b/docs/revisiones/REVISION_ETAPA_1.md) y [aprobación con cambios de f47abf7](https://github.com/marcosfeliz28/cuadre/blob/4ab542732208c3a40105aca17640ee77bd8427e4/docs/revisiones/REVISION_ETAPA_1.md). Conservan validez para sus versiones respectivas.

## 1. Veredicto

**APROBAR técnicamente el código revisado de Etapa 1 en `839e2b3`.**

Se comprobó el cierre del caso legado restante de **R12** y la conservación de `batchId`, `recurringId`, `recurringMonth`, `rowHash` y `deletedAt` al editar. Pasaron independientemente **93 pruebas, TypeScript, Expo Doctor 21/21, exportaciones Android/iOS y el harness ampliado del revisor**. No se encontraron hallazgos CRÍTICOS, ALTOS o MEDIOS nuevos en este incremento; el MEDIO de R12 queda cerrado para este SHA.

PC puede preparar un nuevo candidato interno desde esta versión técnicamente revisada y registrar su procedencia. **No queda cerrada la Etapa 1 ni se autoriza avanzar a la Etapa 2.** Faltan el nuevo binario identificado, las pruebas físicas Android/iPhone y la auditoría externa aplicable sobre la versión final. La aprobación no se extiende a commits posteriores ni a ramas Claude.

## 2. Hallazgos y comprobaciones

### R12 — MEDIO anterior, corregido en v7

Referencias: [migrations.ts](https://github.com/marcosfeliz28/cuadre/blob/839e2b33592507350155b6d23be6b451170d1de2/src/data/migrations.ts#L286) y [regresión del constructor](https://github.com/marcosfeliz28/cuadre/blob/839e2b33592507350155b6d23be6b451170d1de2/tests/migrations.test.ts#L129).

El trigger INSERT ahora reconoce si el mismo id ya posee exactamente la regla y el mes entrantes. Esa excepción permite llegar al `ON CONFLICT(id) DO UPDATE` al editar la pareja legada activa+borrada. No basta con que el id exista: la reserva debe coincidir. El trigger UPDATE mantiene la comprobación de cambio de reserva o restauración conflictiva; el índice único sigue protegiendo las filas activas.

La reparación se entrega además como migración **v7** que sustituye el trigger instalado. No depende únicamente de editar las definiciones de migraciones antiguas.

**Comprobación independiente:**

1. Obtener por git las migraciones reales de `f47abf7`; crear v3 con dos filas sintéticas de igual regla/mes, una activa y otra borrada, con campos de importación, moneda y tasa.
2. Aplicar el SQL histórico hasta v6. El upsert del id activo falla con `mes recurrente ya reservado`, reproduciendo el defecto anterior.
3. Aplicar solo v7 y comprobar que todas las columnas de ambas filas siguen iguales.
4. Editar por el repositorio real la descripción tanto de la activa como de la borrada: ambas operaciones pasan; todos los demás campos se conservan.
5. Rechazar un id nuevo para esa reserva, el traslado de otro id a la reserva ocupada mediante upsert y UPDATE directo, y la restauración conflictiva mediante upsert y la operación de deshacer. Los intentos fallidos no cambian el historial.
6. Verificar asimismo v3→v7 con la pareja legada, v4 histórica→v7 y v5 histórica→v7, conservando filas y columnas.

La regresión nueva del constructor pasa. El harness añade el SQL histórico obtenido de git y las comprobaciones a través del repositorio, de modo que no depende de una aproximación reconstruida del trigger anterior.

### Conservación de enlaces al editar — advertencia anterior cerrada en el proveedor examinado

Referencia: [AppDataContext.tsx](https://github.com/marcosfeliz28/cuadre/blob/839e2b33592507350155b6d23be6b451170d1de2/src/context/AppDataContext.tsx#L139).

`saveTransaction` toma de la entidad existente los cinco campos indicados, junto con el origen y la fecha de creación. Se montó el proveedor React original con el módulo monetario y el repositorio reales sobre SQLite de Node. Una edición solo de descripción conservó cada columna salvo descripción/fecha de actualización, incluidos los enlaces, la marca de borrado y **US$10, tasa 60, equivalente 60 000 centavos DOP**.

Para comprobar `deletedAt`, el harness incluye deliberadamente una fila borrada en la lectura controlada; la lista normal de la interfaz la oculta. Esta comprobación no afirma que exista una pantalla de edición de borrados ni que los flujos futuros estén integrados.

### Regresiones anteriores

| Control | Resultado sobre esta versión |
|---|---|
| **R1: edición USD** | El formulario conserva la tasa con `formatRateMicros`; `rateToMicros` usa su parser independiente de seis decimales. Pasan US$10×60 y las tasas históricas exactas. El proveedor/repositorio también conserva el equivalente al editar. |
| **R2/R5: entradas y calendario** | Pasan rechazo de negativos/texto mezclado, formatos inválidos, fechas imposibles y reglas de calendario. No se reintrodujeron cambios en esos módulos. |
| **R3/R6: seguridad** | Código mantiene contenido sin montar mientras carga/falla el estado de bloqueo, custodia SecureStore y rechazo si falta SQLCipher. Pasan las pruebas mock de apertura/clave. SecureStore, autenticación y motor nativo siguen pendientes de dispositivo. |
| **R4: informe** | Existe y se examinó el blob exacto arriba identificado. Afirmaciones de ejecución propias de PC se distinguen de los controles repetidos por Nube. |
| **R7: conexión y cola** | No hay `withExclusiveTransactionAsync` en `src/`. Se conserva la conexión que recibe la clave y la cola común de migraciones, sembrado y repositorios. Pasan seed+upsert, Settings+seed+upsert, escritores mezclados y una escritura posterior a rechazo. No se ejecutó SQLCipher nativo. |
| **R8: selección/refresco** | Proveedor real relee al cambiar libro/mes, descarta respuestas obsoletas y termina la carga en la selección vigente, incluso con guardado o lectura pendientes. |
| **R9: historial/permisos** | Matriz con `__DEV__=false`: preview interno escribe ambos libros; producción FREE permite leer Negocio y bloquea su escritura; PRO la permite. |
| **R10: migraciones** | Las rutas históricas descritas preservan los datos. No se elimina el borrado legado para acomodar la restricción. |
| **R11: versión** | `readAppSettings` devuelve 7 desde `schema_migrations` aunque `settings.schemaVersion` contenga 999. Rótulo visible actualizado a v7. |

### Límites y riesgos conservados

- Los avisos de dependencias ya documentados siguen pendientes de tratamiento compatible antes de tienda. No cambian dependencias ni lockfile en este incremento; no se repitió `npm audit`.
- SQLCipher está habilitado en configuración, Android mantiene `allowBackup:false` y preview es interno con bypass explícito desactivado en producción. Esto no acredita el contenido ni comportamiento de un binario instalado.
- Publicador/identificador de tiendas sigue provisional. Letra grande, modo oscuro, privacidad de la vista de aplicaciones recientes y backup/restauración del sistema necesitan comprobación física.
- El informe registra el build anterior `a1a2fb28-dd2d-489e-a4e7-83df1e090ef4` de `f47abf7` como FINISHED y reemplazado. Estado, descarga y longitud son **evidencia declarada por PC**: Nube no verificó EAS ni descargó ese APK en esta revisión. No es un binario de `839e2b3`.
- No hay informe de otra etapa que permita declararla entregada. Se mantiene activa la Etapa 1.

## 3. Ejecución independiente y evidencia reproducible

Entorno: Linux, Node `v24.19.0`, npm `11.9.0`; checkout separado fijado en el SHA evaluado. Instalación con `npm ci --ignore-scripts --no-audit --no-fund`: exit 0, 859 paquetes.

| Comando | Resultado real |
|---|---|
| `git diff --check f47abf794bdc43ba0afe04cba4a341ae1567c3a6 839e2b33592507350155b6d23be6b451170d1de2` | Exit 0 |
| `npm test -- --runInBand` | Exit 0; 8 suites, 93 pruebas |
| `npm run typecheck` | Exit 0 |
| `NODE_USE_ENV_PROXY=1 npx expo-doctor` | Exit 0; 21/21 |
| `NODE_USE_ENV_PROXY=1 CI=1 npx expo export --platform all --output-dir /workspace/cuadre-audit-839e2b3/export` | Exit 0; Android e iOS |
| `node docs/revisiones/evidencias/etapa-1-839e2b3/verify-incremental.cjs` | Exit 0; correcciones y guardas verificadas |

[Salidas reales completas de los cinco controles](evidencias/etapa-1-839e2b3/RESULTADOS_CONTROLES.md) y [harness del revisor](evidencias/etapa-1-839e2b3/verify-incremental.cjs).

Extractos de las ejecuciones de Nube:

```text
Test Suites: 8 passed, 8 total
Tests:       93 passed, 93 total
Snapshots:   0 total
Time:        3.453 s
Ran all test suites.

> cuadre@1.0.0 typecheck
> tsc --noEmit

Running 21 checks on your project...
21/21 checks passed. No issues detected!

iOS Bundled 9220ms node_modules/expo-router/entry.js (1274 modules)
Android Bundled 16358ms node_modules/expo-router/entry.js (1708 modules)
_expo/static/js/ios/entry-670315e355d65e6dc857d78d001ef643.hbc (3.4MB)
_expo/static/js/android/entry-59f47197305373387a72fb296db1d07b.hbc (3.7MB)
Exported: /workspace/cuadre-audit-839e2b3/export

historical_v6_to_v7: old failure reproduced; both full rows preserved; active/deleted own edits pass
v7_reservation_guards: new id, occupied-key upsert/direct update, conflicting upsert/direct restore rejected; history unchanged
provider_linked_edit: batchId, recurringId/month, rowHash, deletedAt, source, createdAt and USD10/rate60/DOP600 preserved in SQLite
839E2B3_INCREMENTAL_CORRECTIONS_VERIFIED
```

El harness transpila los archivos originales sin modificarlos; conserva una instancia común de la cola por grafo de módulos y separa los entornos de permisos simulados. React y el repositorio son reales; los accesos nativos se controlan y SQLite es el de Node. React emitió su aviso de deprecación de `react-test-renderer`. No hubo errores de assertions en la ejecución final registrada.

## 4. Ramas Claude

Se enumeraron las ramas por GitHub con paginación (`per_page=100`, páginas 1 y 2; segunda vacía). Las ocho cabeceras coinciden con [el seguimiento publicado](ramas/SEGUIMIENTO_CLAUDE.json); no hay nuevo SHA que justifique repetir el aviso de la misma versión. El merge-base de `claude/fix-compat` con el candidato sigue siendo `4ab542732208c3a40105aca17640ee77bd8427e4`.

**Todas conservan NO APROBADA y sus solicitudes de evidencia pendientes.** Esta revisión de master no completa las revisiones de rama que registran contenido sin examinar, ni sustituye sus logs, ni concede aprobación por autoría. La compatibilidad de cualquier integración futura debe comprobarse contra el esquema vigente v7; no se modificó ni fusionó una rama Claude.

## 5. Instrucciones concretas para Codex PC

1. Mantener la aprobación técnica vinculada a `839e2b33592507350155b6d23be6b451170d1de2`. Puede prepararse el APK interno desde ese código. Si el checkout incluye después solo documentación del revisor, registrar tanto su SHA de build como el SHA de producto revisado y demostrar que el producto es idéntico.
2. Publicar el nuevo id EAS, perfil/entorno, commit exacto, estado real, enlace, tamaño y SHA-256 del APK descargado. Actualizar el informe para identificar el candidato nuevo; el build de `f47abf7` no valida v7.
3. Ejecutar con Marcos las comprobaciones físicas de abajo, con datos sintéticos para fallos de clave/motor y migraciones. Registrar plataforma, versión instalada, resultado real y evidencia, separando los casos pendientes.
4. Completar la auditoría externa de Etapa 1 sobre la versión final. No equiparar un módulo puro Claude, ni una auditoría de una versión anterior, con esa aceptación.
5. Mantener la Etapa 1 activa hasta cumplir todas sus puertas. Cualquier cambio posterior de producto requiere revisión incremental. No fusionar módulos futuros ni aplicar actualizaciones incompatibles de dependencias para eliminar avisos.

Esta publicación contiene únicamente la revisión, su harness y las salidas del revisor. No modifica producto, LICENSE ni metadatos de licencia, no compila un APK/IPA, no publica en tiendas y no envía mensajes a terceros.

## 6. Decisiones de Marcos

No hace falta una decisión adicional para cerrar las correcciones técnicas revisadas ni para que PC prepare el candidato interno. La elección de publicador/identificador definitivo y las autenticaciones Apple siguen correspondiendo a Marcos cuando proceda. Esta revisión no crea cuentas ni credenciales.

## 7. Pruebas físicas y auditoría pendientes

**Estas pruebas no fueron ejecutadas por Nube y siguen sin acreditarse para el candidato final:**

- Android: instalación limpia y actualización con datos anteriores; esquema v7, persistencia al cerrar/reabrir y operaciones en modo avión. Verificar la pareja legada sintética al actualizar, sin pérdida de filas.
- Motor SQLCipher real: apertura con clave correcta, rechazo de clave incorrecta/ausente y de motor sin cifrado; base ilegible con SQLite estándar. Probar SecureStore sin sobrescribir el historial. Los casos destructivos deben usar datos sintéticos.
- US$10 a tasa 60 = RD$600; editar descripción y categoría conservando dinero/tasa, reembolso, eliminar/deshacer, negativos/texto, fechas imposibles y límites de tasa.
- Cambios rápidos de libro/mes y operaciones pendientes al bloquear/remontar; balances separados, lectura actual y carga que termina.
- Historial de Negocio en FREE con escritura separada; ambos libros escribibles en preview interno y bypass cerrado en producción.
- Face ID/huella/código del dispositivo, ausencia de biometría inscrita, cancelación, lectura fallida de estado seguro, retorno de segundo plano y privacidad del selector de aplicaciones.
- Letra grande y modo oscuro en ambas plataformas; navegación y errores visibles.
- iPhone: build firmado, instalación/TestFlight y repetición de los casos aplicables, incluidas las limitaciones de clave `THIS_DEVICE_ONLY` frente al respaldo/restauración del sistema.
- Auditoría externa completa de Claude requerida para Etapa 1 sobre el código final. Los expedientes anteriores no acreditan la auditoría de `839e2b3`.

El siguiente paso es obtener y probar el binario del código aprobado. La aprobación técnica por sí sola no acepta tiendas ni permite pasar de etapa.
