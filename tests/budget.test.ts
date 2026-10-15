import {
  budgetAlerts, budgetLevel, budgetStatus, budgetStatuses, monthlyCategorySpend, percentBp,
  PERCENT_BP_UNBOUNDED,
} from '../src/domain/budget';
import type { Budget, Transaction } from '../src/domain/types';

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx', ledgerId: 'personal', flow: 'expense', date: '2026-10-14', currency: 'DOP',
    amountMinor: 10_000, fxRateMicros: 1_000_000, amountBaseMinor: 10_000, categoryId: 'food',
    description: '', source: 'manual', isRefund: false,
    createdAt: '2026-10-14T00:00:00Z', updatedAt: '2026-10-14T00:00:00Z', ...overrides,
  };
}

function budget(limit: number, overrides: Partial<Budget> = {}): Budget {
  return { id: 'b1', ledgerId: 'personal', categoryId: 'food', monthlyLimitBaseMinor: limit, ...overrides };
}

const spend = (txs: Transaction[]) => monthlyCategorySpend(txs, 'personal', 'food', '2026-10');
const MAX = 9_000_000_000_000;

describe('budget: gasto del mes', () => {
  test('suma gastos de la categoría en el mes', () => {
    expect(spend([tx({ id: '1', amountBaseMinor: 1_000 }), tx({ id: '2', amountBaseMinor: 2_500 })])).toBe(3_500);
  });
  test('sin movimientos es 0', () => expect(spend([])).toBe(0));
  test('ignora otro mes (31 sep y 1 nov)', () => {
    expect(spend([tx({ date: '2026-09-30' }), tx({ date: '2026-11-01' })])).toBe(0);
  });
  test('incluye primer y último día del mes', () => {
    expect(spend([tx({ id: '1', date: '2026-10-01', amountBaseMinor: 100 }), tx({ id: '2', date: '2026-10-31', amountBaseMinor: 200 })])).toBe(300);
  });
  test('ignora ingresos', () => {
    expect(spend([tx({ flow: 'income' })])).toBe(0);
  });
  test('ignora otras categorías', () => {
    expect(spend([tx({ categoryId: 'other' })])).toBe(0);
  });
  test('excluye borrados lógicamente', () => {
    expect(spend([tx({ id: '1', amountBaseMinor: 5_000 }), tx({ id: '2', amountBaseMinor: 9_000, deletedAt: '2026-10-15T00:00:00Z' })])).toBe(5_000);
  });
  test('los reembolsos restan', () => {
    expect(spend([tx({ id: '1', amountBaseMinor: 10_000 }), tx({ id: '2', amountBaseMinor: 3_000, isRefund: true })])).toBe(7_000);
  });
  test('reembolso borrado no resta', () => {
    expect(spend([tx({ id: '1', amountBaseMinor: 10_000 }), tx({ id: '2', amountBaseMinor: 3_000, isRefund: true, deletedAt: 'x' })])).toBe(10_000);
  });
  test('neto negativo por reembolsos se trata como 0', () => {
    expect(spend([tx({ id: '1', amountBaseMinor: 1_000 }), tx({ id: '2', amountBaseMinor: 4_000, isRefund: true })])).toBe(0);
  });
  test('aislado por libro: Negocio no entra en Personal', () => {
    const txs = [tx({ id: '1', amountBaseMinor: 1_000 }), tx({ id: '2', ledgerId: 'business', amountBaseMinor: 99_000 })];
    expect(spend(txs)).toBe(1_000);
    expect(monthlyCategorySpend(txs, 'business', 'food', '2026-10')).toBe(99_000);
  });
  test('usa amountBaseMinor (USD ya convertido)', () => {
    expect(spend([tx({ currency: 'USD', amountMinor: 1_000, fxRateMicros: 60_000_000, amountBaseMinor: 60_000 })])).toBe(60_000);
  });
  test('mes inválido lanza error', () => {
    expect(() => monthlyCategorySpend([], 'personal', 'food', '2026-13')).toThrow();
    expect(() => monthlyCategorySpend([], 'personal', 'food', '2026-1')).toThrow();
  });
});

