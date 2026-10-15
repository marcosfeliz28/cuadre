import { normalizeConcept } from './text';
import type { CandidateRow, TotalSuggestion } from './types';

const KEYWORD = /(^| )(total|totales|subtotal|sub total|balance|suma|itbis incluido)( |$)/;

/** Pista débil: la descripción contiene total/subtotal/balance/suma/itbis incluido. */
export function hasTotalKeyword(description: string): boolean {
  return KEYWORD.test(normalizeConcept(description).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' '));
}

interface Item { rowIndex: number; signed: number; flagged: boolean }

function signed(row: CandidateRow): number {
  return row.isRefund ? -row.amountMinor : row.amountMinor;
}

/**
 * Marca "probable total/subtotal" por ARITMÉTICA (confidence 'high'), por moneda y en orden de fila:
 *  1. monto == suma del bloque contiguo anterior (mínimo 2 filas), que puede incluir subtotales
 *     previos y filas sueltas;
 *  2. monto == suma de todas las demás filas no marcadas (cubre un total al inicio).
 * Los reembolsos restan. Las palabras (total, balance...) solo producen confidence 'low' y
 * suggestExclude false: nunca bastan para sugerir exclusión. Nunca excluye nada por sí sola.
 */
export function detectTotals(candidates: readonly CandidateRow[]): TotalSuggestion[] {
  const flagged = new Map<number, TotalSuggestion>();
  const byCurrency = new Map<string, CandidateRow[]>();
  for (const row of [...candidates].sort((a, b) => a.rowIndex - b.rowIndex)) {
    const list = byCurrency.get(row.currency) ?? [];
    list.push(row);
    byCurrency.set(row.currency, list);
  }

  for (const rows of byCurrency.values()) {
    // Pasada 1: suma de un bloque contiguo anterior (sufijo de las filas aún no cubiertas).
    const remaining: Item[] = [];
    for (const row of rows) {
      const value = signed(row);
      let sum = 0;
      let found = 0;
      for (let k = 1; k <= remaining.length; k += 1) {
        sum += (remaining[remaining.length - k] as Item).signed;
        if (k >= 2 && sum === value) {
          found = k;
          break;
        }
      }
      if (found > 0) {
        const block = remaining.splice(remaining.length - found, found);
        const includesSubtotal = block.some((b) => b.flagged);
        const all = remaining.length === 0 && !includesSubtotal;
        const reason = includesSubtotal
          ? `Igual a la suma de subtotales previos y filas sueltas (${found} filas)`
          : all
            ? `Igual a la suma de todas las filas anteriores (${found} filas)`
            : `Igual a la suma del bloque contiguo anterior (${found} filas)`;
        flagged.set(row.rowIndex, {
          rowIndex: row.rowIndex,
          confidence: 'high',
          suggestExclude: true,
          reason,
          coversRowIndexes: block.map((b) => b.rowIndex),
          keywordHint: hasTotalKeyword(row.description),
        });
        remaining.push({ rowIndex: row.rowIndex, signed: value, flagged: true });
      } else {
        remaining.push({ rowIndex: row.rowIndex, signed: value, flagged: false });
      }
    }

    // Pasada 2: igual a la suma de las demás filas no marcadas (total que aparece antes o en medio).
    let sumUnflagged = 0;
    let countUnflagged = 0;
    for (const row of rows) {
      if (!flagged.has(row.rowIndex)) {
        sumUnflagged += signed(row);
        countUnflagged += 1;
      }
    }
    for (const row of rows) {
      if (flagged.has(row.rowIndex)) continue;
      const value = signed(row);
      if (countUnflagged - 1 >= 2 && sumUnflagged - value === value) {
        const covers = rows.filter((r) => r.rowIndex !== row.rowIndex && !flagged.has(r.rowIndex)).map((r) => r.rowIndex);
        flagged.set(row.rowIndex, {
          rowIndex: row.rowIndex,
          confidence: 'high',
          suggestExclude: true,
          reason: `Igual a la suma de las demás filas de la misma moneda (${covers.length} filas)`,
          coversRowIndexes: covers,
          keywordHint: hasTotalKeyword(row.description),
        });
        sumUnflagged -= value;
        countUnflagged -= 1;
      }
    }
  }

  const out = [...flagged.values()];
  for (const row of candidates) {
    if (flagged.has(row.rowIndex) || !hasTotalKeyword(row.description)) continue;
    out.push({
      rowIndex: row.rowIndex,
      confidence: 'low',
      suggestExclude: false,
      reason: 'La descripción contiene una palabra tipo total/balance, pero la aritmética no lo confirma',
      coversRowIndexes: [],
      keywordHint: true,
    });
  }
  return out.sort((a, b) => a.rowIndex - b.rowIndex);
}
