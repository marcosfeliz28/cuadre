# Casos del parser (fixtures sintéticos)

`cases.json` es una lista de frases con su resultado esperado. `tests/parser-fixtures.test.ts` las recorre todas con las categorías de `categories.json`. Para agregar una frase real, añade un objeto al final de `cases.json`:

```json
{
  "input": "Gasté 850 en Uber Eats",
  "activeFlow": "expense",
  "today": "2026-10-15",
  "expected": {
    "items": [
      { "flow": "expense", "amountMinor": 85000, "currency": "DOP", "date": "2026-10-15", "categoryId": "exp-comida" }
    ]
  }
}
```

- `activeFlow`: `"expense"` o `"income"` (la pestaña abierta). `today`: la fecha de hoy en `YYYY-MM-DD` (las fechas relativas se calculan contra ella, así el caso no caduca).
- `expected.items`: un objeto por movimiento esperado, en el orden de la frase. Si solo esperas que no haya movimientos: `"items": []` (y opcionalmente `"warnings": ["no_amount"]`).
- Cada campo de un item es opcional; solo se comprueban los que escribas: `flow`, `flowReason` (`"verbo"` o `"pestaña activa"`), `amountMinor` (centavos enteros: RD$ 850 = `85000`), `currency` (`"DOP"` o `"USD"`), `date`, `isRefund`, `description`, `unmatchedConcept`, `categoryId` (id de la categoría en primer lugar; `null` si no debe haber candidatas) y `warnings` (códigos exactos, el orden no importa; `[]` exige que no haya ninguno).
- Calcula el resultado esperado a mano, nunca copiándolo de la salida del parser.
- Códigos de aviso: `amount_doubtful`, `separator_ambiguous`, `multiple_amounts`, `currency_ambiguous`, `future_date`, `date_invalid`, `category_ambiguous`; globales: `no_amount`, `empty_input`, `amount_invalid`, `amount_zero`.
- Usa solo categorías que existan en `categories.json` (puedes agregar categorías allí; los ids deben ser únicos).
- No pegues datos personales reales (nombres, cuentas, cédulas); usa frases típicas con montos inventados.

Ejecuta: `npx jest --runInBand tests/parser-fixtures.test.ts`