describe('budget: porcentaje y niveles', () => {
  test('0% es ok', () => expect(budgetStatus(budget(10_000), [], '2026-10')).toMatchObject({ percentBp: 0, level: 'ok' }));
  test('79.99% (7999/10000) es ok con 7999 bp', () => {
    expect(percentBp(7_999, 10_000)).toBe(7_999);
    expect(budgetLevel(7_999, 10_000)).toBe('ok');
  });
  test('79.9999% (799_999/1_000_000) sigue siendo ok', () => {
    expect(percentBp(799_999, 1_000_000)).toBe(7_999);
    expect(budgetLevel(799_999, 1_000_000)).toBe('ok');
  });
  test('80% exacto es warning', () => {
    expect(percentBp(8_000, 10_000)).toBe(8_000);
    expect(budgetLevel(8_000, 10_000)).toBe('warning');
  });
  test('80% exacto con límite no múltiplo de 100 (4 de 5) es warning', () => {
    expect(budgetLevel(4, 5)).toBe('warning');
  });
  test('99.99% (9999/10000) es warning', () => {
    expect(percentBp(9_999, 10_000)).toBe(9_999);
    expect(budgetLevel(9_999, 10_000)).toBe('warning');
  });
  test('100% exacto es exceeded', () => {
    expect(percentBp(10_000, 10_000)).toBe(10_000);
    expect(budgetLevel(10_000, 10_000)).toBe('exceeded');
  });
  test('150% es exceeded con 15000 bp', () => {
    expect(percentBp(15_000, 10_000)).toBe(15_000);
    expect(budgetLevel(15_000, 10_000)).toBe('exceeded');
  });
  test('1/3 trunca: 3333 bp', () => expect(percentBp(1, 3)).toBe(3_333));
  test('2/3 trunca: 6666 bp', () => expect(percentBp(2, 3)).toBe(6_666));
  test('estado completo en warning: gastado 8_500 de 10_000', () => {
    const s = budgetStatus(budget(10_000), [tx({ amountBaseMinor: 8_500 })], '2026-10');
    expect(s).toEqual({
      budgetId: 'b1', categoryId: 'food', spentBaseMinor: 8_500, limitBaseMinor: 10_000,
      remainingBaseMinor: 1_500, exceededByBaseMinor: 0, percentBp: 8_500, level: 'warning',
    });
  });
  test('estado excedido: gastado 12_000 de 10_000', () => {
    const s = budgetStatus(budget(10_000), [tx({ amountBaseMinor: 12_000 })], '2026-10');
    expect(s).toMatchObject({ remainingBaseMinor: 0, exceededByBaseMinor: 2_000, percentBp: 12_000, level: 'exceeded' });
  });
  test('un reembolso puede bajar un presupuesto de exceeded a warning', () => {
    const txs = [tx({ id: '1', amountBaseMinor: 11_000 }), tx({ id: '2', amountBaseMinor: 2_000, isRefund: true })];
    expect(budgetStatus(budget(10_000), txs, '2026-10')).toMatchObject({ spentBaseMinor: 9_000, level: 'warning' });
  });
  test('rechaza límite negativo o decimal', () => {
    expect(() => percentBp(1, -1)).toThrow();
    expect(() => percentBp(1, 1.5)).toThrow();
    expect(() => percentBp(-1, 10)).toThrow();
  });
});

describe('budget: límite en cero (decisión: sin margen)', () => {
  test('límite 0 y gasto 0 -> ok, 0 bp', () => {
    expect(budgetStatus(budget(0), [], '2026-10')).toMatchObject({ percentBp: 0, level: 'ok', remainingBaseMinor: 0, exceededByBaseMinor: 0 });
  });
  test('límite 0 y gasto > 0 -> exceeded, bp sin tope', () => {
    expect(budgetStatus(budget(0), [tx({ amountBaseMinor: 1 })], '2026-10')).toMatchObject({
      percentBp: PERCENT_BP_UNBOUNDED, level: 'exceeded', exceededByBaseMinor: 1,
    });
  });
  test('límite 0 con neto negativo por reembolso -> ok', () => {
    expect(budgetStatus(budget(0), [tx({ amountBaseMinor: 1, isRefund: true })], '2026-10').level).toBe('ok');
  });
});

