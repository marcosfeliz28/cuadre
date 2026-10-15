# receipt/ — lectura y verificación de recibos (módulo puro)

TypeScript puro: sin React Native, Expo ni librerías de OCR. Recibe el TEXTO que entrega el OCR nativo y devuelve líneas editables. Dinero siempre en centavos enteros no negativos (reutiliza `parseAmountToMinor` de `money.ts`). No registra logs. Decisión v3.2 nº 7: ITBIS y propina se detectan como líneas editables; no se presuponen universales ni son asesoría fiscal.

## API pública (`src/domain/receipt/index.ts`)

```ts
parseReceipt(text: string, opts?: { defaultCurrency?: 'DOP' | 'USD' }): ParsedReceipt
verifyReceipt(input: { lines: ReceiptLine[] }, opts?: { toleranceMinor?: number }): VerifyResult
registrationOptions(input: { lines; currency? }, selection?: string[] | Set<string>,
                    config?: { toleranceMinor?: number }): RegistrationOptions
// Edición pura (devuelven un arreglo nuevo, no mutan):
editLineAmount(lines, id, amountMinor) · editLineAmountText(lines, id, text)
editLineDescription(lines, id, text) · setLineRole(lines, id, role, totalKind?)
removeLine(lines, id) · addLine(lines, { role, description, amountMinor }) · toggleSelected(ids, id)
```

- `ParsedReceipt`: `lines` (rol `item | subtotal | discount | tax | tip | total | unknown | unreadable`, con `raw`, `description`, `amountMinor`, `quantity`, `unitMinor`, `rateBp`, `totalKind`, `included`), `currency`, `currencyDetected`, `warnings`.
- Warnings: `ocrCorrected` (con `original` y `corrected`), `currencyConflict`, `roleInferred`, `unitPriceMismatch`, `suggestedTipIgnored`, `includedNotSummed`.
- `VerifyResult`: `status` (`reconciled | mismatch | noTotal | noBreakdown`), `reconciled`, `differenceMinor` (declarado − calculado; null sin total), `computedTotalMinor`, `components`, `itemsVsSubtotalDiffMinor`/`itemsConsistent`, `suspects` (línea que probablemente falta o sobra), `hints` (≈18% / ≈10%, solo informativas), `observedRatesBp`.
- `RegistrationOptions`: `totalOnly` (opción 1), `itemsWithCharges` (2, con `matchesTotal`), `selectedItems` (3, con warning `omitsTaxesAndTip`). Si no hay total, `totalOnly.amountMinor` es `null`: no se inventa.

Recalcular en vivo = volver a llamar a las funciones con las líneas editadas (`edit*`) y la selección actual.

## Cómo decide el rol

Por la etiqueta COMPLETA al inicio de la línea (no por contener la palabra) más posición/aritmética: "Total Energies" o "Balance Bar" son ítems. Un "TOTAL" genérico seguido de otro total y sin subtotal se reinterpreta como subtotal (`roleInferred`). Importe negativo sin etiqueta = descuento. Líneas de pago (EFECTIVO, CAMBIO, TARJETA), propina sugerida y datos (RNC, fecha, mesa) quedan como `unknown`, conservadas.

## Qué integra Codex

1. El OCR nativo (Apple Vision / ML Kit) entrega el texto, una línea por renglón de recibo.
2. Llamar `parseReceipt` → mostrar la bandeja de revisión con las líneas, resaltando `unreadable`, los warnings `ocrCorrected` y `verifyReceipt(...).suspects`.
3. Cada edición en la UI llama a `edit*`; tras cada cambio recalcular `verifyReceipt` y `registrationOptions`.
4. Al confirmar, convertir `amountMinor` de la opción elegida en el movimiento (la categoría, fecha y libro los decide la app).

## Qué NO cubre

- No hace OCR ni lee imágenes; no detecta fecha, comercio, RNC ni NCF.
- Asume etiqueta e importe en la MISMA línea; si el OCR separa columnas (etiquetas arriba, cifras abajo) las líneas quedarán `unknown`/`unreadable`.
- Solo corrige letras→cifras en el último token de la línea, y solo si tiene forma de importe; cifras con espacios de miles ("1 180.00") se unen únicamente en líneas de total/subtotal/descuento o con signo de moneda (en un ítem podría ser cantidad).
- Enteros pelados ("1500") son importes solo con moneda o etiqueta financiera.
- Cantidad inicial sin "x" ("3 Leches") se lee como cantidad; es editable.
- Solo DOP y USD; no convierte monedas (la tasa y `amountBaseMinor` son de la app).
- ITBIS/propina no se validan fiscalmente: las pistas de 18 % y 10 % son informativas.
- Los textos de prueba son sintéticos; no hay validación con recibos reales todavía.
