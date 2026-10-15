import { generateRecurringTransactions, lastDayOfMonth, recurringDateFor } from '../src/domain/recurring';
import type { GenerateRecurringInput } from '../src/domain/recurring';
import type { RecurringRule } from '../src/domain/types';

const NOW = '2026-10-15T12:00:00.000Z';

function rule(overrides: Partial<RecurringRule> = {}): RecurringRule {
  return {
    id: 'r1', ledgerId: 'personal', flow: 'expense', categoryId: 'cat-rent', currency: 'DOP',
    amountMinor: 2_500_000, dayOfMonth: 5, startDate: '2026-10-01', isActive: true, ...overrides,
  };
}

function run(overrides: Partial<GenerateRecurringInput> = {}) {
  let n = 0;
  return generateRecurringTransactions({
    rules: [rule()],
    existingMonthsByRule: {},
    today: '2026-10-15',
    nowIso: NOW,
    newId: () => `id-${++n}`,
    fxRateMicrosFor: () => undefined,
    ...overrides,
  });
}

const dates = (r: ReturnType<typeof run>) => r.transactions.map((t) => t.date);
const months = (r: ReturnType<typeof run>) => r.transactions.map((t) => t.recurringMonth);

describe('recurring: calendario', () => {
  test('lastDayOfMonth: febrero normal, bisiesto, 100 y 400', () => {
    expect(lastDayOfMonth('2027-02')).toBe(28);
    expect(lastDayOfMonth('2028-02')).toBe(29);
    expect(lastDayOfMonth('2100-02')).toBe(28);
    expect(lastDayOfMonth('2000-02')).toBe(29);
  });
  test('lastDayOfMonth: meses de 30 y 31 días', () => {
    expect(lastDayOfMonth('2026-04')).toBe(30);
    expect(lastDayOfMonth('2026-11')).toBe(30);
    expect(lastDayOfMonth('2026-12')).toBe(31);
  });
  test('recurringDateFor: día 31 en abril -> 30', () => expect(recurringDateFor('2026-04', 31)).toBe('2026-04-30'));
  test('recurringDateFor: día 29 en febrero no bisiesto -> 28', () => expect(recurringDateFor('2027-02', 29)).toBe('2027-02-28'));
  test('recurringDateFor: día 29 en febrero bisiesto -> 29', () => expect(recurringDateFor('2028-02', 29)).toBe('2028-02-29'));
  test('recurringDateFor: día 30 en febrero bisiesto -> 29, no bisiesto -> 28', () => {
    expect(recurringDateFor('2028-02', 30)).toBe('2028-02-29');
    expect(recurringDateFor('2027-02', 30)).toBe('2027-02-28');
  });
  test('recurringDateFor: día 31 en febrero de 2100 (no bisiesto) -> 28 y 2000 -> 29', () => {
    expect(recurringDateFor('2100-02', 31)).toBe('2100-02-28');
    expect(recurringDateFor('2000-02', 31)).toBe('2000-02-29');
  });
  test('recurringDateFor: rechaza día 0, 32 y decimal', () => {
    expect(() => recurringDateFor('2026-10', 0)).toThrow();
    expect(() => recurringDateFor('2026-10', 32)).toThrow();
    expect(() => recurringDateFor('2026-10', 1.5)).toThrow();
  });
});

