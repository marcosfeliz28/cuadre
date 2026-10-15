# Módulo de respaldo (`src/domain/backup/`)

TypeScript puro: sin React Native, sin Expo, sin librerías de cifrado. El cifrado llega inyectado mediante `CryptoPort`. Se prueba solo con Jest en Node (`tests/backup.test.ts`).

## API pública (`import … from '@/src/domain/backup'`)

```ts
createBackup(snapshot: Snapshot, password: string, port: CryptoPort, nowIso: string,
             options?: { kdfIterations?: number }): Promise<string>        // texto JSON del archivo
readBackup(fileText: string, password: string, port: CryptoPort):
             Promise<{ snapshot: Snapshot; createdAt: string; originalSchemaVersion: number }>
peekBackupHeader(fileText: string): { formatVersion; schemaVersion; createdAt }   // sin contraseña
validateSnapshot(input: unknown): { ok; issues: ValidationIssue[]; truncated }
assertValidSnapshot(input: unknown): asserts input is Snapshot            // lanza SNAPSHOT_INVALID
previewSnapshot(snapshot: Snapshot): SnapshotPreview                      // conteos por libro + rango de fechas
migrateSnapshot(snapshot: unknown, registry?, target?): Snapshot
planRestore(current: Snapshot, incoming: Snapshot, mode: 'replace' | 'merge'): RestorePlan
applyRestorePlan(current: Snapshot, plan: RestorePlan): Snapshot          // referencia pura de lo que debe quedar
```

Todos los errores son `BackupError` con `code` estable y mensaje en español. Los mensajes e `issues` nunca contienen contraseñas, descripciones ni montos (solo tabla, posición y campo).

| code | cuándo |
|---|---|
| `CORRUPT_FILE` | texto no JSON, truncado, sobre mal formado, contenido descifrado ilegible |
| `WRONG_PASSWORD_OR_TAMPERED` | falla la autenticación GCM (contraseña incorrecta **o** datos alterados; no se distinguen a propósito) |
| `UNKNOWN_FORMAT` | JSON válido que no es un respaldo de Cuadre |
| `FUTURE_FORMAT_VERSION` / `FUTURE_SCHEMA_VERSION` | versión mayor a la soportada (única razón de rechazo por versión; `details.found/supported`) |
| `UNSUPPORTED_ALGORITHM` | el KDF o cifrado del archivo no coincide con el del puerto |
| `SNAPSHOT_INVALID` | falla `validateSnapshot` (se rechaza el archivo entero; `details.issues`) |
| `MIGRATION_FAILED` | falta un escalón de migración o una migración lanzó |
| `RESTORE_CONFLICT` | el plan produciría datos inconsistentes (p. ej. mismo id en Personal y Negocio) |
| `EMPTY_PASSWORD`, `INVALID_ARGUMENT`, `CRYPTO_FAILURE` | contraseña vacía, argumento inválido, fallo del puerto (sin filtrar su mensaje) |

## Formato del archivo (`formatVersion` 1)

```json
{
  "format": "cuadre-backup",
  "formatVersion": 1,
  "schemaVersion": 3,
  "kdf":    { "name": "PBKDF2-HMAC-SHA256", "iterations": 600000, "salt": "<base64, 16 bytes>" },
  "cipher": { "name": "AES-256-GCM", "iv": "<base64, 12 bytes>" },
  "data": "<base64( ciphertext || etiqueta GCM de 16 bytes )>",
  "createdAt": "2026-10-15T12:00:00.000Z"
}
```

