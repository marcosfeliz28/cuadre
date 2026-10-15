# Importador (módulo puro)

Lógica de la bandeja de preimportación (Etapa 3). TypeScript puro: sin React Native, Expo ni librerías de hojas de cálculo. Recibe filas ya leídas y devuelve **sugerencias**; nunca excluye, guarda ni escribe en logs.

Todo el dinero son centavos enteros `>= 0`. Un negativo, un paréntesis `(500.00)` o una devolución es `isRefund: true` con `amountMinor >= 0`. Los montos de texto usan `parseAmountToMinor` de `money.ts`.

## Qué debe integrar Codex

1. **Lector de archivos** (SheetJS para .xlsx/.xls, CSV): convertir la hoja a `Cell[][]` donde `Cell = string | number | null | undefined`.
   - Pasar los valores crudos de las celdas (no el texto formateado): una fecha de Excel debe llegar como número de serie y un monto como número. Con SheetJS: `sheet_to_json(ws, { header: 1, raw: true, defval: null })`.
   - Los archivos corruptos/ilegibles los maneja el lector (error visible); este módulo solo ve matrices.
2. **SHA-256** inyectado como `HashFn = (input: string) => string` (hex en minúsculas). En la app: `expo-crypto` (`digestStringAsync`, que es asíncrona; calcular antes de llamar o envolver con hashes precalculados). En pruebas: `crypto` de Node. El módulo nunca importa una librería de hash.
3. **Libro y flujo** (los elige el usuario) y el significado de débito/crédito: `refundSide` (`'credit'` para gasto, `'debit'` para ingreso).
4. **Persistencia**: guardar `rowHash` en `ImportRow`, `contentHash` (hash de bytes del archivo) en `ImportBatch`, y pasar a las funciones de duplicados los `rowHash` existentes del libro, los movimientos existentes y los lotes existentes.
5. **Interfaz**: mostrar `detection.alternatives` y `warnings`, dejar corregir el mapeo, preseleccionar como excluidas solo las filas con `suggestExclude: true` (visibles para el usuario), mostrar `skipped` con su motivo, y recalcular `summarizeBatch` al marcar/desmarcar.

## API pública (`src/domain/importer/index.ts`)

| Función | Para qué |
|---|---|
| `analyzeImport(sheet, { hash, mapping?, headerRowIndex?, defaultCurrency?, dateOrder?, refundSide? })` | Atajo: detecta columnas, lee filas, sugiere totales, calcula hashes y resumen. Devuelve `ImportAnalysis`. |
| `detectColumns(sheet)` | Fila de encabezados (aunque haya títulos arriba), mapeo propuesto, `confidence` por rol, `alternatives`, `inferred`, `missing`. Español e inglés. |
| `readCandidates(sheet, mapping, headerRowIndex, options)` | Filas a `CandidateRow[]` + `skipped` (con motivo) + `warnings`. Lanza si el mapeo no tiene monto (`validateMapping` antes). |
| `validateMapping(mapping)` | Lista de problemas del mapeo (vacía = válido). |
| `detectTotals(candidates)` | `TotalSuggestion[]`: `high` por aritmética (`suggestExclude: true`), `low` solo por palabra (`suggestExclude: false`). |
| `computeRowHashes(candidates, hash)` | `HashedRow[]` con `rowHash`. |
| `computeContentHash(candidates, hash)` | Huella semántica de las filas normalizadas (`normalizedHash`); NO es el `contentHash` del archivo. |
| `classifyDuplicates(hashedRows, existingRowHashes, existingMovements?)` | `'hard' \| 'soft' \| 'none'` por fila. |
| `findBatchByContentHash(contentHash, batches)` | Lote ya importado (ignora revertidos). |
| `findOverlappingBatches({dateFrom,dateTo}, batches)` | Lotes con rango de fechas solapado (inclusive, ignora revertidos). |
| `summarizeBatch(candidates, excludedRowIndexes?)` | Suma exacta por moneda, conteos, rango de fechas. |
| `parseDateCell`, `parseAmountCell`, `numberToMinor`, `parseCurrencyCell`, `normalizeConcept`, `buildRowHashInput`, `canonicalContent` | Utilidades expuestas (y probadas). |

