# REVISIÓN INDEPENDIENTE — Etapa 1 final

Fecha: 15 de octubre de 2026. Revisor: ChatGPT Nube. Repositorio privado: `marcosfeliz28/cuadre`.

## Versión exacta y alcance

| Evidencia | Identidad evaluada |
|---|---|
| Entrega en `master`, antes de esta revisión | `07e63a91d32b51d04c38b01f1cc0ea94b7046e86` |
| Código declarado para el APK candidato | `1eff60fbecdba4ff0a5411c6eb9862ddc4142763` |
| Base de la revisión independiente anterior | `a3f27744f5a6c37bec5518004aee2502b01eac12` |
| Blob de `docs/informes/INFORME_ETAPA_1.md` | `17290bae3c93b96dff4bcd324687ce05f088d9e0` |
| Blob de `docs/revisiones/REVISION_CLAUDE_ETAPA_1.md` | `31bf578b7758aa2700c372e72673121deb713edf` |
| Blob de la revisión preliminar de `claude/integration-v2` | `8eba697c776fa1f1d59d71cea1fe1e4cdb6d091a` |

Se examinó el diff completo `a3f2774..07e63a9`: 13 commits, 34 archivos, 1,190 inserciones y 186 eliminaciones. Incluye dominio, persistencia, contextos, interfaz, configuración, pruebas y documentación. También se inspeccionó la implementación instalada de las dependencias nativas relevantes. Fuente de verdad: `AGENTS.md`, `docs/GUIA.md`, `docs/SISTEMA.md` y `docs/DECISIONES_V3_2.md`.

**`1eff60f..07e63a9` solo cambia** `docs/informes/INFORME_ETAPA_1.md` y `docs/revisiones/ramas/REVISION_PRELIMINAR_CLAUDE_INTEGRATION_V2.md`. El código de aplicación y la configuración examinados son idénticos a los del commit candidato indicado. Esta comparación verifica fuentes; no acredita qué binario produjo EAS.

