import type {
  BatchOverlap, DuplicateResult, ExistingBatch, ExistingMovement, HashedRow,
} from './types';

/**
 * Clasifica cada candidato:
 *  - 'hard': su rowHash ya existe (mismo cuadre u otro que se solapa).
 *  - 'soft': misma fecha, monto, moneda y tipo (isRefund) que un movimiento de OTRA fuente
 *    (p. ej. dictado por voz). Los movimientos con source 'excel' o borrados no cuentan.
 *  - 'none'.
 * Es solo informativo: no excluye nada. Una coincidencia blanda no "consume" el movimiento.
 */
export function classifyDuplicates(
  candidates: readonly HashedRow[],
  existingRowHashes: Iterable<string>,
  existingMovements: readonly ExistingMovement[] = [],
): DuplicateResult[] {
  const hashes = existingRowHashes instanceof Set ? existingRowHashes : new Set(existingRowHashes);
  const byKey = new Map<string, number>();
  existingMovements.forEach((m, index) => {
    if (m.deletedAt || m.source === 'excel') return;
    const key = `${m.date}|${m.amountMinor}|${m.currency}|${m.isRefund ? 1 : 0}`;
    if (!byKey.has(key)) byKey.set(key, index);
  });
  return candidates.map((row) => {
    if (hashes.has(row.rowHash)) return { rowIndex: row.rowIndex, kind: 'hard' };
    if (row.date !== undefined) {
      const index = byKey.get(`${row.date}|${row.amountMinor}|${row.currency}|${row.isRefund ? 1 : 0}`);
      if (index !== undefined) return { rowIndex: row.rowIndex, kind: 'soft', matchedMovementIndex: index };
    }
    return { rowIndex: row.rowIndex, kind: 'none' };
  });
}

/** Lote ya importado con el mismo contentHash (ignora lotes revertidos). */
export function findBatchByContentHash<B extends ExistingBatch>(
  contentHash: string,
  batches: readonly B[],
): B | undefined {
  return batches.find((b) => !b.revertedAt && b.contentHash === contentHash);
}

/** Lotes no revertidos cuyo rango de fechas se cruza (inclusive) con el rango dado. */
export function findOverlappingBatches<B extends ExistingBatch>(
  range: { dateFrom?: string; dateTo?: string },
  batches: readonly B[],
): BatchOverlap<B>[] {
  const { dateFrom, dateTo } = range;
  if (!dateFrom || !dateTo) return [];
  const out: BatchOverlap<B>[] = [];
  for (const batch of batches) {
    if (batch.revertedAt || !batch.dateFrom || !batch.dateTo) continue;
    const from = batch.dateFrom > dateFrom ? batch.dateFrom : dateFrom;
    const to = batch.dateTo < dateTo ? batch.dateTo : dateTo;
    if (from <= to) out.push({ batch, overlapFrom: from, overlapTo: to });
  }
  return out;
}
