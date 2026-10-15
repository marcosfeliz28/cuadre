import { signedBaseAmount } from './money';
import type { Category, CategoryTotal, Currency, CurrencyFlowSummary, MonthlySummary, Transaction } from './types';

export function accountingMonth(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Fecha contable inválida');
  return date.slice(0, 7);
}

export function activeTransactions(
  transactions: Transaction[],
  ledgerId: string,
  month: string,
): Transaction[] {
  return transactions.filter(
    (item) => !item.deletedAt && item.ledgerId === ledgerId && accountingMonth(item.date) === month,
  );
}

export function totalsByCategory(
  transactions: Transaction[],
  ledgerId: string,
  month: string,
): CategoryTotal[] {
  const totals = new Map<string, CategoryTotal>();
  for (const item of activeTransactions(transactions, ledgerId, month)) {
    const current = totals.get(item.categoryId) ?? {
      categoryId: item.categoryId,
      amountBaseMinor: 0,
      transactionCount: 0,
    };
    current.amountBaseMinor += signedBaseAmount(item);
    current.transactionCount += 1;
    totals.set(item.categoryId, current);
  }
  return [...totals.values()];
}

export function monthlySummary(
  transactions: Transaction[],
  categories: Category[],
  ledgerId: string,
  month: string,
): MonthlySummary {
  const categoryMap = new Map(categories.map((item) => [item.id, item]));
  const result: MonthlySummary = {
    incomeBaseMinor: 0,
    fixedExpenseBaseMinor: 0,
    variableExpenseBaseMinor: 0,
    netBaseMinor: 0,
  };
  for (const item of activeTransactions(transactions, ledgerId, month)) {
    const category = categoryMap.get(item.categoryId);
    if (!category) continue;
    const amount = signedBaseAmount(item);
    if (item.flow === 'income') result.incomeBaseMinor += amount;
    else if (category.kind === 'fixed') result.fixedExpenseBaseMinor += amount;
    else result.variableExpenseBaseMinor += amount;
  }
  result.netBaseMinor =
    result.incomeBaseMinor - result.fixedExpenseBaseMinor - result.variableExpenseBaseMinor;
  return result;
}

export function monthlySummaryByCurrency(
  transactions: Transaction[], ledgerId: string, month: string,
): CurrencyFlowSummary[] {
  return (['DOP', 'USD'] as Currency[]).map((currency) => {
    let incomeMinor = 0;
    let expenseMinor = 0;
    for (const item of activeTransactions(transactions, ledgerId, month)) {
      if (item.currency !== currency) continue;
      const amount = item.isRefund ? -item.amountMinor : item.amountMinor;
      if (item.flow === 'income') incomeMinor += amount;
      else expenseMinor += amount;
    }
    return { currency, incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor };
  });
}

