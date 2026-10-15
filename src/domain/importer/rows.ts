import type { Currency } from '../types';
import { parseAmountCell, parseCurrencyCell, type AmountParse } from './amounts';
import { parseDateCell } from './dates';
import { cellToText, isBlank } from './text';
import type {
  Cell, CandidateRow, ColumnMapping, FileWarning, ReadOptions, ReadResult, RowWarningCode, Sheet,
  SkippedRow,
} from './types';

/** Mensajes de problemas de mapeo; vacío = válido. */
export function validateMapping(mapping: ColumnMapping): string[] {
  const problems: string[] = [];
  if (mapping.amount === undefined && mapping.debit === undefined && mapping.credit === undefined) {
    problems.push('Falta la columna de monto (o débito/crédito).');
  }
  const used = Object.values(mapping).filter((v): v is number => typeof v === 'number');
  if (used.some((v) => !Number.isInteger(v) || v < 0)) problems.push('Índice de columna inválido.');
  if (new Set(used).size !== used.length) problems.push('Una columna está asignada a dos roles.');
  return problems;
}

type RowAmount =
  | { ok: true; minor: number; isRefund: boolean; extra: boolean; hint?: Currency }
  | { ok: false; reason: 'NO_AMOUNT' | 'INVALID_AMOUNT' | 'ZERO_AMOUNT' | 'DEBIT_AND_CREDIT' };

function readAmount(row: ReadonlyArray<Cell>, mapping: ColumnMapping, refundSide: 'debit' | 'credit'): RowAmount {
  const fromParse = (p: AmountParse, flip: boolean): RowAmount => {
    if (!p.ok) return { ok: false, reason: p.blank ? 'NO_AMOUNT' : 'INVALID_AMOUNT' };
    if (p.minor === 0) return { ok: false, reason: 'ZERO_AMOUNT' };
    return { ok: true, minor: p.minor, isRefund: p.negative !== flip, extra: p.extraDecimals, hint: p.currencyHint };
  };
  if (mapping.amount !== undefined) return fromParse(parseAmountCell(row[mapping.amount]), false);

  const debit = mapping.debit !== undefined ? parseAmountCell(row[mapping.debit]) : ({ ok: false, blank: true } as const);
  const credit = mapping.credit !== undefined ? parseAmountCell(row[mapping.credit]) : ({ ok: false, blank: true } as const);
  const present = (p: AmountParse): boolean => !(!p.ok && p.blank) && !(p.ok && p.minor === 0);
  const debitPresent = present(debit);
  const creditPresent = present(credit);
  if (debitPresent && creditPresent) return { ok: false, reason: 'DEBIT_AND_CREDIT' };
  if (debitPresent) return fromParse(debit, refundSide === 'debit');
  if (creditPresent) return fromParse(credit, refundSide === 'credit');
  // Ninguna con valor útil: distinguir vacío, ilegible o cero.
  if ((!debit.ok && !debit.blank) || (!credit.ok && !credit.blank)) return { ok: false, reason: 'INVALID_AMOUNT' };
  if ((debit.ok && debit.minor === 0) || (credit.ok && credit.minor === 0)) return { ok: false, reason: 'ZERO_AMOUNT' };
  return { ok: false, reason: 'NO_AMOUNT' };
}

/**
 * Convierte filas ya leídas en candidatos compatibles con ImportRow (sin id/batchId/ledgerId).
 * Ninguna fila se descarta en silencio: las no convertibles salen en `skipped` con su motivo.
 * Una fila con monto válido y fecha en blanco sigue siendo candidata (date undefined + aviso).
 * Lanza Error si el mapeo no incluye columna de monto (usa validateMapping antes).
 */