`CandidateRow` = `ImportRow` sin `id/batchId/ledgerId/status`, más `warnings`. `date` puede faltar (fila con monto sin fecha: aviso `NO_DATE`); `rowIndex` es el índice 0-based en la matriz original. Cada fila de entrada sale como candidata o en `skipped` con motivo (`EMPTY_ROW`, `HEADER_ROW`, `ABOVE_HEADER`, `NO_AMOUNT`, `INVALID_AMOUNT`, `ZERO_AMOUNT`, `INVALID_DATE`, `INVALID_CURRENCY`, `DEBIT_AND_CREDIT`); `skipped` nunca lleva montos ni descripciones.

## Reglas clave

- **Fechas**: `DD/MM/YYYY` por defecto (`dateOrder: 'mdy'` para lo contrario), `YYYY-MM-DD`, `YYYYMMDD`, `5 oct 2026` / `5 de octubre de 2026` / `Oct 5, 2026`, y serie de Excel (base 1899-12-30, rango 20000..73415; otros números no son fecha). Si todas las fechas numéricas con separador tienen día y mes `<= 12` (y alguna con día distinto de mes) sale el aviso `DATE_AMBIGUOUS`. Si hay meses `> 12` con orden dmy sale `DATE_MDY_SUSPECTED`.
- **Celdas numéricas JS**: `numberToMinor` es la única conversión. Usa 15 cifras significativas y aritmética entera (no `x*100`), de modo que `0.1+0.2` da 30, `4.35` da 435 y `1.005` da 101 con aviso `EXTRA_DECIMALS` (más de 2 decimales reales, redondeo mitad hacia arriba).
- **Totales**: solo la aritmética (por moneda, los reembolsos restan) marca `high`: monto igual a la suma de un bloque contiguo anterior de al menos 2 filas, de subtotales previos más filas sueltas, o de todas las demás filas. Las palabras total/subtotal/balance/suma/itbis incluido dan `low` y nunca sugieren exclusión.
- **rowHash** = SHA-256 de `fecha|concepto normalizado|amountMinor|moneda|isRefund(0/1)|ocurrencia` (ver `buildRowHashInput`). Concepto normalizado: minúsculas, sin tildes, espacios colapsados. La ocurrencia cuenta filas idénticas dentro del archivo, en orden de fila. **Cambiar este formato invalida los hashes ya guardados.**
- **contentHash** = el `fileContentHash` que pasa la app: SHA-256 (hex minúsculas, 64 caracteres) de los BYTES del archivo original, calculado antes de interpretarlo (GUIA). Es estable al renombrar el archivo y al cambiar mapeo, `dateOrder` o filas excluidas; `analyzeImport` lanza si no es un SHA-256 válido. **`normalizedHash`** (SHA-256 de `canonicalContent`) es una huella semántica adicional que depende del mapeo y de `dateOrder`; solo sirve para avisar de que dos archivos distintos traen los mismos datos.
- **Duplicado blando**: misma fecha, monto, moneda e `isRefund` que un movimiento no borrado de fuente distinta de `'excel'`. Es informativo.

## Lo que NO cubre

- Leer archivos (.xlsx/.xls/.csv), detectar codificación o delimitador CSV, archivos corruptos o protegidos con contraseña.
- Calcular SHA-256, SQLite, categorías sugeridas, conversión a DOP (`amountBaseMinor`), libros o flujos.
- Importar consolidado o fila por fila, ni revertir lotes (lo hace la capa de datos con `batchId`).
- Sumar ITBIS a la verificación de totales ni totales de resumen con otra moneda.
- Fechas con nombres de mes en otros idiomas distintos de español/inglés, ni números de serie de Excel del sistema 1904.
- Texto con 3 decimales tipo `12.345`: se lee como miles (igual que `money.ts`).
- Una coincidencia aritmética es una sugerencia: puede haber falsos positivos (p. ej. dos filas de 50 seguidas y una de 100). Siempre debe verlas el usuario.