describe('budget: montos grandes (MAX_SAFE_MINOR)', () => {
  test('límite y gasto en MAX -> 10000 bp exceeded', () => {
    expect(percentBp(MAX, MAX)).toBe(10_000);
    expect(budgetLevel(MAX, MAX)).toBe('exceeded');
  });
  test('MAX - 1 de MAX -> 9999 bp warning', () => {
    expect(percentBp(MAX - 1, MAX)).toBe(9_999);
    expect(budgetLevel(MAX - 1, MAX)).toBe('warning');
  });
  test('80% exacto de MAX (7.2e12) -> warning; un centavo menos -> ok', () => {
    expect(budgetLevel(7_200_000_000_000, MAX)).toBe('warning');
    expect(budgetLevel(7_199_999_999_999, MAX)).toBe('ok');
  });
  test('gasto MAX con límite 1 se limita sin perder seguridad entera', () => {
    expect(percentBp(MAX, 1)).toBe(PERCENT_BP_UNBOUNDED);
    expect(Number.isSafeInteger(percentBp(MAX, 1))).toBe(true);
  });
  test('suma de dos movimientos que da 1.8e13 no pierde precisión', () => {
    const txs = [tx({ id: '1', amountBaseMinor: MAX }), tx({ id: '2', amountBaseMinor: MAX })];
    expect(spend(txs)).toBe(18_000_000_000_000);
  });
});

describe('budget: lista y alertas', () => {
  const budgets: Budget[] = [
    budget(10_000, { id: 'b-food', categoryId: 'food' }),
    budget(10_000, { id: 'b-transport', categoryId: 'transport' }),
    budget(10_000, { id: 'b-fun', categoryId: 'fun' }),
    budget(10_000, { id: 'b-biz', categoryId: 'food', ledgerId: 'business' }),
  ];
  const txs = [
    tx({ id: '1', categoryId: 'food', amountBaseMinor: 10_000 }),
    tx({ id: '2', categoryId: 'transport', amountBaseMinor: 8_000 }),
    tx({ id: '3', categoryId: 'fun', amountBaseMinor: 7_999 }),
    tx({ id: '4', ledgerId: 'business', categoryId: 'food', amountBaseMinor: 500_000 }),
  ];
  test('budgetStatuses devuelve todos los del libro, en orden, sin los del otro libro', () => {
    const r = budgetStatuses(budgets, txs, 'personal', '2026-10');
    expect(r.map((s) => [s.budgetId, s.level])).toEqual([['b-food', 'exceeded'], ['b-transport', 'warning'], ['b-fun', 'ok']]);
  });
  test('budgetAlerts devuelve solo warning y exceeded', () => {
    const r = budgetAlerts(budgets, txs, 'personal', '2026-10');
    expect(r.map((s) => s.budgetId)).toEqual(['b-food', 'b-transport']);
  });
  test('alertas de Negocio no se mezclan con Personal', () => {
    const r = budgetAlerts(budgets, txs, 'business', '2026-10');
    expect(r.map((s) => [s.budgetId, s.spentBaseMinor])).toEqual([['b-biz', 500_000]]);
  });
  test('sin alertas devuelve lista vacía', () => {
    expect(budgetAlerts(budgets, [], 'personal', '2026-10')).toEqual([]);
  });
  test('gastos de otro mes no generan alertas', () => {
    expect(budgetAlerts(budgets, txs, 'personal', '2026-09')).toEqual([]);
  });
  test('movimientos borrados no generan alertas', () => {
    const deleted = txs.map((t) => ({ ...t, deletedAt: '2026-10-15T00:00:00Z' }));
    expect(budgetAlerts(budgets, deleted, 'personal', '2026-10')).toEqual([]);
  });
  test('categoría sin presupuesto no aparece', () => {
    expect(budgetStatuses([budget(10_000, { categoryId: 'x' })], txs, 'personal', '2026-10')[0]).toMatchObject({ spentBaseMinor: 0, level: 'ok' });
  });
  test('no muta las entradas', () => {
    const frozenTxs = Object.freeze(txs.map((t) => Object.freeze({ ...t })));
    const frozenBudgets = Object.freeze(budgets.map((b) => Object.freeze({ ...b })));
    expect(() => budgetAlerts(frozenBudgets, frozenTxs, 'personal', '2026-10')).not.toThrow();
  });
});