describe('recurring: generación', () => {
  test('regla que empieza este mes genera un solo movimiento', () => {
    const r = run();
    expect(dates(r)).toEqual(['2026-10-05']);
    expect(months(r)).toEqual(['2026-10']);
  });
  test('día 31 recorre enero, febrero (28) y marzo', () => {
    const r = run({ rules: [rule({ dayOfMonth: 31, startDate: '2027-01-01' })], today: '2027-03-10' });
    expect(dates(r)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });
  test('día 31 en año bisiesto 2028 da 29 de febrero', () => {
    const r = run({ rules: [rule({ dayOfMonth: 31, startDate: '2028-02-01' })], today: '2028-02-20' });
    expect(dates(r)).toEqual(['2028-02-29']);
  });
  test('día 30 febrero 2027 -> 28 y abril -> 30', () => {
    const r = run({ rules: [rule({ dayOfMonth: 30, startDate: '2027-02-01' })], today: '2027-04-01' });
    expect(dates(r)).toEqual(['2027-02-28', '2027-03-30', '2027-04-30']);
  });
  test('regla que empieza a mitad de año: de junio a octubre son 5 meses', () => {
    const r = run({ rules: [rule({ startDate: '2026-06-10' })] });
    expect(months(r)).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10']);
  });
  test('cruza el cambio de año', () => {
    const r = run({ rules: [rule({ startDate: '2025-11-01' })], today: '2026-02-03' });
    expect(months(r)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });
  test('nunca genera meses futuros', () => {
    const r = run({ rules: [rule({ startDate: '2026-11-01' })] });
    expect(r.transactions).toEqual([]);
  });
  test('en el mes actual genera aunque el día aún no llegue (fecha futura dentro del mes)', () => {
    const r = run({ rules: [rule({ dayOfMonth: 31, startDate: '2026-10-01' })], today: '2026-10-01' });
    expect(dates(r)).toEqual(['2026-10-31']);
  });
  test('endDate corta la generación al mes de endDate', () => {
    const r = run({ rules: [rule({ startDate: '2026-06-10', endDate: '2026-08-20' })] });
    expect(months(r)).toEqual(['2026-06', '2026-07', '2026-08']);
  });
  test('endDate futura no extiende más allá de hoy', () => {
    const r = run({ rules: [rule({ startDate: '2026-09-01', endDate: '2027-12-31' })] });
    expect(months(r)).toEqual(['2026-09', '2026-10']);
  });
  test('endDate anterior a startDate no genera nada', () => {
    const r = run({ rules: [rule({ startDate: '2026-08-01', endDate: '2026-05-01' })] });
    expect(r.transactions).toEqual([]);
  });
  test('regla inactiva no genera ni pide tasa ni trunca', () => {
    const r = run({ rules: [rule({ isActive: false, currency: 'USD', startDate: '2015-01-01' })] });
    expect(r).toEqual({ transactions: [], needsRate: [], truncated: [] });
  });
  test('campos de la transacción generada', () => {
    const r = run({ rules: [rule({ id: 'ra', flow: 'income', ledgerId: 'business', categoryId: 'cat-x', amountMinor: 123_456 })] });
    expect(r.transactions[0]).toEqual({
      id: 'id-1', ledgerId: 'business', flow: 'income', date: '2026-10-05', currency: 'DOP',
      amountMinor: 123_456, fxRateMicros: 1_000_000, amountBaseMinor: 123_456, categoryId: 'cat-x',
      description: 'Movimiento recurrente', source: 'manual', isRefund: false, recurringId: 'ra',
      recurringMonth: '2026-10', createdAt: NOW, updatedAt: NOW,
    });
  });
  test('ids se piden a la fábrica en orden', () => {
    const r = run({ rules: [rule({ startDate: '2026-08-01' })] });
    expect(r.transactions.map((t) => t.id)).toEqual(['id-1', 'id-2', 'id-3']);
  });
  test('varias reglas se procesan en orden y son independientes', () => {
    const r = run({
      rules: [rule({ id: 'a', startDate: '2026-09-01' }), rule({ id: 'b', startDate: '2026-10-01' })],
      existingMonthsByRule: { a: ['2026-09'] },
    });
    expect(r.transactions.map((t) => `${t.recurringId}:${t.recurringMonth}`)).toEqual(['a:2026-10', 'b:2026-10']);
  });
  test('no muta las entradas', () => {
    const rules = Object.freeze([Object.freeze(rule({ startDate: '2026-09-01' }))]);
    const existing = Object.freeze({ r1: Object.freeze(['2026-09']) });
    expect(() => run({ rules, existingMonthsByRule: existing })).not.toThrow();
  });
});

describe('recurring: idempotencia', () => {
  test('llamar dos veces no genera nada nuevo', () => {
    const rules = [rule({ startDate: '2026-06-10' })];
    const first = run({ rules });
    expect(first.transactions).toHaveLength(5);
    const second = run({ rules, existingMonthsByRule: { r1: months(first) as string[] } });
    expect(second.transactions).toEqual([]);
  });
  test('con meses ya existentes devuelve solo los faltantes', () => {
    const r = run({ rules: [rule({ startDate: '2026-06-10' })], existingMonthsByRule: { r1: ['2026-07', '2026-09'] } });
    expect(months(r)).toEqual(['2026-06', '2026-08', '2026-10']);
  });
  test('meses existentes de otra regla no cuentan', () => {
    const r = run({ existingMonthsByRule: { otra: ['2026-10'] } });
    expect(months(r)).toEqual(['2026-10']);
  });
  test('idempotente también con tope de recuperación', () => {
    const rules = [rule({ startDate: '2020-01-01' })];
    const first = run({ rules });
    const second = run({ rules, existingMonthsByRule: { r1: months(first) as string[] } });
    expect(second.transactions).toEqual([]);
  });
});

describe('recurring: tope de recuperación', () => {
  test('rango de 82 meses (2020-01..2026-10) genera los últimos 24 y reporta 58 omitidos', () => {
    const r = run({ rules: [rule({ startDate: '2020-01-01' })] });
    expect(r.transactions).toHaveLength(24);
    expect(months(r)[0]).toBe('2024-11');
    expect(months(r)[23]).toBe('2026-10');
    expect(r.truncated).toEqual([{ ruleId: 'r1', skippedMonths: 58 }]);
  });
  test('exactamente 24 meses no se trunca', () => {
    const r = run({ rules: [rule({ startDate: '2024-11-01' })] });
    expect(r.transactions).toHaveLength(24);
    expect(r.truncated).toEqual([]);
  });
  test('25 meses se trunca por 1', () => {
    const r = run({ rules: [rule({ startDate: '2024-10-01' })] });
    expect(r.transactions).toHaveLength(24);
    expect(months(r)[0]).toBe('2024-11');
    expect(r.truncated).toEqual([{ ruleId: 'r1', skippedMonths: 1 }]);
  });
  test('tope personalizado de 3 meses', () => {
    const r = run({ rules: [rule({ startDate: '2026-01-01' })], maxBackfillMonths: 3 });
    expect(months(r)).toEqual(['2026-08', '2026-09', '2026-10']);
    expect(r.truncated).toEqual([{ ruleId: 'r1', skippedMonths: 7 }]);
  });
  test('omitidos no cuentan los meses viejos que ya existen', () => {
    const r = run({
      rules: [rule({ startDate: '2026-01-01' })], maxBackfillMonths: 3,
      existingMonthsByRule: { r1: ['2026-01', '2026-02', '2026-03'] },
    });
    expect(r.truncated).toEqual([{ ruleId: 'r1', skippedMonths: 4 }]);
  });
  test('el tope se aplica contra endDate, no contra hoy', () => {
    const r = run({ rules: [rule({ startDate: '2020-01-01', endDate: '2021-12-15' })] });
    expect(r.transactions).toHaveLength(24);
    expect(months(r)[0]).toBe('2020-01');
    expect(r.truncated).toEqual([]);
  });
  test('maxBackfillMonths inválido lanza error', () => {
    expect(() => run({ maxBackfillMonths: 0 })).toThrow();
    expect(() => run({ maxBackfillMonths: 2.5 })).toThrow();
  });
});

describe('recurring: moneda', () => {
  test('DOP usa tasa 1_000_000 y no consulta la función de tasas', () => {
    const fx = jest.fn();
    const r = run({ fxRateMicrosFor: fx });
    expect(r.transactions[0]?.fxRateMicros).toBe(1_000_000);
    expect(fx).not.toHaveBeenCalled();
  });
  test('USD: 10_000 centavos (US$100) a 58.50 = 585_000 centavos DOP', () => {
    const fx = jest.fn().mockReturnValue(58_500_000);
    const r = run({ rules: [rule({ currency: 'USD', amountMinor: 10_000 })], fxRateMicrosFor: fx });
    expect(r.transactions[0]).toMatchObject({ currency: 'USD', amountMinor: 10_000, fxRateMicros: 58_500_000, amountBaseMinor: 585_000 });
    expect(fx).toHaveBeenCalledWith('USD', '2026-10-05');
  });
  test('USD: redondeo mitad hacia arriba (1 centavo * 58.50 = 58.5 -> 59)', () => {
    const r = run({ rules: [rule({ currency: 'USD', amountMinor: 1 })], fxRateMicrosFor: () => 58_500_000 });
    expect(r.transactions[0]?.amountBaseMinor).toBe(59);
  });
  test('USD: la tasa se consulta con la fecha de cada movimiento', () => {
    const rates: Record<string, number> = { '2026-08-31': 60_000_000, '2026-09-30': 61_000_000, '2026-10-31': 62_000_000 };
    const r = run({
      rules: [rule({ currency: 'USD', amountMinor: 100, dayOfMonth: 31, startDate: '2026-08-01' })],
      fxRateMicrosFor: (_c, date) => rates[date],
    });
    expect(r.transactions.map((t) => t.amountBaseMinor)).toEqual([6_000, 6_100, 6_200]);
  });
  test('USD sin tasa: no inventa, devuelve la regla en needsRate', () => {
    const usd = rule({ id: 'u', currency: 'USD' });
    const r = run({ rules: [usd] });
    expect(r.transactions).toEqual([]);
    expect(r.needsRate).toEqual([usd]);
  });
  test('USD con tasa 0, negativa o decimal se trata como faltante', () => {
    for (const bad of [0, -5, 58.5, Number.NaN, null]) {
      const r = run({ rules: [rule({ currency: 'USD' })], fxRateMicrosFor: () => bad });
      expect(r.transactions).toEqual([]);
      expect(r.needsRate).toHaveLength(1);
    }
  });
  test('regla DOP se genera aunque otra USD no tenga tasa', () => {
    const r = run({ rules: [rule({ id: 'd' }), rule({ id: 'u', currency: 'USD' })] });
    expect(r.transactions.map((t) => t.recurringId)).toEqual(['d']);
    expect(r.needsRate.map((x) => x.id)).toEqual(['u']);
  });
  test('USD con tasa solo en algunos meses: genera esos y marca la regla', () => {
    const r = run({
      rules: [rule({ id: 'u', currency: 'USD', amountMinor: 100, startDate: '2026-09-01' })],
      fxRateMicrosFor: (_c, date) => (date.startsWith('2026-10') ? 60_000_000 : undefined),
    });
    expect(months(r)).toEqual(['2026-10']);
    expect(r.needsRate.map((x) => x.id)).toEqual(['u']);
  });
  test('USD con mes existente no pide tasa para ese mes', () => {
    const fx = jest.fn();
    const r = run({ rules: [rule({ id: 'u', currency: 'USD' })], existingMonthsByRule: { u: ['2026-10'] }, fxRateMicrosFor: fx });
    expect(r.needsRate).toEqual([]);
    expect(fx).not.toHaveBeenCalled();
  });
});

describe('recurring: montos grandes y validación', () => {
  test('monto DOP en MAX_SAFE_MINOR se conserva', () => {
    const r = run({ rules: [rule({ amountMinor: 9_000_000_000_000 })] });
    expect(r.transactions[0]?.amountBaseMinor).toBe(9_000_000_000_000);
  });
  test('USD en MAX_SAFE_MINOR con tasa 1.0 se conserva; con tasa 2.0 desborda y lanza', () => {
    const big = rule({ currency: 'USD', amountMinor: 9_000_000_000_000 });
    expect(run({ rules: [big], fxRateMicrosFor: () => 1_000_000 }).transactions[0]?.amountBaseMinor).toBe(9_000_000_000_000);
    expect(() => run({ rules: [big], fxRateMicrosFor: () => 2_000_000 })).toThrow();
  });
  test('monto negativo lanza error', () => {
    expect(() => run({ rules: [rule({ amountMinor: -1 })] })).toThrow();
  });
  test('dayOfMonth inválido lanza error', () => {
    expect(() => run({ rules: [rule({ dayOfMonth: 0 })] })).toThrow();
    expect(() => run({ rules: [rule({ dayOfMonth: 32 })] })).toThrow();
  });
  test('fechas inválidas lanzan error (today y startDate)', () => {
    expect(() => run({ today: '2026-10' })).toThrow();
    expect(() => run({ rules: [rule({ startDate: '2026-02-30' })] })).toThrow();
    expect(() => run({ rules: [rule({ endDate: '2026-13-01' })] })).toThrow();
  });
});

describe('fechas de reglas alineadas con el dominio', () => {
  test('startDate con año 0000 se rechaza', () => {
    const rule = { id: 'r1', ledgerId: 'personal', flow: 'expense', currency: 'DOP', amountMinor: 100, categoryId: 'c', description: 'x', dayOfMonth: 1, startDate: '0000-01-01', isActive: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
    expect(() =>
      generateRecurringTransactions({
        rules: [rule as never], existingMonthsByRule: {}, today: '2026-10-15', nowIso: '2026-10-15T00:00:00.000Z',
        newId: () => 'id', fxRateMicrosFor: () => 1_000_000,
      }),
    ).toThrow('startDate inválida');
  });
});
