import { accountingMonth, activeTransactions, monthlySummary, monthlySummaryByCurrency, totalsByCategory } from '../src/domain/aggregates';
import type { Category, Transaction } from '../src/domain/types';

const categories: Category[] = [
  { id: 'fixed', ledgerId: 'personal', flow: 'expense', kind: 'fixed', name: 'Fijo', icon: '', color: '#000', keywords: [], isArchived: false },
  { id: 'variable', ledgerId: 'personal', flow: 'expense', kind: 'variable', name: 'Variable', icon: '', color: '#000', keywords: [], isArchived: false },
  { id: 'income', ledgerId: 'personal', flow: 'income', kind: 'fixed', name: 'Ingreso', icon: '', color: '#000', keywords: [], isArchived: false },
  { id: 'business-income', ledgerId: 'business', flow: 'income', kind: 'variable', name: 'Ventas', icon: '', color: '#000', keywords: [], isArchived: false },
];

function tx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'tx', ledgerId: 'personal', flow: 'expense', date: '2026-10-14', currency: 'DOP',
    amountMinor: 10_000, fxRateMicros: 1_000_000, amountBaseMinor: 10_000,
    categoryId: 'variable', description: '', source: 'manual', isRefund: false,
    createdAt: '2026-10-14T00:00:00Z', updatedAt: '2026-10-14T00:00:00Z', ...overrides,
  };
}

describe('aggregates', () => {
  test('deriva mes de fecha', () => expect(accountingMonth('2026-10-14')).toBe('2026-10'));
  test('rechaza fecha incompleta', () => expect(() => accountingMonth('2026-10')).toThrow());
  test.each(['2026-02-29', '2026-02-30', '2026-13-01', '2026-00-10', '2026-04-31'])('rechaza fecha imposible %s', (date) => {
    expect(() => accountingMonth(date)).toThrow();
  });
  test('acepta día bisiesto real', () => expect(accountingMonth('2028-02-29')).toBe('2028-02'));
  test('filtra otro mes', () => expect(activeTransactions([tx({ date: '2026-09-30' })], 'personal', '2026-10')).toHaveLength(0));
  test('filtra otro libro', () => expect(activeTransactions([tx({ ledgerId: 'business' })], 'personal', '2026-10')).toHaveLength(0));
  test('filtra borrado lógico', () => expect(activeTransactions([tx({ deletedAt: '2026-10-15T00:00:00Z' })], 'personal', '2026-10')).toHaveLength(0));
  test('agrupa por categoría', () => {
    const result = totalsByCategory([tx({ id: '1' }), tx({ id: '2', amountBaseMinor: 5_000 })], 'personal', '2026-10');
    expect(result).toEqual([{ categoryId: 'variable', amountBaseMinor: 15_000, transactionCount: 2 }]);
  });
  test('resta reembolsos', () => {
    const result = totalsByCategory([tx({ id: '1' }), tx({ id: '2', amountBaseMinor: 2_000, isRefund: true })], 'personal', '2026-10');
    expect(result[0]?.amountBaseMinor).toBe(8_000);
  });
  test('separa fijos y variables', () => {
    const result = monthlySummary([
      tx({ id: '1', categoryId: 'fixed', amountBaseMinor: 30_000 }),
      tx({ id: '2', categoryId: 'variable', amountBaseMinor: 10_000 }),
    ], categories, 'personal', '2026-10');
    expect(result.fixedExpenseBaseMinor).toBe(30_000);
    expect(result.variableExpenseBaseMinor).toBe(10_000);
  });
  test('calcula balance', () => {
    const result = monthlySummary([
      tx({ id: '1', flow: 'income', categoryId: 'income', amountBaseMinor: 100_000 }),
      tx({ id: '2', categoryId: 'fixed', amountBaseMinor: 30_000 }),
      tx({ id: '3', categoryId: 'variable', amountBaseMinor: 10_000 }),
    ], categories, 'personal', '2026-10');
    expect(result.netBaseMinor).toBe(60_000);
  });
  test('no mezcla negocio con personal', () => {
    const result = monthlySummary([
      tx({ id: '1', flow: 'income', categoryId: 'income', amountBaseMinor: 100_000 }),
      tx({ id: '2', ledgerId: 'business', flow: 'income', categoryId: 'business-income', amountBaseMinor: 900_000 }),
    ], categories, 'personal', '2026-10');
    expect(result.incomeBaseMinor).toBe(100_000);
  });
  test('presenta el balance original separado por DOP y USD', () => {
    const result = monthlySummaryByCurrency([
      tx({ id: '1', flow: 'income', categoryId: 'income', currency: 'DOP', amountMinor: 100_000 }),
      tx({ id: '2', currency: 'USD', amountMinor: 2_000, amountBaseMinor: 120_000 }),
      tx({ id: '3', currency: 'USD', amountMinor: 500, amountBaseMinor: 30_000, isRefund: true }),
    ], 'personal', '2026-10');
    expect(result).toEqual([
      { currency: 'DOP', incomeMinor: 100_000, expenseMinor: 0, netMinor: 100_000 },
      { currency: 'USD', incomeMinor: 0, expenseMinor: 1_500, netMinor: -1_500 },
    ]);
  });
});

