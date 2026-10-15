import type { Currency } from '../types';
import type { BatchSummary, CandidateRow, CurrencySummary } from './types';

function safeAdd(a: number, b: number): number {
  const sum = a + b;
  if (!Number.isSafeInteger(sum)) throw new Error('La suma del lote excede el rango seguro');
  return sum;
}

/**
 * Resumen exacto del lote para la bandeja de preimportación, en centavos enteros por moneda.
 * Los reembolsos restan. `excludedRowIndexes` son las filas que el usuario desmarcó; no cuentan
 * ni para sumas ni para el rango de fechas. Nunca mezcla monedas.
 */
export function summarizeBatch(
  candidates: readonly CandidateRow[],
  excludedRowIndexes: Iterable<number> = [],
): BatchSummary {
  const excluded = new Set(excludedRowIndexes);
  const map = new Map<Currency, CurrencySummary>();
  let rowCount = 0;
  let excludedCount = 0;
  let undatedCount = 0;
  let dateFrom: string | undefined;
  let dateTo: string | undefined;

  for (const row of candidates) {
    if (excluded.has(row.rowIndex)) {
      excludedCount += 1;
      continue;
    }
    rowCount += 1;
    const s = map.get(row.currency) ?? {
      currency: row.currency, rowCount: 0, refundCount: 0, normalMinor: 0, refundMinor: 0, netMinor: 0, netIsRefund: false,
    };
    s.rowCount += 1;
    if (row.isRefund) {
      s.refundCount += 1;
      s.refundMinor = safeAdd(s.refundMinor, row.amountMinor);
    } else {
      s.normalMinor = safeAdd(s.normalMinor, row.amountMinor);
    }
    map.set(row.currency, s);
    if (row.date === undefined) undatedCount += 1;
    else {
      if (dateFrom === undefined || row.date < dateFrom) dateFrom = row.date;
      if (dateTo === undefined || row.date > dateTo) dateTo = row.date;
    }
  }

  const byCurrency = [...map.values()]
    .map((s) => ({
      ...s,
      netMinor: Math.abs(s.normalMinor - s.refundMinor),
      netIsRefund: s.refundMinor > s.normalMinor,
    }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
  const summary: BatchSummary = { rowCount, excludedCount, undatedCount, byCurrency };
  if (dateFrom !== undefined) summary.dateFrom = dateFrom;
  if (dateTo !== undefined) summary.dateTo = dateTo;
  return summary;
}