- `format`, `formatVersion` y `schemaVersion` son legibles sin contraseña para dar mensajes claros (versión futura, archivo ajeno).
- **AAD (datos autenticados):** la cabecera completa se autentica como `UTF-8(JSON.stringify([format, formatVersion, schemaVersion, kdf.name, kdf.iterations, kdf.salt, cipher.name, cipher.iv, createdAt]))`. Cambiar cualquier campo de la cabecera invalida el archivo (evita degradar iteraciones o versión).
- Texto en claro (antes de cifrar): `JSON.stringify(snapshot)` en UTF-8.
- La contraseña se normaliza a Unicode NFC antes de pasarla al puerto (teclados iOS/Android distintos producen la misma clave).
- Iteraciones por defecto: **600 000** de PBKDF2-HMAC-SHA256 (recomendación vigente de la OWASP Password Storage Cheat Sheet para HMAC-SHA256, verificada el 2026-10-15). Se escribe en el archivo, así que subirlo en el futuro no rompe respaldos viejos. El puerto puede sugerir otro valor con `defaultIterations`. Al leer, se rechaza (archivo dañado) todo valor fuera de 1…10 000 000 para que un archivo hostil no bloquee el teléfono. `kdfIterations` mínimo al crear: 1000 (solo para pruebas).

## Snapshot

`{ schemaVersion: 7, ledgers, categories, transactions, importBatches, importRows, recurringRules, budgets, settings }` con los tipos de `src/domain/types.ts`. `settings` solo lleva `baseCurrency` y `locale`. Se excluyen a propósito `lockEnabled` (depende del dispositivo), `aiConsent` (el consentimiento no debe pasar en silencio a otro dispositivo; exigencia Apple 5.1.2), `lastBackupAt` y `schemaVersion` (los gestiona la app).

**Codex debe exportar** TODAS las filas, incluidos movimientos con `deletedAt` (tombstones). Los campos opcionales ausentes se omiten (no `null`; `undefined`). `validateSnapshot` es estricto: campos desconocidos, faltantes o con tipo incorrecto invalidan el archivo.

## Contrato exacto de `CryptoPort`

```ts
interface CryptoPort {
  readonly kdfName: string;            // 'PBKDF2-HMAC-SHA256'
  readonly cipherName: string;         // 'AES-256-GCM' (obligatorio; otro valor => UNSUPPORTED_ALGORITHM)
  readonly defaultIterations?: number; // opcional; si falta, 600000
  randomBytes(length: number): Promise<Uint8Array>;                 // CSPRNG del sistema
  deriveKey(p: { password: string; salt: Uint8Array; iterations: number; keyLength: number }): Promise<Uint8Array>;
  encrypt(p: { key: Uint8Array; iv: Uint8Array; aad: Uint8Array; plaintext: Uint8Array }): Promise<Uint8Array>;
  decrypt(p: { key: Uint8Array; iv: Uint8Array; aad: Uint8Array; ciphertext: Uint8Array }): Promise<Uint8Array>;
  toBase64(bytes: Uint8Array): string;   // base64 estándar con relleno '='
  fromBase64(text: string): Uint8Array;
}
```

Requisitos:

1. `deriveKey`: PBKDF2 con HMAC-SHA-256, `password` codificada en UTF-8, `keyLength` = 32 bytes. Debe ser nativo: PBKDF2 de 600 000 iteraciones en JS puro sería demasiado lento en el teléfono (no medido aquí; mídelo).
2. `encrypt`: AES-256-GCM, IV de 12 bytes, etiqueta de 16 bytes, `aad` autenticado. Devuelve `ciphertext || etiqueta` (etiqueta al final, 16 bytes).
3. `decrypt`: recibe `ciphertext || etiqueta`; **debe lanzar** si la etiqueta no verifica (el módulo traduce cualquier excepción a `WRONG_PASSWORD_OR_TAMPERED` sin leer su mensaje).
4. `randomBytes`: CSPRNG del sistema (nunca `Math.random`). El módulo lo usa para sal (16) e IV (12). Un IV nunca se reutiliza con la misma clave: cada respaldo usa sal e IV nuevos.
5. El módulo exige `TextEncoder`/`TextDecoder` globales (UTF-8). No verificado en Hermes de RN 0.86.3: Codex debe comprobar que existen en dispositivo o aportar un polyfill.
6. No registrar (log) contraseñas, claves ni texto en claro.

