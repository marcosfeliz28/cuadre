import { convertToBaseMinor, DOP_RATE_MICROS } from './money';
import type { Currency, RecurringRule, Transaction } from './types';

/**
 * Generación de movimientos recurrentes. Módulo puro: sin reloj, sin ids propios, sin E/S.
 *
 * Decisiones (ver también DECISIONES_V3_2 #6):
 * - Un movimiento por regla por mes (`recurringMonth` 'YYYY-MM').
 * - Los meses se determinan por prefijo de startDate / endDate / today (a nivel de mes).
 *   El mes de endDate se incluye completo aunque el día de la regla sea posterior a endDate.
 * - En el mes actual se genera aunque el día de la regla aún no haya llegado (la fecha puede ser futura dentro del mes).
 * - Tope de recuperación: ventana de los últimos N meses del rango [start..min(today,end)],
 *   independiente de lo ya existente, para que llamar de nuevo sea idempotente.
 *   `truncated` cuenta los meses anteriores a la ventana que NO existen (no se recuperan).
 * - `existingMonthsByRule` debe incluir TAMBIÉN los meses de movimientos borrados lógicamente si
 *   se quiere respetar el borrado del usuario (desde el esquema v4 el índice único NO ignora los borrados: el mes queda reservado).
 */

export const DEFAULT_MAX_BACKFILL_MONTHS = 24;
export const RECURRING_DESCRIPTION = 'Movimiento recurrente';

export type FxRateMicrosFor = (currency: Currency, date: string) => number | null | undefined;

export interface GenerateRecurringInput {
  rules: readonly RecurringRule[];
  /** ruleId -> meses 'YYYY-MM' que ya tienen movimiento. */
  existingMonthsByRule: Readonly<Record<string, readonly string[]>>;
  /** Fecha contable local de hoy, 'YYYY-MM-DD' (inyectada). */
  today: string;
  /** Marca UTC ISO para createdAt/updatedAt (inyectada). */
  nowIso: string;
  newId: () => string;
  fxRateMicrosFor: FxRateMicrosFor;
  maxBackfillMonths?: number;
}

export interface TruncatedRule {
  ruleId: string;
  skippedMonths: number;
}

export interface GenerateRecurringResult {
  transactions: Transaction[];
  /** Reglas no-DOP a las que les faltó tasa en al menos un mes (esos meses no se generan). */
  needsRate: RecurringRule[];
  truncated: TruncatedRule[];
}

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function lastDayOfMonth(month: string): number {
  const match = MONTH_RE.exec(month);
  if (!match) throw new Error('Mes inválido');
  const year = Number(match[1]);
  const m = Number(match[2]);
  if (m === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

function assertIsoDate(date: string, label: string): void {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`${label} inválida`);
  if (Number(match[1]) < 1) throw new Error(`${label} inválida`);
  const month = `${match[1]}-${match[2]}`;
  if (!MONTH_RE.test(month)) throw new Error(`${label} inválida`);
  const day = Number(match[3]);
  if (day < 1 || day > lastDayOfMonth(month)) throw new Error(`${label} inválida`);
}

function monthIndex(month: string): number {
  const match = MONTH_RE.exec(month);
  if (!match) throw new Error('Mes inválido');
  return Number(match[1]) * 12 + (Number(match[2]) - 1);
}

function monthFromIndex(index: number): string {
  const year = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${String(year).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
}

/** Fecha 'YYYY-MM-DD' del movimiento de ese mes; si el día no existe usa el último día. */
export function recurringDateFor(month: string, dayOfMonth: number): string {
  if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
    throw new Error('dayOfMonth debe ser un entero entre 1 y 31');
  }
  const day = Math.min(dayOfMonth, lastDayOfMonth(month));
  return `${month}-${String(day).padStart(2, '0')}`;
}

function resolveRate(rule: RecurringRule, date: string, fx: FxRateMicrosFor): number | undefined {
  if (rule.currency === 'DOP') return DOP_RATE_MICROS;
  const rate = fx(rule.currency, date);
  if (typeof rate !== 'number' || !Number.isSafeInteger(rate) || rate <= 0) return undefined;
  return rate;
}

export function generateRecurringTransactions(input: GenerateRecurringInput): GenerateRecurringResult {
  const { rules, existingMonthsByRule, today, nowIso, newId, fxRateMicrosFor } = input;
  const cap = input.maxBackfillMonths ?? DEFAULT_MAX_BACKFILL_MONTHS;
  if (!Number.isInteger(cap) || cap < 1) throw new Error('maxBackfillMonths debe ser un entero >= 1');
  assertIsoDate(today, 'Fecha de hoy');
  const todayIdx = monthIndex(today.slice(0, 7));

  const result: GenerateRecurringResult = { transactions: [], needsRate: [], truncated: [] };

  for (const rule of rules) {
    assertIsoDate(rule.startDate, 'startDate');
    if (rule.endDate !== undefined) assertIsoDate(rule.endDate, 'endDate');
    if (!Number.isInteger(rule.dayOfMonth) || rule.dayOfMonth < 1 || rule.dayOfMonth > 31) {
      throw new Error('dayOfMonth debe ser un entero entre 1 y 31');
    }
    if (!rule.isActive) continue;

    const startIdx = monthIndex(rule.startDate.slice(0, 7));
    const endIdx = Math.min(
      todayIdx,
      rule.endDate !== undefined ? monthIndex(rule.endDate.slice(0, 7)) : todayIdx,
    );
    if (endIdx < startIdx) continue;

    const windowStart = Math.max(startIdx, endIdx - cap + 1);
    const existing = new Set(existingMonthsByRule[rule.id] ?? []);

    let skipped = 0;
    for (let idx = startIdx; idx < windowStart; idx += 1) {
      if (!existing.has(monthFromIndex(idx))) skipped += 1;
    }
    if (skipped > 0) result.truncated.push({ ruleId: rule.id, skippedMonths: skipped });

    let missingRate = false;
    for (let idx = windowStart; idx <= endIdx; idx += 1) {
      const month = monthFromIndex(idx);
      if (existing.has(month)) continue;
      const date = recurringDateFor(month, rule.dayOfMonth);
      const rate = resolveRate(rule, date, fxRateMicrosFor);
      if (rate === undefined) {
        missingRate = true;
        continue;
      }
      result.transactions.push({
        id: newId(),
        ledgerId: rule.ledgerId,
        flow: rule.flow,
        date,
        currency: rule.currency,
        amountMinor: rule.amountMinor,
        fxRateMicros: rate,
        amountBaseMinor: convertToBaseMinor(rule.amountMinor, rate),
        categoryId: rule.categoryId,
        description: RECURRING_DESCRIPTION,
        source: 'manual',
        isRefund: false,
        recurringId: rule.id,
        recurringMonth: month,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    if (missingRate) result.needsRate.push(rule);
  }
  return result;
}
