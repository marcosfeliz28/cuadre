import type { LedgerPreview, Snapshot, SnapshotPreview } from './types';

function widen(
  range: { from: string; to: string } | null,
  date: string,
): { from: string; to: string } {
  if (!range) return { from: date, to: date };
  return { from: date < range.from ? date : range.from, to: date > range.to ? date : range.to };
}

/**
 * Conteos por libro y rango de fechas para la vista previa antes de restaurar.
 * Espera una Snapshot ya validada. Los movimientos borrados lógicamente se cuentan
 * aparte y no entran en el rango de fechas. Nunca suma importes entre libros.
 */
export function previewSnapshot(snapshot: Snapshot): SnapshotPreview {
  const byLedger = new Map<string, LedgerPreview>();
  for (const ledger of snapshot.ledgers) {
    byLedger.set(ledger.id, {
      ledgerId: ledger.id,
      name: ledger.name,
      transactions: 0,
      deletedTransactions: 0,
      categories: 0,
      importBatches: 0,
      importRows: 0,
      recurringRules: 0,
      budgets: 0,
      dateRange: null,
    });
  }
  const at = (ledgerId: string): LedgerPreview | undefined => byLedger.get(ledgerId);

  for (const row of snapshot.categories) {
    const entry = at(row.ledgerId);
    if (entry) entry.categories += 1;
  }
  for (const row of snapshot.importBatches) {
    const entry = at(row.ledgerId);
    if (entry) entry.importBatches += 1;
  }
  for (const row of snapshot.importRows) {
    const entry = at(row.ledgerId);
    if (entry) entry.importRows += 1;
  }
  for (const row of snapshot.recurringRules) {
    const entry = at(row.ledgerId);
    if (entry) entry.recurringRules += 1;
  }
  for (const row of snapshot.budgets) {
    const entry = at(row.ledgerId);
    if (entry) entry.budgets += 1;
  }

  let overall: { from: string; to: string } | null = null;
  let transactions = 0;
  let deleted = 0;
  for (const tx of snapshot.transactions) {
    const entry = at(tx.ledgerId);
    if (!entry) continue;
    if (tx.deletedAt !== undefined) {
      entry.deletedTransactions += 1;
      deleted += 1;
      continue;
    }
    entry.transactions += 1;
    transactions += 1;
    entry.dateRange = widen(entry.dateRange, tx.date);
    overall = widen(overall, tx.date);
  }

  return {
    schemaVersion: snapshot.schemaVersion,
    ledgers: [...byLedger.values()],
    totals: {
      transactions,
      deletedTransactions: deleted,
      importBatches: snapshot.importBatches.length,
      importRows: snapshot.importRows.length,
    },
    dateRange: overall,
  };
}