### Librería nativa sugerida (verificada el 2026-10-15, no de memoria)

**`react-native-quick-crypto`** (Margelo) para `deriveKey`, `encrypt`, `decrypt` y `randomBytes`:

- Su página de cobertura de API lista como implementados `pbkdf2`, `randomBytes`, `createCipheriv`/`createDecipheriv` con `setAAD`, `getAuthTag` y `setAuthTag`. La página no nombra explícitamente `aes-256-gcm`; **Codex debe confirmarlo con una prueba en dispositivo real** (ver abajo).
- Instalación en Expo: `npx expo install react-native-quick-crypto react-native-nitro-modules react-native-quick-base64`, añadir el plugin `react-native-quick-crypto` en `app.json` y reconstruir (`npx expo prebuild` + build de desarrollo). **No funciona en Expo Go** (el proyecto ya usa `expo-dev-client`, así que es compatible con el flujo actual).
- npm (consultado hoy): versión 1.1.8, publicada 2026-10-08; `peerDependencies`: `expo >=48`, `react-native *`, `react-native-nitro-modules >=0.31.2`, `react-native-quick-base64 >=3.0.0`. Última `react-native-nitro-modules` 0.37.1.
- **No verificado:** compatibilidad concreta con React Native 0.86.3 / Expo SDK 57 (los peer deps no la restringen, pero la documentación consultada no la declara). Codex debe comprobarla con un build real iOS y Android antes de dar la etapa por cerrada.

Por qué esta y no otra: `expo-crypto` (ya instalado, 57.0.4) ofrece `getRandomBytesAsync` y AES-GCM (`aesEncryptAsync`/`aesDecryptAsync`, con `additionalData`) pero, según su documentación y sus tipos, **no ofrece PBKDF2** ni otra derivación de clave por contraseña, así que no basta. Opción híbrida válida: `expo-crypto` para `randomBytes`/AES-GCM y `react-native-quick-crypto` solo para `pbkdf2`; la sugerencia es usar solo `react-native-quick-crypto` para tener una única superficie que probar. Si se prefiere no añadir dependencias nativas, la alternativa es un KDF nativo distinto (el puerto decide: cambiaría `kdfName` y habría que documentarlo; este módulo no lo impide).

**Prueba obligatoria en dispositivo** (Codex): (a) vector PBKDF2-HMAC-SHA256 con `password="password"`, `salt="salt"`, 1 iteración, 32 bytes → `120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b`; (b) ida y vuelta `createBackup`/`readBackup` con 600 000 iteraciones medido en un iPhone y un Android de gama baja (si tarda demasiado, mostrar progreso; no bajar de 600 000 sin decisión explícita); (c) un archivo creado en Node con el puerto de `tests/backup.test.ts` debe abrirse en el dispositivo y viceversa (compatibilidad cruzada de AAD y etiqueta).

## Restauración: cómo aplicar `RestorePlan`

`planRestore` no escribe nada. Ambas snapshots deben estar en el esquema actual (`readBackup` ya migra y valida; la `current` se arma exportando la base). Aplica el plan dentro de **una** transacción SQLite:

1. Eliminar (`delete`) en orden hijos → padres: transacciones, filas de importación, presupuestos, reglas, lotes, categorías, libros.
2. Insertar (`insert`) en orden padres → hijos: libros, categorías, lotes, reglas, luego transacciones, filas de importación y presupuestos.
3. Actualizar (`update`): sustituir la fila completa por el id dado.
4. Ajustes: escribir solo las claves de `plan.settings.set`.
5. Si algo falla, `ROLLBACK`. Alternativa equivalente: aplicar `applyRestorePlan(current, plan)` y escribir esa snapshot completa.

Reglas de fusión:

- **Movimientos**: coincidencia por `id`; si no, por `(ledgerId, rowHash)`; si no, por `(ledgerId, recurringId, recurringMonth)`; siempre uno a uno (1 actual + 2 entrantes con el mismo hash = 1 inserción). Conflicto: gana el `updatedAt` más reciente (comparado como instante); en empate gana el borrado, y si no hay borrado se conserva el actual. `deletedAt` viaja como tombstone: se inserta aunque el movimiento no exista y un tombstone más reciente nunca se resucita con un respaldo viejo. Solo una edición estrictamente más reciente anula un borrado.
- **Categorías, lotes, reglas recurrentes, presupuestos, filas de importación, libros**: no tienen `updatedAt`; ante el mismo id o clave natural se **conserva la fila actual**. Claves naturales: categoría `(libro, flujo, nombre)`, lote `(libro, contentHash)`, regla = contenido idéntico, presupuesto `(libro, categoría)`, fila `(lote, rowIndex)`. Las referencias de los movimientos entrantes se redirigen a la fila existente (`stats.remapped*`).
- **Personal y Negocio nunca se mezclan**: las claves siempre incluyen el libro; un mismo id en libros distintos lanza `RESTORE_CONFLICT`.
- Red de seguridad: el plan se aplica en memoria y el resultado debe pasar `validateSnapshot` (claves únicas de SQLite, referencias, libros); si no, `RESTORE_CONFLICT`.
- `replace`: el resultado es exactamente el respaldo (se eliminan las filas que no están en él).
- `stats`: conteos `insert/update/keep/delete` por tabla y por libro, más detalle de movimientos (coincidencias por id/rowHash/recurrente, conflictos ganados, tombstones).

## Migraciones de snapshot

`SNAPSHOT_MIGRATIONS` es el registro real: v1→v2 (añade las tablas vacías de importación, reglas, presupuestos y ajustes) y v2→v3 (solo índices; los datos no cambian) v3→v7 (índices y triggers de la base: los datos no cambian y NINGUNA migración descarta filas ni tombstones). La validación solo rechaza dos o más movimientos VIVOS con la misma `(recurringId, recurringMonth)`; una fila viva más borrados con esa clave es un estado legado válido que SQLite conserva. **Aviso de integración (Etapa de respaldo):** los triggers de la base rechazan insertar una fila cuya pareja ya existe; al restaurar un respaldo con una pareja legada, la aplicación debe aplicar el plan dentro de una transacción preservando ambas filas (p. ej. insertar el borrado y el vivo sin el trigger de reserva o con la pareja ya presente) y probarlo contra SQLite real. Cuando una migración SQL cambie la forma de los datos: subir `SNAPSHOT_SCHEMA_VERSION` (una prueba exige que coincida con `LATEST_SCHEMA_VERSION`), añadir el escalón vN→vN+1 y su prueba. Las pruebas usan un registro sintético v2→v3 marcado como `EJEMPLO-SINTETICO`.

## Lo que NO cubre

- Cifrado real, almacenamiento seguro, hoja de compartir, selector de archivos, recordatorio de 14 días, `lastBackupAt` (todo es de la app / Codex).
- Aplicar el plan a SQLite y la transacción (Codex); leer la base para armar la `Snapshot`.
- Exportación a Excel (.xlsx) de la Etapa 5.
- Medir o limitar el tiempo de PBKDF2 en dispositivos; límite de tamaño de archivo (un archivo enorme se parsea completo en memoria).
- Respaldo parcial o incremental; fusión de cambios en categorías/presupuestos/reglas por campo (gana la fila actual).
- Recuperación de una contraseña olvidada: no existe por diseño.
- `batchId` y `recurringId` de movimientos no se exigen como referencias (la base no tiene clave foránea sobre ellos); si apuntan a un lote o regla inexistente se conservan tal cual.
- El resultado de `planRestore` depende de que `current` sea exactamente el estado actual de la base en el momento de aplicar; si cambia entre planificar y aplicar, vuelve a planificar dentro de la misma transacción.
