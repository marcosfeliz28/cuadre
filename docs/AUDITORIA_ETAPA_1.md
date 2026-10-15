# Auditoría independiente de la Etapa 1 (commit 486a044)

Realizada por Claude, solo lectura, con `npx jest` y `npx tsc` ejecutados (42 pruebas del proyecto en verde; tsc sin errores). Expo Doctor no se pudo correr (requiere red). Falta `docs/informes/INFORME_ETAPA_1.md`, que exige AGENTS.md.

## Estado de cada hallazgo (actualizado contra `origin/master` 4b286d0)
Codex y el revisor de ChatGPT nube encontraron y corrigieron de forma independiente varios hallazgos (commit e6eb0ce). La versión de `money.ts` y `date.ts` de `master` es la que manda; esta rama NO la modifica.

| Nº | Hallazgo | Estado |
|---|---|---|
| 1 | Tasa USD ×10.000 al editar | CORREGIDO en master (`rateToMicros` propio y `formatRateMicros`) |
| 2 | Base sin cifrar sin error | CORREGIDO en master (`PRAGMA cipher_version`). Falta validar el formato de la clave. |
| 3 | Pérdida de datos por clave regenerada | ABIERTO |
| 4 | Bloqueo falla abierto | CORREGIDO en master |
| 5 | Atrapado sin salida / exige biometría inscrita | ABIERTO (se añadió `authenticate().catch`, pero sigue exigiendo biometría inscrita) |
| 6 | Fechas imposibles | CORREGIDO en master (`assertAccountingDate`) |
| 7 | Parser de montos aceptaba basura | CORREGIDO en master; confirmado con `tests/money-strict.test.ts` |
| 8–11 | Carrera de lecturas, upsert, excepciones sin capturar, índice único de recurrentes | ABIERTOS |
| 12 | `ITSAppUsesNonExemptEncryption`; id provisional | ABIERTO |
| 13 | `DEVELOPMENT_UNLOCK_PRO = true` | ABIERTO (recordatorio previo a publicar) |
| Nuevo | `rateToMicros` no tiene tope superior: "5850" (un error de tecleo de 58.50) se acepta como tasa de 5850 DOP por USD | ABIERTO (`test.todo` en `tests/money-strict.test.ts`) |

Aportes de esta rama: `tests/money-strict.test.ts` (57 casos de rechazo y aceptación del parser de montos, de la tasa y de fechas) y la corrección en el módulo de recibos para "1,200,50" del OCR.

## CRÍTICO
1. **Editar un movimiento USD multiplica la tasa por 10.000.** `TransactionModal.tsx:39` rellena la tasa con `toFixed(4)` ("58.5000") y `rateToMicros` leía el sufijo de 4 dígitos como separador de miles: 100 USD pasaban a 58,5 millones DOP. CORREGIDO en `money.ts` (`rateToMicros` propio: hasta 6 decimales, un solo separador decimal, rango 0 a 1000). Prueba de ida y vuelta en `tests/money-strict.test.ts`.
2. **Fallo silencioso a base sin cifrar.** `src/data/database.ts:55` hace `PRAGMA key` y nunca comprueba que SQLCipher esté activo; sin SQLCipher el PRAGMA se ignora y la base queda en claro. Corrección: tras la clave, `PRAGMA cipher_version` debe devolver un valor; si no, lanzar error y bloquear. Validar la clave con `/^[0-9a-f]{64}$/`.

## ALTO
3. **Pérdida permanente de datos.** `database.ts:12-20` genera y guarda una clave nueva si `getItemAsync` devuelve null sin comprobar si ya existe la base. Si el archivo `cuadre.db` viaja en una copia de iCloud/iTunes a otro teléfono (la clave es THIS_DEVICE_ONLY) o el almacén se reinicia, la app sobrescribe la clave y la base queda ilegible. Corrección: generar la clave en memoria, abrir y migrar, y guardarla solo si la base es nueva; si existe base y falta clave, error específico con opción explícita de reiniciar; excluir la base del respaldo de iOS o documentar el límite. `getDatabase` (l.65) cachea la promesa rechazada y no permite reintento.
4. **El bloqueo falla abierto.** `SecurityContext.tsx:25-29`: si la lectura rechaza o el valor es null, `locked` queda en false. Corrección: ante error, tratar como bloqueado.
5. **Atrapado sin salida.** `SecurityContext.tsx:52-56` exige biometría inscrita, así que un teléfono solo con código no puede activar el bloqueo; si luego se quita la biometría o el código, `authenticate` (l.39) falla y no hay forma de entrar. Capturar excepciones y ofrecer alternativa de código del dispositivo.