La [revisión inicial](https://github.com/marcosfeliz28/cuadre/blob/66ab0146a7175ae710047ef65c723aef4e1b76cb/docs/revisiones/REVISION_ETAPA_1.md) permanece en el historial. Se conservan R1–R6 y se añaden R7–R11. El commit del revisor contiene este documento y dos reproducciones bajo `docs/revisiones/evidencias/`; no modifica la aplicación ni fusiona ramas de Claude.

## 1. Veredicto

**RECHAZAR la aprobación de la Etapa 1 en esta versión.**

Las 81 pruebas, TypeScript, Expo Doctor y el empaquetado Android/iOS pasan independientemente en nube. Las correcciones monetarias y el bloqueo inicial están comprobados en el nivel indicado abajo. Sin embargo, las conexiones exclusivas sin clave introducen un fallo crítico de persistencia. Siguen una carrera entre escrituras y selección de libro, y una restricción que impide consultar Negocio en distribución. La migración v4 tampoco contempla un estado válido de v3.

No se aprueba el APK ni se autoriza avanzar de etapa. Las pruebas físicas y TestFlight continúan pendientes. Ninguna rama `claude/*` queda aprobada mediante este documento.

## 2. Hallazgos por severidad

### R7 — CRÍTICO — Las transacciones exclusivas abren una conexión sin clave SQLCipher

**Referencias del candidato:** [database.ts:46](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/data/database.ts#L46), [database.ts:63](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/data/database.ts#L63), [repository.ts:123](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/data/repository.ts#L123).

`PRAGMA key` y `PRAGMA foreign_keys=ON` se aplican a `db`. Las migraciones y `upsertTransaction` llaman a `withExclusiveTransactionAsync` y ejecutan consultas en `txn`, sin inicializar esa conexión.

En **`expo-sqlite@57.0.4`**, instalado desde el lockfile, `src/SQLiteDatabase.ts:175` llama a `Transaction.createAsync`. En la línea 787 este crea `NativeDatabase` con **`useNewConnection:true`**. Los constructores Android e iOS abren otra conexión; `initDb` solo configura el listener de cambios. No copian la clave ni las claves foráneas. SQLCipher necesita la clave en cada conexión.

**Reproducción independiente:** se compiló en Linux el `vendor/sqlcipher/sqlite3.c` de esa misma dependencia con OpenSSL y las opciones de cifrado del SDK. Se creó una base sintética cifrada en WAL y una segunda conexión. Salida real:

```text
cipher_version=4.7.0 community
new_connection_without_key: rc=26, error=file is not a database
new_connection_with_key: CREATE TABLE succeeded
foreign_keys=1
foreign_keys=0
```

La base revisada anteriormente usaba `withTransactionAsync` sobre `db` para migrar. Con el código actual, una instalación nueva alcanza la primera migración con una conexión que no puede leer la base cifrada; una base ya migrada encuentra el mismo problema al guardar mediante el upsert exclusivo. Las últimas líneas demuestran además que las claves foráneas no se heredan.

**Límite de evidencia:** reproducción en el motor C incluido por Expo y comprobación del recorrido JS/Android/iOS. No se ejecutó el APK en teléfono ni se observó pérdida de datos de usuarios.

**Corrección requerida:** garantizar clave y restricciones en todas las conexiones que ejecuten SQL, manteniendo atomicidad y serialización. Inicializar antes del primer acceso a páginas de la nueva conexión; no basta comprobarlo después de iniciar la transacción del helper. Probar instalación nueva, actualización, guardado y reapertura con SQLCipher y el comportamiento real de conexiones de Expo. No quitar el cifrado ni sustituirlo por memoria.

**Hueco de las 81 pruebas:** `tests/database.test.ts` devuelve versión 4 y evita migraciones; su método exclusivo es un mock sin implementación. `tests/repository.test.ts` implementa la transacción exclusiva con `BEGIN IMMEDIATE` en **la misma conexión** de SQLite estándar. Valida reglas SQL, pero no la apertura de conexiones del SDK.

### R8 — ALTO — Una escritura antigua puede refrescar el libro anterior tras cambiar la selección

**Referencias:** [AppDataContext.tsx:63](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/context/AppDataContext.tsx#L63), [AppDataContext.tsx:109](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/context/AppDataContext.tsx#L109).

El contador descarta lecturas iniciadas antes que otra lectura. Pero las mutaciones capturan el `refresh` de su render. Una escritura iniciada en Personal puede terminar después de seleccionar Negocio e iniciar entonces un **nuevo** refresh de Personal. Obtiene la secuencia más reciente y sobrescribe categorías y movimientos aunque `activeLedgerId` siga siendo Negocio. El mismo patrón afecta al mes y a borrar, restaurar o gestionar categorías.

**Reproducción independiente:** se montó el `AppDataProvider` original con React 19.2.3 y `react-test-renderer`, controlando promesas de repositorios. Se pausó un guardado en Personal, se cambió a Negocio y se completó su lectura; después terminó el guardado anterior:

```text
race_before_old_write_finishes: {"activeLedger":"business","visibleRows":["business"]}
race_after_old_write_finishes: {"activeLedger":"business","visibleRows":["personal"],"categories":["personal"]}
```

Se confirma un contexto inconsistente. No se demuestra una escritura cruzada en SQLite ni una suma conjunta: los agregadores conservan su filtro por libro y pueden mostrar totales vacíos mientras las categorías pertenecen a otra selección.

**Corrección requerida:** vincular respuestas a la selección vigente de libro/mes, incluidas recargas iniciadas por mutaciones antiguas. Invalidar trabajos obsoletos o refrescar la selección actual mediante una referencia vigente. Añadir pruebas de promesas controladas para guardado, borrado/deshacer y cambios de selección. El sembrado una sola vez por montaje sí está corregido.

### R9 — ALTO — El perfil preview bloquea la consulta del historial de Negocio

**Referencias:** [entitlements.ts:28](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/domain/entitlements.ts#L28), [HomeScreen.tsx:91](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/features/home/HomeScreen.tsx#L91), [eas.json](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/eas.json).

Limitar el desbloqueo Pro a `__DEV__` evita un bypass permanente en producción. Pero el selector de Negocio conserva `disabled={!isFeatureEnabled('businessLedger')}`. No recibe un plan y usa `FREE`. El perfil `preview` genera un APK interno sin `developmentClient:true`; en distribución `__DEV__` es falso. Se deshabilita la única entrada al libro, incluido cualquier historial existente. Tampoco permite realizar la prueba de ambos libros descrita para ese APK.

Se ejecutó la función original con `__DEV__=false` y se contrastó la condición del selector:

```text
release_business_selector_disabled: true
```

**Corrección requerida:** mantener accesibles los datos guardados con FREE y separar el permiso de crear con funciones Pro del permiso de consultar historial. Preparar una forma explícita de probar ambos libros en el candidato interno, conservando cerrado el bypass en tienda. No hace falta adelantar compras reales. Cubrir historial existente y configuración de distribución; la regla 7 de `AGENTS.md` prohíbe ocultar datos al vencer Pro.

### R10 — MEDIO — La migración v3→v4 falla ante duplicados permitidos por v3

**Referencia:** [migrations.ts:138](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/data/migrations.ts#L138).

En v3 es válido tener una fila recurrente borrada y otra activa con el mismo `(recurring_id, recurring_month)`. V4 sustituye el índice parcial por uno que incluye borrados, sin tratar ese estado.

**Reproducción en `node:sqlite`:** se aplicaron v1–v3, se insertaron las dos filas válidas y se intentó v4 dentro de una transacción:

```text
v3_valid_fixture: 2 rows, same recurrence/month, one soft deleted
v3_to_v4: UNIQUE constraint failed: transactions.recurring_id, transactions.recurring_month
migration_rollback: both rows preserved, v4 not applied
```

La transacción revierte sin borrar filas; bloquea la actualización. Las pruebas actuales parten de base vacía y comprueban restricciones posteriores. Es un caso condicionado: recurrentes todavía no tiene pantallas integradas y no se afirma que un usuario real tenga esas filas.

**Corrección requerida:** definir una actualización que preserve el historial y trate los datos antes admitidos. Probar base vacía, v3 poblada, colisiones con borrados y rollback. No borrar movimientos silenciosamente para hacer pasar el índice. Los triggers nuevos sí restringen escrituras futuras con mes inválido o pareja regla/mes incompleta.

### R11 — MEDIO — Settings anuncia esquema 3 en una base nueva v4

**Referencia:** [futureRepositories.ts:73](https://github.com/marcosfeliz28/cuadre/blob/1eff60fbecdba4ff0a5411c6eb9862ddc4142763/src/data/futureRepositories.ts#L73).

`readAppSettings` devuelve `schemaVersion:3` si no hay ajuste persistido, aunque `LATEST_SCHEMA_VERSION` y las migraciones son 4. Migrar no escribe ese ajuste. Ajustes muestra otro texto fijo que dice v4.

**Comprobación:** lectura del repositorio y migraciones. Este API todavía no gobierna una restauración implementada; el impacto actual es el contrato de Settings preparado para etapas futuras.

**Corrección requerida:** obtener la versión efectiva de una fuente única coherente con las migraciones. Probar lectura sobre base nueva y actualizada antes de usarla en respaldo/restauración.

## 3. Estado de las correcciones anteriores y de la auditoría de Claude

| Corrección | Resultado independiente |
|---|---|
| R1: tasa al editar USD | Corregida en dominio y recorrido de formato/parser: US$10 × 60 conserva 60,000 centavos DOP. Pasan ida/vuelta con seis decimales. Edición completa en teléfono pendiente. |
| R2: negativos o texto mezclado | Corregida: parseo estricto y pruebas de rechazo pasan. Reembolsos siguen usando `isRefund`. |
| R3: bloqueo inicial | Corregida en simulación React: carga pendiente, error de SecureStore y cancelación no montan hijos. Autenticación correcta los monta; salir los desmonta; volver a activo no los descubre. No prueba sensores físicos. |
| R4: informe ausente | Resuelto; documento presente e identificado por blob SHA. Evidencia de build y pruebas físicas se distingue de la ejecutada aquí. |
| R5: calendario | Corregida antes de guardar y agregar; pasan fechas imposibles y bisiestos. El CHECK SQL original sigue siendo de formato y no sustituye al dominio. |
| R6: capacidad de cifrado | Ahora consulta `cipher_version` y bloquea si falta. Cierra la omisión de código anterior; no cierra R7 ni acredita el APK instalado. |
| Clave ausente, formato y reintento | Nueva clave en memoria hasta validar apertura; formato 64 hex; rechazo invalida promesa; se cierra conexión ante error. Pasan mocks de no sobrescritura/reintento. SecureStore y bases de dispositivo pendientes. |
| Código del dispositivo | Eliminado requisito previo de biometría; `disableDeviceFallback:false`. SDK Android incluye `DEVICE_CREDENTIAL`; iOS usa `deviceOwnerAuthentication`. Simulación confirma opciones enviadas; PIN/biometría físicos pendientes. |
| Carreras y sembrado | Sembrado una vez por montaje y secuencias presentes; corrección incompleta por R8. |
| Repositorios | Pruebas SQLite estándar confirman prohibición de cambiar de libro, archivo/borrado acotados y edición conservando categoría archivada. Atomicidad en motor cifrado bloqueada por R7. |
| Migración v4 | Pasan restricciones en base nueva, mes inválido, reserva tras borrado y restauración. Actualización v3 poblada falla según R10. |
| Límite de tasa | Parser y conversión directa admiten hasta 1,000 DOP/USD y rechazan 1,000.000001 y 5,850. Conversión/redondeo usan enteros/BigInt. |
| Errores de interfaz | Borrar, deshacer y archivar manejan rechazos con error visible por inspección. QA físico pendiente. |
| Publicación | Configuración/introspección verificadas abajo. El desbloqueo Pro deja R9 abierto; identidad del publicador aún pendiente. |

**Claude:** se leyó la auditoría original `docs/AUDITORIA_ETAPA_1.md` en `29ce288d612c5b87ea76f8b780be68a61c090d6a`, además de las dos revisiones solicitadas. Merge-base con esta entrega: `4b286d0d95dc94ea7be8a83f808d9b702dc30bac`.

Se contrastó `src/domain/parser/amounts.ts`: utiliza `convertToBaseMinor(mantissa, factor * RATE_SCALE)`. Un factor de un millón supera el máximo de tasa actual; mil coincide con el máximo y no falla solo por ese límite. Se confirma el bloqueo de integración descrito en la revisión preliminar. El comentario de recurrentes tampoco refleja la reserva de borrados de v4.

Las **974 pruebas y un todo** son la ejecución declarada por PC sobre esa rama antigua, no las 81 ejecutadas aquí sobre `master`. Esta auditoría no sustituye la revisión completa de los cinco módulos ni aprueba ramas individuales. Siguen exigiéndose cabecera/base por SHA, diff íntegro y salida real de pruebas/typecheck sobre la versión a integrar. No se fusionó ninguna rama Claude.

## 4. Evidencia ejecutada por ChatGPT Nube

Entorno Linux, Node `v24.19.0`, npm `11.9.0`; checkout separado fijado en `07e63a9`. `npm ci --ignore-scripts --no-audit --no-fund` completó 859 paquetes, sin cambiar el lockfile. Se preservó el proxy del entorno.

| Comando | Resultado real |
|---|---|
| `git diff --check a3f27744f5a6c37bec5518004aee2502b01eac12 07e63a91d32b51d04c38b01f1cc0ea94b7046e86` | Exit 0 |
| `npm test -- --runInBand` | Exit 0; seis suites, 81 pruebas |
| `npm run typecheck` | Exit 0; sin errores |
| `NODE_USE_ENV_PROXY=1 npx expo-doctor` | Exit 0; 21/21 |
| `NODE_USE_ENV_PROXY=1 CI=1 npx expo export --platform all --output-dir /workspace/cuadre-audit-evidence/export` | Exit 0; Android e iOS |
| `NODE_USE_ENV_PROXY=1 npx expo config --type introspect --json` | Exit 0; configuración generada contrastada |
| `npm audit --omit=dev --json` | 41 avisos: 26 altos y 15 moderados, ninguno crítico; sin actualizaciones automáticas |
| Reproducciones adicionales | R7 en motor C; R8 y bloqueo en React; R9 en función original con `__DEV__=false`; R10 en SQLite real. Adicionales a las 81 pruebas. |

Salida real de Jest:

```text
PASS tests/aggregates.test.ts
PASS tests/repository.test.ts
PASS tests/migrations.test.ts
PASS tests/database.test.ts
PASS tests/money.test.ts
PASS tests/architecture.test.ts

Test Suites: 6 passed, 6 total
Tests:       81 passed, 81 total
Snapshots:   0 total
Time:        1.604 s
Ran all test suites.
```

Expo Doctor:

```text
Running 21 checks on your project...
21/21 checks passed. No issues detected!
```

El primer intento sin `NODE_USE_ENV_PROXY=1` obtuvo 19/21 por fallos de conexión a Expo y React Native Directory. Se repitió habilitando el proxy de Node, sin cambiar código.

Líneas relevantes del empaquetado:

```text
Android Bundled 15784ms node_modules/expo-router/entry.js (1702 modules)
iOS Bundled 22483ms node_modules/expo-router/entry.js (1581 modules)
_expo/static/js/android/entry-88f8950bfcd84d8687ce08932a970b92.hbc (3.6MB)
_expo/static/js/ios/entry-b57f8e352d9451daff5b95aed54cc85f.hbc (3.4MB)
Exported: /workspace/cuadre-audit-evidence/export
```

**Configuración:** solo Android/iOS; plugin SQLCipher activo; propietario Expo `marcosfeliz28`; proyecto `c54d392d-de0b-4b28-a32c-30bc161f7a95`; identificadores `com.marcosfeliz.cuadre`. La introspección generó `android:allowBackup="false"` e `ITSAppUsesNonExemptEncryption=false`. No se inspeccionó el manifiesto del APK. Esto verifica configuración técnica, no certifica cumplimiento de exportación o aceptación por tiendas. `preview` es APK interno; `production` incrementa versión remota. Licencia propietaria intacta, `UNLICENSED` y `private:true`.

**EAS:** el informe declara build `04b1400a-2c5a-4ad5-8a16-6bbe539a0b8b`, fuente `1eff60f`, FINISHED a las 07:39:37 UTC. La consulta de metadatos y la petición al enlace APK devolvieron **HTTP 403** desde nube. No se descargó el binario ni se verificaron hash, firma, commit incorporado o ejecución. No se interpreta el 403 como prueba de enlace caducado. FINISHED y la procedencia del binario siguen siendo evidencia declarada por PC.

**Observaciones para etapas posteriores:** clasificar avisos de dependencias y preparar actualizaciones compatibles antes de tienda; el número de avisos no demuestra explotación. La UI conserva colores claros fijos pese a `userInterfaceStyle:"automatic"`; modo oscuro/letra grande no están aprobados. Al integrar importaciones/recurrentes, conservar sus enlaces al editar: `AppDataContext.saveTransaction` omite `batchId`, `recurringId`, `recurringMonth` y `rowHash`, mientras el nuevo upsert actualiza esos campos. Esos flujos aún no están disponibles; no se afirma pérdida de enlaces de usuarios de esta etapa.

### Reproducciones conservadas para PC

Fuera de la aplicación y de sus suites:

- [reproduce.cjs](evidencias/etapa-1-1eff60f/reproduce.cjs): ejecuta código original de migraciones, permisos, AppData y Security con dependencias controladas; solo usa datos sintéticos.
- [sqlcipher-connections.c](evidencias/etapa-1-1eff60f/sqlcipher-connections.c): base cifrada sintética, dos conexiones y comprobación de restricciones.

Ejecutar desde un checkout con código `1eff60f`/`07e63a9` y dependencias instaladas. El script JS acepta como primer argumento la ruta de ese checkout. Sus assertions confirman fallos de esta versión y deberán revisarse al corregirlos:

```bash
node docs/revisiones/evidencias/etapa-1-1eff60f/reproduce.cjs
review_tmp="$(mktemp -d)"
cc -O1 -D_GNU_SOURCE -include stdint.h \
  -DSQLITE_HAS_CODEC=1 -DSQLITE_TEMP_STORE=2 -DSQLCIPHER_CRYPTO_OPENSSL \
  -DSQLITE_EXTRA_INIT=sqlcipher_extra_init \
  -DSQLITE_EXTRA_SHUTDOWN=sqlcipher_extra_shutdown \
  -I node_modules/expo-sqlite/vendor/sqlcipher \
  docs/revisiones/evidencias/etapa-1-1eff60f/sqlcipher-connections.c \
  node_modules/expo-sqlite/vendor/sqlcipher/sqlite3.c \
  -lcrypto -lpthread -ldl -lm -o "$review_tmp/connections"
"$review_tmp/connections" "$review_tmp/synthetic.db"
```

Compilar requiere C/OpenSSL de desarrollo en Linux; no genera APK. SHA-256 del motor C utilizado: `8fdf08e15777a45386fe4b2fc7604f125eb9ec57d0aaa8bde11ec8d8115ed915`.

Salida adicional del script JS:

```text
security_initial_pending_and_read_error: children not mounted
security_cancelled_auth: children not mounted
security_success_then_background_and_return: children unmounted until new auth
REPRODUCTIONS_CONFIRMED
```

React emite su aviso de deprecación de `react-test-renderer`; no fallaron assertions. Simular SecureStore, autenticación y repositorios no acredita los servicios físicos.

## 5. Instrucciones para Codex PC

1. Sincronizar `origin/master` conservando el trabajo local. Mantener Etapa 1 y no fusionar ramas Claude de etapas futuras.
2. Corregir R7 primero: apertura cifrada nueva, migraciones, CRUD y reapertura con todas las conexiones inicializadas. Probar clave incorrecta/motor sin cifrado. Mantener serialización, claves foráneas y errores visibles.
3. Corregir R8 con escritura pendiente seguida de cambio de libro/mes. El contador actual no basta.
4. Corregir R9: historial Negocio accesible con FREE y candidato interno que permita probar ambos libros, sin bypass permanente en tienda.
5. Resolver R10/R11 con actualización poblada y Settings coherente, conservando historial ante colisiones.
6. Ejecutar pruebas, typecheck y Expo Doctor con nuevas regresiones y comprobación nativa. Si se cambia `money.ts` o `types.ts`, avisar antes a Marcos según `AGENTS.md`.
7. Publicar implementación e informe actualizados con SHA exacto y salidas completas. Generar otro APK desde ese commit; el candidato declarado de `1eff60f` queda rechazado para aprobación de etapa.
8. Solicitar nueva revisión independiente. Las correcciones anteriores aceptadas no transfieren aprobación global a versiones posteriores.

## 6. Preguntas para Marcos

Ninguna decisión de Marcos es necesaria para corregir estos fallos. Antes de tienda habrá que confirmar publicador/identificador y disponer del acceso Apple para TestFlight. No se solicita autenticación nueva para esta auditoría.

## 7. Pruebas físicas pendientes — Android e iPhone

**NO REALIZADAS por ChatGPT Nube.** Deben identificar build, commit y dispositivo del nuevo candidato corregido:

- Instalación limpia: crear v4 con SQLCipher, guardar, cerrar completamente y reabrir. Actualizar también una instalación con datos anteriores.
- En un entorno sin datos personales: rechazar clave incorrecta/ausente y motor sin cifrado; verificar que SQLite estándar no puede leer la base cifrada. Validar SecureStore y restauración/backup, especialmente iOS y claves THIS_DEVICE_ONLY.
- US$10 a tasa 60: editar descripción/categoría conservando US$10, tasa 60 y RD$600. Reembolso, borrar/deshacer y rechazos de negativos, texto mezclado, fechas imposibles y tasas fuera de rango.
- Modo avión, persistencia, balances separados y cambios rápidos de libro/mes durante operaciones; selección y datos deben coincidir.
- Historial de Negocio con FREE, restricciones de creación Pro separadas y ambos libros disponibles para pruebas en el candidato interno.
- Bloqueo con PIN sin biometría inscrita, Face ID/huella, cancelación y errores: abrir/salir/volver sin revelar contenido antes de autenticar. Comprobar la imagen del selector de aplicaciones.
- Letra grande, modo oscuro, navegación y errores en dispositivos reales.
- Completar los casos aplicables en iPhone con build firmado/TestFlight; Metro iOS no sustituye esa entrega.

El cierre requiere otra revisión del código corregido y evidencia física diferenciada. Esta auditoría no declara realizadas esas pruebas de aceptación.
