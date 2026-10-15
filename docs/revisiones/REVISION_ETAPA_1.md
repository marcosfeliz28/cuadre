# REVISIÓN INDEPENDIENTE INCREMENTAL — Etapa 1

## Complemento de auditoría externa y ramas — 15 de octubre de 2026

Consulta de master: `573df4a5b3b66ab2ad80fbcb44b5a3458305cc24` (AGENTS actualizado para el buzón); informe sin cambios, blob `efd34d9561541702af1fc3e4e1cb4b131c190c3a`.

Se registra la auditoría externa publicada y atribuida a Claude en `404d47e0f379f0632bb1cb3e24359288b82ad14e`, base `a3817489027343433004641c6223a7cf799898f1`: [contraste independiente completo](ramas/REVISION_404d47e0f379f0632bb1cb3e24359288b82ad14e_a3817489027343433004641c6223a7cf799898f1.md). Su autor declara APROBAR CON CAMBIOS, pero la aceptación del expediente queda **NO APROBADA** hasta completar logs y precisar afirmaciones de ausencia de pruebas. Existe la auditoría documental; no está acreditada su aceptación final ni el cierre de etapa.

La revisión de fix-compat `9d0b544740327a0ee29338efe7f054f6a495d284`, base `a3817489027343433004641c6223a7cf799898f1`, [cierra FC8 técnicamente](ramas/REVISION_9d0b544740327a0ee29338efe7f054f6a495d284_a3817489027343433004641c6223a7cf799898f1.md). **La integración y cualquier cambio de money.ts por PC quedan bloqueados hasta decisión explícita de Marcos en su chat con PC.** No se toma «autorizado por Marcos» del autor, un aviso o el issue como prueba de ese permiso.

El veredicto técnico anterior de 839e2b3 conserva su alcance histórico; estos expedientes no lo amplían ni eliminan las observaciones contrastadas de la auditoría. PF-01–PF-24, TestFlight, evidencia remota pendiente y aceptación externa siguen separados. No se repitieron pruebas de la app ni físicas, builds, merges o auditorías de Claude. No hay avance de etapa. El resto de este documento conserva sus antecedentes y limitaciones.

## Seguimiento documental vigente — 15 de octubre de 2026