## MEDIO
6. **Fechas imposibles.** `TransactionModal.tsx:51` y `migrations.ts:40` solo validan el patrón: "2026-02-31" se guarda y no aparece en ningún mes. Usar `isValidAccountingDate` (en `src/domain/date.ts`, rama `claude/fix-money`).
7. **Parser de montos aceptaba basura** ("12abc", "-5", "1e5", "12..5"). CORREGIDO en `money.ts` (regex estricta, agrupación consistente). Nota de compatibilidad: el módulo de recibos corrige "1,200,50" del OCR antes de llamar al parser (ya ajustado en esta rama).
8. **Carrera de lecturas.** `AppDataContext.tsx:61-78`: `refresh` no descarta respuestas viejas; al cambiar rápido de libro o mes puede mostrarse el libro anterior. Usar un contador de secuencia. `seedInitialData` se ejecuta en cada cambio (l.85).
9. **`upsertTransaction`** (`repository.ts:116-143`): `ON CONFLICT` no actualiza `ledger_id` pero valida la categoría contra `item.ledgerId`; la comprobación y el insert no están en una transacción; editar con categoría archivada falla con un mensaje engañoso. `setTransactionDeleted` y `setCategoryArchived` no filtran por ledgerId.
10. **Excepciones sin capturar** en `app/category/[id].tsx:25-29` y `app/settings.tsx:61`; los errores de SQLite se muestran crudos.
11. **Índice único de recurrentes** con `WHERE deleted_at IS NULL` (`migrations.ts:126-128`): eliminar, regenerar y "Deshacer" lanza violación de unicidad sin manejar; `recurring_month` sin CHECK.
12. **app.json:** falta `ITSAppUsesNonExemptEncryption`; el bundle id es provisional (DECISIONES nº 10); Ajustes muestra al usuario "Identificador provisional".
13. **`DEVELOPMENT_UNLOCK_PRO = true`** fijo en `entitlements.ts:28`; debe quedar en false antes de publicar.

## BAJO
- `aggregates.ts:53` descarta en silencio movimientos con categoría desconocida (ocultaría dinero).
- Categoría con reembolsos mayores que sus gastos queda negativa; la dona la corta a 0 y no cuadra con el total.
- Falta tasa sugerida o la última usada (lo pide la GUIA); sin límite de longitud en descripción ni nombre de categoría.
- Textos de validación del modal fijos en español, fuera de `t()`.
- Código sin uso: `src/data/futureRepositories.ts`. `react-dom` y `react-native-web` instalados aunque `platforms` es solo ios y android.
- `.claude/` (worktrees de Claude) no estaba en `.gitignore` y Jest lo recorría (39 suites). Corregido en esta rama.

## Pruebas: huecos
`architecture.test.ts` solo busca texto en el SQL y `can()` replica la tabla; `migrations.test.ts` usa SQLite plano, no SQLCipher. No cubren: `repository.ts`, `database.ts` (clave, apertura, fallo), claves foráneas, aislamiento entre libros en SQL, reembolsos en `monthlySummary`, USD con redondeo ni el límite máximo.

## No verificado (requiere teléfono)
SQLCipher realmente enlazado; manifiesto Android resultante; Face ID con estado 'inactive' y foto del selector de apps; `Intl` es-DO en Hermes; Expo Doctor.

## Pruebas del dueño en teléfono real
1. USD 100 a tasa 58.5, editar y guardar sin cambiar nada: el total debe seguir en 5.850,00 DOP.
2. Confirmar que `cuadre.db` no se lee con un visor SQLite normal.
3. Restaurar copia en otro iPhone o borrar el almacén de claves y ver qué pantalla sale.
4. Activar el bloqueo; probar segundo plano, selector de apps, Face ID, cancelar; quitar biometría y código y volver a entrar.
5. Modo avión y reinicio: los datos se conservan.
6. Escribir "12abc", "2026-02-31" y tasas con 3 o 4 decimales.