export function readCandidates(
  rows: Sheet,
  mapping: ColumnMapping,
  headerRowIndex: number,
  options: ReadOptions = {},
): ReadResult {
  const problems = validateMapping(mapping);
  if (problems.length > 0) throw new Error(`Mapeo inválido: ${problems.join(' ')}`);

  const defaultCurrency: Currency = options.defaultCurrency ?? 'DOP';
  const order = options.dateOrder ?? 'dmy';
  const refundSide = options.refundSide ?? 'credit';
  const dataStart = Math.max(0, headerRowIndex + 1);

  const candidates: CandidateRow[] = [];
  const skipped: SkippedRow[] = [];
  const pairs: Array<[number, number]> = [];
  let mdyHints = 0;
  let extraCount = 0;
  let undated = 0;

  rows.forEach((row, rowIndex) => {
    if (row.every(isBlank)) {
      skipped.push({ rowIndex, reason: 'EMPTY_ROW' });
      return;
    }
    if (rowIndex < dataStart) {
      skipped.push({ rowIndex, reason: rowIndex === headerRowIndex ? 'HEADER_ROW' : 'ABOVE_HEADER' });
      return;
    }
    const amount = readAmount(row, mapping, refundSide);
    if (!amount.ok) {
      skipped.push({ rowIndex, reason: amount.reason });
      return;
    }
    let currency: Currency = amount.hint ?? defaultCurrency;
    if (mapping.currency !== undefined && !isBlank(row[mapping.currency])) {
      const parsed = parseCurrencyCell(row[mapping.currency]);
      if (!parsed) {
        skipped.push({ rowIndex, reason: 'INVALID_CURRENCY' });
        return;
      }
      currency = parsed;
    }
    const warnings: RowWarningCode[] = [];
    let date: string | undefined;
    if (mapping.date !== undefined) {
      const parsed = parseDateCell(row[mapping.date], order);
      if (parsed === null) {
        warnings.push('NO_DATE');
        undated += 1;
      } else {
        if (parsed.numericPair) pairs.push(parsed.numericPair);
        if (!parsed.ok) {
          const [a, b] = parsed.numericPair ?? [0, 0];
          if (parsed.numericPair && order === 'dmy' && b > 12 && a <= 12) mdyHints += 1;
          skipped.push({ rowIndex, reason: 'INVALID_DATE' });
          return;
        }
        date = parsed.iso;
      }
    } else {
      warnings.push('NO_DATE');
      undated += 1;
    }
    const description = mapping.description !== undefined ? cellToText(row[mapping.description]) : '';
    if (!description) warnings.push('NO_DESCRIPTION');
    if (amount.extra) {
      warnings.push('EXTRA_DECIMALS');
      extraCount += 1;
    }
    const candidate: CandidateRow = {
      rowIndex, description, currency, amountMinor: amount.minor, isRefund: amount.isRefund, warnings,
    };
    if (date !== undefined) candidate.date = date;
    candidates.push(candidate);
  });

  const warnings: FileWarning[] = [];
  const allSmall = pairs.length > 0 && pairs.every(([a, b]) => a <= 12 && b <= 12);
  if (allSmall && pairs.some(([a, b]) => a !== b)) {
    warnings.push({
      code: 'DATE_AMBIGUOUS',
      message: 'Todas las fechas tienen día y mes de 12 o menos: no se puede saber si es dd/mm o mm/dd. Se asumió dd/mm.',
      count: pairs.length,
    });
  }
  if (mdyHints > 0) {
    warnings.push({
      code: 'DATE_MDY_SUSPECTED',
      message: 'Hay fechas con el mes mayor que 12: el archivo podría usar mm/dd/aaaa.',
      count: mdyHints,
    });
  }
  if (extraCount > 0) {
    warnings.push({
      code: 'EXTRA_DECIMALS',
      message: 'Hay montos con más de 2 decimales; se redondearon al centavo (mitad hacia arriba).',
      count: extraCount,
    });
  }
  if (undated > 0) {
    warnings.push({ code: 'NO_DATE_ROWS', message: 'Hay filas con monto pero sin fecha.', count: undated });
  }
  return { candidates, skipped, warnings };
}