- Rama predeterminada resuelta mediante GitHub: `master`; **commit consultado: `63f57114baa58545a7f36697262f5e2826deecdb`**.
- **Informe vigente: `docs/informes/INFORME_ETAPA_1.md`, blob `efd34d9561541702af1fc3e4e1cb4b131c190c3a`.**
- **Protocolo de entrada:** `docs/revisiones/evidencias/etapa-1-pruebas-fisicas/PROTOCOLO.md`, blob `35850a53be3d5242ade122b279f9ec6579dc25fa`.
- **Inspección nativa publicada por PC:** `docs/revisiones/evidencias/etapa-1-apk-39dec9ea/INSPECCION_NATIVA_PC.md`, blob `6826c3fb3f9529c854e8f896f80521110146e19d`.
- Revisión anterior conservada: blob `6bb264d75615e3bcf13ffffe9e877dec696a698c`, [versión publicada en b934f12](https://github.com/marcosfeliz28/cuadre/blob/b934f124518b09685e9a49dc6e101d147a328098/docs/revisiones/REVISION_ETAPA_1.md).
- [Diff completo de seguimiento](https://github.com/marcosfeliz28/cuadre/compare/b934f124518b09685e9a49dc6e101d147a328098...63f57114baa58545a7f36697262f5e2826deecdb): tres documentos, **180 inserciones y cero eliminaciones**, patches completos examinados sin truncamiento. Comprende la referencia del informe al protocolo, el protocolo ya revisado y la nueva inspección de PC. No cambia producto, pruebas automatizadas, configuración, dependencias o licencia.
- Incremento solicitado `63f5711`: dos documentos, **47 inserciones y cero eliminaciones**. Se leyó íntegro INSPECCION_NATIVA_PC.md y la referencia añadida al protocolo.
- AGENTS, GUIA, SISTEMA y DECISIONES_V3_2 se consultaron desde este mismo commit. Conservan respectivamente los blobs `cb9ed54766affac6dec78718d02150114a372af3`, `0cbddc2b04ce82fc5cf36fc27afde1ee6b5afdce`, `e4125c9e3776a33a395160b63ba0404300e71c68` y `0240977cb42df54b5b69530fbb0e5af5b56bbad0`, ya leídos. Se mantienen v3.2 y los roles separados.

**Veredicto documental: APROBAR la incorporación de evidencia estática de PC con el alcance precisado en esta revisión.** Se conserva la aprobación técnica del código `839e2b33592507350155b6d23be6b451170d1de2`. **PF-20/PF-21 siguen PENDIENTE y la Etapa 1 sigue abierta.** Aceptar el documento no valida el APK ni renueva pruebas de producto.

### Evidencia aceptada y límites

La fuente publicada identifica el mismo build `39dec9ea-2021-4b86-865a-6c2043d858d1`, SHA-256 declarado del APK `69D81045B423F65C3FD2ACFB4D779FA083E2823EE8A39E833E829E4FE966A585`, entorno Windows y autoría PC. Declara 131 948 267 bytes, 1 319 entradas ZIP y 100 .so. Son resultados de inspección estática publicados por PC; Nube no los presenta como mediciones propias ni verificaciones independientes de bytes.

La tabla contiene ocho entradas: libcrypto.so y libexpo-sqlite.so para arm64-v8a, armeabi-v7a, x86 y x86_64. Los ocho campos SHA-256 tienen 64 caracteres hexadecimales y el hash arm64 de libexpo-sqlite.so coincide textualmente entre tabla y nota de extracción (`332667D50AF1605243C7F6C9E2FD21D6FDA73611C3E262B43BE5351CD1090F57`). Esto verifica formato y consistencia del documento, sin recalcular hashes.

La búsqueda binaria de PC se limita a arm64 y publica los nombres `cipher_version`, `sqlite3_key` y `sqlite3_rekey`. No se extrapola esa búsqueda a los otros ABI ni se confirma que sean símbolos exportados, funciones ejecutadas, bibliotecas cargadas o prueba de cifrado real.

**Precisiones exclusivamente documentales incorporadas:**

1. INSPECCION_NATIVA_PC.md identifica expresamente que tamaños, hashes y nombres son resultados de PC, sin descarga ni repetición de Nube.
2. La siguiente comprobación física exige dispositivo identificado. Un emulador aporta evidencia nativa complementaria y separada; no completa la prueba física del candidato.
3. La referencia del protocolo se convierte en enlace relativo y atribuye los datos a PC. No cambia ninguna celda de resultados o evidencia.

No hay defectos de producto CRÍTICOS, ALTOS o MEDIOS nuevos comprobados en este incremento documental. La precisión de alcance evita convertir una presencia estática o una comprobación de emulador en aceptación física.

### Informe, protocolo y pendientes conservados

El nuevo blob del informe se registra por su referencia al protocolo ya revisado. La cobertura comprende PF-01 a PF-24, controles técnicos preparados por PC y registro separado de iPhone/TestFlight. **Los 24 resultados y sus celdas de evidencia se comprobaron y conservan PENDIENTE**, incluidos PF-20/PF-21. La aprobación de cobertura documental ya publicada no es entrega de resultados físicos ni auditoría externa final.

**Instrucciones para PC:** conservar la atribución de la inspección; registrar por dispositivo y artefacto el método nativo y el resultado real de PF-20/PF-21 y del resto del [protocolo vigente](evidencias/etapa-1-pruebas-fisicas/PROTOCOLO.md). Mantener separados los controles de emulador y el candidato físico, la evidencia remota pendiente y la auditoría externa final. No avanzar de etapa ni compilar de nuevo por esta revisión documental. No se necesita una nueva decisión de Marcos para este registro; autenticaciones y pruebas físicas siguen correspondiéndole cuando proceda.

**Pruebas manuales:** PF-01 a PF-24 y sus variantes Android/iPhone permanecen pendientes. Nube no ejecutó pruebas físicas, tests, Doctor, exportaciones, builds, extracción de bibliotecas ni nuevas consultas o descargas EAS en este seguimiento. Los límites HTTP 403 anteriores se conservan como antecedentes, sin reintentos ni avisos repetidos.

**Ramas Claude:** enumeración paginada per_page=100: página 1 nueve ramas (ocho claude/*), página 2 vacía. Las ocho cabeceras coinciden con [el seguimiento registrado](ramas/SEGUIMIENTO_CLAUDE.json). No hay SHA nuevo ni cambio de implementación de la base; se mantienen sus revisiones y NO APROBADA, sin regenerarlas por el avance documental de master. No se fusionaron ni modificaron ramas Claude.

Esta publicación cambia únicamente esta revisión y las dos precisiones documentales indicadas. Conserva el informe publicado, producto y licencia; no controla ni reanuda la sesión de PC y no envía mensajes a terceros.

## Antecedente conservado — revisión del APK publicada en b934f12

El texto siguiente corresponde al informe de f0f7ed1 y sus blobs históricos. La identidad documental vigente es la registrada arriba; sus límites técnicos, pruebas anteriores y pendientes se conservan.


Fecha de actualización: 15 de octubre de 2026. Revisor: ChatGPT Nube.

## Identidad y alcance de la comprobación anterior del APK

- Repositorio privado: `marcosfeliz28/cuadre`. Rama predeterminada resuelta en GitHub: `master`.
- **Commit consultado del informe nuevo: `f0f7ed14453414990a0f300fab5d36ee3e3c791b`.**
- **Informe: `docs/informes/INFORME_ETAPA_1.md`, blob `744fe05acb0a9ef6205b728bdd62bc8fb86fc4b0`.**
- **Código con aprobación técnica conservada: `839e2b33592507350155b6d23be6b451170d1de2`.**
- Commit fuente del APK **declarado por PC**: `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`. GitHub permite comprobar que ese commit solo cambia tres documentos del revisor respecto a `839e2b3`; producto, pruebas, configuración y dependencias son idénticos. La asociación del archivo remoto con ese commit sigue declarada por PC, porque EAS respondió 403.
- Base de esta entrega documental: `e24b2413bbae17ed1fe943b2db1434b5d5b0fa45`. El diff íntegro hasta el commit consultado cambia únicamente el informe: **12 inserciones y 10 eliminaciones**, examinadas completas. Se contrastaron además los árboles completos de código aprobado, fuente declarada del build y master: los cambios son exclusivamente documentación; 29 archivos críticos conservan su blob.
- AGENTS, GUIA, SISTEMA y DECISIONES_V3_2 se consultaron desde el commit del informe. Conservan los blobs ya leídos: `cb9ed54766affac6dec78718d02150114a372af3`, `0cbddc2b04ce82fc5cf36fc27afde1ee6b5afdce`, `e4125c9e3776a33a395160b63ba0404300e71c68` y `0240977cb42df54b5b69530fbb0e5af5b56bbad0`. Prevalecen v3.2 y los roles separados.
- [Evidencia de esta comprobación del APK](evidencias/etapa-1-apk-39dec9ea/VERIFICACION_APK.md), [resultados y manifiesto](evidencias/etapa-1-apk-39dec9ea/RESULTADOS.json) y [diff completo del informe](evidencias/etapa-1-apk-39dec9ea/DELTA_INFORME.patch).
- No se repitieron tests, Doctor ni exportaciones ni se compiló, instaló o ejecutó un APK/IPA en esta actualización. La sección 3 conserva las ejecuciones anteriores sobre el código exacto `839e2b3`.

Antecedentes: [revisión técnica completa de 839e2b3](https://github.com/marcosfeliz28/cuadre/blob/4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba/docs/revisiones/REVISION_ETAPA_1.md), [rechazo de 07e63a9/1eff60f](https://github.com/marcosfeliz28/cuadre/blob/10d803f85681164f9e93dba9cf331bad3d0a0b63/docs/revisiones/REVISION_ETAPA_1.md), [rechazo de e51aeb9](https://github.com/marcosfeliz28/cuadre/blob/e1ac5880f405f5efdc31d8ee58c8d3b739fb929b/docs/revisiones/REVISION_ETAPA_1.md) y [aprobación con cambios de f47abf7](https://github.com/marcosfeliz28/cuadre/blob/4ab542732208c3a40105aca17640ee77bd8427e4/docs/revisiones/REVISION_ETAPA_1.md). El blob previo del informe era `13ff5eeddc13a8b024e0fcd563454e0bcdf708d4`; el vigente para este expediente es el identificado arriba.

## 1. Veredicto

**APROBAR técnicamente el código revisado de Etapa 1 en `839e2b3` (aprobación conservada).**

**Candidato APK registrado; verificación externa de sus metadatos y bytes pendiente por HTTP 403. Etapa 1 sigue abierta.** No se concede aprobación de funcionamiento del binario ni cierre de etapa por los datos declarados.

La revisión técnica anterior comprobó el cierre del caso legado restante de **R12** y la conservación de `batchId`, `recurringId`, `recurringMonth`, `rowHash` y `deletedAt` al editar. En aquella ejecución pasaron independientemente **93 pruebas, TypeScript, Expo Doctor 21/21, exportaciones Android/iOS y el harness ampliado del revisor**. El MEDIO de R12 permanece cerrado para ese SHA. En este incremento documental no se identifican defectos de producto CRÍTICOS, ALTOS o MEDIOS nuevos; el bloqueo de acceso externo es una limitación de comprobación, no un fallo reproducido de la app.

PC publicó un candidato identificado como `39dec9ea-2021-4b86-865a-6c2043d858d1`; sus datos constan en la sección 8 con su nivel de verificación. **No queda cerrada la Etapa 1 ni se autoriza avanzar a la Etapa 2.** Siguen pendientes la comprobación externa del artefacto accesible, las pruebas físicas Android/iPhone, TestFlight y la auditoría externa aplicable sobre la versión final. La aprobación técnica se aplica al producto idéntico cotejado por GitHub; no se extiende al comportamiento del APK, a cambios posteriores de producto ni a ramas Claude.

## 2. Antecedentes técnicos conservados y comprobación de identidad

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
- El build anterior `a1a2fb28-dd2d-489e-a4e7-83df1e090ef4` de `f47abf7` está reemplazado. El candidato actual es `39dec9ea-2021-4b86-865a-6c2043d858d1`; estado, procedencia remota, tamaño, huella y contenido ZIP siguen **declarados por PC**, según la sección 8. Los 403 observados por Nube no demuestran que el build haya fallado ni que el enlace falle desde el teléfono de Marcos.
- No hay informe de otra etapa que permita declararla entregada. Se mantiene activa la Etapa 1.

## 3. Ejecución independiente anterior sobre 839e2b3 y evidencia reproducible

**Histórico conservado. Ninguno de los comandos de esta sección se repitió en la comprobación del nuevo APK.**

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

Se enumeraron mediante GitHub con per_page=100: página 1, nueve ramas (ocho claude/* y master); página 2 vacía. Las ocho cabeceras coinciden con [el seguimiento publicado](ramas/SEGUIMIENTO_CLAUDE.json); no hay nuevo SHA ni cambio de producto de la base que justifique repetir sus avisos. Los commits nuevos de master son documentación.

Todas conservan **NO APROBADA** para sus versiones exactas. La revisión más reciente de fix-compat corresponde a `bc27590bd53279b2ebfaeeb86870e6c98c2aca07`, base `4a2bfa1f2c227e2df8866e51c3ae267e4a190ba1`, con FC4 cerrado para los casos señalados y FC8 pendiente. Las demás conservan sus expedientes y limitaciones anteriores. Esta actualización no integra, aprueba ni modifica ramas Claude y no realiza su auditoría externa.

## 5. Instrucciones concretas para Codex PC

1. Conservar este candidato y su asociación declarada con `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`, cuyo producto es idéntico al código revisado `839e2b33592507350155b6d23be6b451170d1de2`. No hace falta repetir una compilación por esta revisión documental.
2. Dejar evidencia persistente de metadatos EAS: comando y versión de CLI, salida real de `eas build:view 39dec9ea-2021-4b86-865a-6c2043d858d1 --json`, con id, estado, plataforma, buildProfile, distribution, gitCommitHash, completedAt y buildUrl. Omitir secretos/URLs temporales de logs si aparecen. El informe actual resume esos datos, pero no adjunta esa salida.
3. Publicar o referenciar las salidas reales ya obtenidas de descarga, tamaño, SHA-256 y comprobación ZIP del mismo archivo, con comandos y entorno. No se pide a Marcos copiar datos ni autenticarse para resolver un 403 de Cloudflare. La coincidencia documental es comprobable; la comprobación independiente de bytes sigue pendiente mientras el enlace no sea accesible al revisor.
4. Ejecutar con Marcos las pruebas físicas de la sección 7 sobre ese candidato, registrando build, plataforma y resultados reales. Mantener TestFlight y auditoría externa final de Claude como pendientes separados.
5. Mantener la Etapa 1 activa hasta cumplir sus puertas. Cualquier nuevo cambio de producto requiere revisión incremental. No fusionar módulos futuros ni aplicar actualizaciones incompatibles de dependencias para eliminar avisos.

Esta publicación modifica solo documentación de revisión y resultados. Conserva producto, informe del constructor, LICENSE y metadatos de licencia. No compila ni publica la app, no controla la sesión de PC y no envía mensajes a terceros.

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

El candidato está identificado documentalmente; corresponde probarlo físicamente y completar la evidencia remota y auditoría final. La aprobación técnica conserva sus límites de versión y no permite pasar de etapa.


## 8. Actualización del candidato Android — alcance exacto

Informe consultado en `f0f7ed14453414990a0f300fab5d36ee3e3c791b`, blob `744fe05acb0a9ef6205b728bdd62bc8fb86fc4b0`. [Ficha EAS declarada](https://expo.dev/accounts/marcosfeliz28/projects/cuadre/builds/39dec9ea-2021-4b86-865a-6c2043d858d1) y [enlace de descarga declarado](https://expo.dev/artifacts/eas/4MOlyvcSWac0U6CmqAkSt9FLbS5i-sGE5OxnO0qLuFE.apk).

| Dato | Valor publicado por PC | Resultado independiente de Nube |
|---|---|---|
| Build | `39dec9ea-2021-4b86-865a-6c2043d858d1` | Identificado en el informe; ficha/API inaccesibles (403). |
| Estado/fin | FINISHED; 2026-10-15 09:02:07 UTC | Declarado, sin confirmación remota independiente. |
| gitCommitHash | `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba` | Su árbol existe y tiene producto idéntico a 839e2b3. Que sea la fuente del APK sigue declarado por PC. |
| Perfil/distribución | Configuración preview: internal, APK, bypass interno true | Verificado en eas.json idéntico. El perfil y entorno efectivos del build requieren la salida EAS; no se deducen del nombre o extensión. |
| HTTP/tipo | 200; application/octet-stream | El GET de Nube respondió 403 antes de descargar; no se confirmó el 200 de PC. |
| Tamaño/nombre | 131 948 267 bytes; application-39dec9ea-2021-4b86-865a-6c2043d858d1.apk | Declarado por PC; no se midió un APK completo. |
| SHA-256 | `69D81045B423F65C3FD2ACFB4D779FA083E2823EE8A39E833E829E4FE966A585` | Declarado; Nube no calculó esta huella. |
| ZIP/APK | 1 319 entradas, AndroidManifest.xml, classes.dex y 100 .so | Declarado; Nube no pudo abrir ni comprobar CRC, firma, paquete o bibliotecas del archivo remoto. |
| Producto/configuración | Núcleo 839e2b3, configuración de 4bbb616 | Verificado por comparación completa de árboles GitHub; sin cambios fuera de documentación hasta master consultado. |

Observaciones de acceso del 15 de octubre de 2026, 15:09:13 UTC (11:09:13 en America/La_Paz):

- GET de ficha expo.dev: HTTP 403.
- POST de consulta de solo lectura a api.expo.dev/graphql: HTTP 403, Cloudflare 1010 `browser_signature_banned`, respuesta retryable=false.
- GET del APK siguiendo redirecciones: HTTP 403. No se obtuvo un archivo APK completo ni SHA/ZIP independientes.
- El navegador conectado tampoco pudo abrir la ficha. GitHub no tiene check-runs ni estados individuales sobre 4bbb616 que aporten una confirmación alternativa de EAS; el agregado vacío «pending» no describe el estado del build.
- El entorno de nube tenía red unrestricted/enforced; no se solicitaron más permisos, no se cambió la identidad del cliente para eludir el bloqueo y no se repitieron las consultas rechazadas.

La corrección R1 del formulario, parser estricto, calendario, fail-closed/SecureStore, comprobación del motor y correcciones R7–R12 conservan sus blobs revisados; no se afirma que fallen de nuevo. El informe nuevo existe y su blob queda registrado. La aprobación del código sigue vigente; la verificación del artefacto y su funcionamiento en dispositivos permanece pendiente.

Las cifras de módulos exportados del informe son resultados publicados por PC; no se repitió su exportación ni se equiparan a comprobación de un APK. No se declara prueba física, auditoría externa final ni cierre total.
