import { activeTransactions } from './aggregates';
import { signedBaseAmount } from './money';
import type { Budget, Transaction } from './types';

/**
 * Estado de presupuestos en DOP base (amountBaseMinor). Todo entero: centavos y puntos básicos (10000 = 100%).
 *
 * Decisiones:
 * - percentBp = floor(spent * 10000 / limit) con BigInt (sin float). Como floor(x) >= N sii x >= N
 *   para N entero, 7999.99 -> 7999 (ok), 8000 exacto -> warning, 10000 exacto -> exceeded.
 * - Gasto neto negativo (reembolsos > gastos) se trata como 0.
 * - Límite 0: "sin margen". Gasto 0 -> ok (0 bp); gasto > 0 -> exceeded con percentBp = PERCENT_BP_UNBOUNDED.
 * - percentBp se limita a Number.MAX_SAFE_INTEGER (PERCENT_BP_UNBOUNDED) para seguir siendo entero seguro.
 * - Límite negativo o no entero seguro lanza error.
 */

export type BudgetLevel = 'ok' | 'warning' | 'exceeded';

export const WARNING_THRESHOLD_BP = 8000;
export const EXCEEDED_THRESHOLD_BP = 10000;
export const PERCENT_BP_UNBOUNDED = Number.MAX_SAFE_INTEGER;

export interface BudgetStatus {
  budgetId: string;
  categoryId: string;
  spentBaseMinor: number;
  limitBaseMinor: number;
  /** max(limit - spent, 0) */
  remainingBaseMinor: number;
  /** max(spent - limit, 0) */
  exceededByBaseMinor: number;
  percentBp: number;
  level: BudgetLevel;
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function assertMonth(month: string): void {
  if (!MONTH_RE.test(month)) throw new Error('Mes inválido');
}

function sumToSafe(values: Iterable<number>): number {
  let total = 0n;
  for (const value of values) total += BigInt(value);
  if (total > BigInt(Number.MAX_SAFE_INTEGER) || total < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error('Suma fuera de rango');
  }
  return Number(total);
}

function spendByCategory(transactions: readonly Transaction[], ledgerId: string, month: string): Map<string, number> {
  assertMonth(month);
  const parts = new Map<string, number[]>();
  for (const item of activeTransactions([...transactions], ledgerId, month)) {
    if (item.flow !== 'expense') continue;
    const list = parts.get(item.categoryId) ?? [];
    list.push(signedBaseAmount(item));
    parts.set(item.categoryId, list);
  }
  const totals = new Map<string, number>();
  for (const [categoryId, list] of parts) totals.set(categoryId, Math.max(sumToSafe(list), 0));
  return totals;
}

/** Gasto neto (>= 0) del mes en una categoría y libro. */
export function monthlyCategorySpend(
  transactions: readonly Transaction[], ledgerId: string, categoryId: string, month: string,
): number {
  return spendByCategory(transactions, ledgerId, month).get(categoryId) ?? 0;
}

export function percentBp(spentBaseMinor: number, limitBaseMinor: number): number {
  if (!Number.isSafeInteger(spentBaseMinor) || spentBaseMinor < 0) throw new Error('Gasto inválido');
  if (!Number.isSafeInteger(limitBaseMinor) || limitBaseMinor < 0) throw new Error('Límite inválido');
  if (limitBaseMinor === 0) return spentBaseMinor === 0 ? 0 : PERCENT_BP_UNBOUNDED;
  const bp = (BigInt(spentBaseMinor) * 10_000n) / BigInt(limitBaseMinor);
  return bp > BigInt(PERCENT_BP_UNBOUNDED) ? PERCENT_BP_UNBOUNDED : Number(bp);
}

export function budgetLevel(spentBaseMinor: number, limitBaseMinor: number): BudgetLevel {
  const bp = percentBp(spentBaseMinor, limitBaseMinor);
  if (bp >= EXCEEDED_THRESHOLD_BP) return 'exceeded';
  if (bp >= WARNING_THRESHOLD_BP) return 'warning';
  return 'ok';
}

function statusFor(budget: Budget, spent: number): BudgetStatus {
  const limit = budget.monthlyLimitBaseMinor;
  const bp = percentBp(spent, limit);
  return {
    budgetId: budget.id,
    categoryId: budget.categoryId,
    spentBaseMinor: spent,
    limitBaseMinor: limit,
    remainingBaseMinor: Math.max(limit - spent, 0),
    exceededByBaseMinor: Math.max(spent - limit, 0),
    percentBp: bp,
    level: budgetLevel(spent, limit),
  };
}

export function budgetStatus(
  budget: Budget, transactions: readonly Transaction[], month: string,
): BudgetStatus {
  return statusFor(budget, monthlyCategorySpend(transactions, budget.ledgerId, budget.categoryId, month));
}

/** Estado de todos los presupuestos del libro (para barras de progreso), en el orden recibido. */
export function budgetStatuses(
  budgets: readonly Budget[], transactions: readonly Transaction[], ledgerId: string, month: string,
): BudgetStatus[] {
  const spend = spendByCategory(transactions, ledgerId, month);
  return budgets
    .filter((budget) => budget.ledgerId === ledgerId)
    .map((budget) => statusFor(budget, spend.get(budget.categoryId) ?? 0));
}

/** Solo presupuestos en 'warning' o 'exceeded'. */
export function budgetAlerts(
  budgets: readonly Budget[], transactions: readonly Transaction[], ledgerId: string, month: string,
): BudgetStatus[] {
  return budgetStatuses(budgets, transactions, ledgerId, month).filter((status) => status.level !== 'ok');
}
