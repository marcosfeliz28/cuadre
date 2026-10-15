import {
  MAX_SAFE_MINOR,
  convertToBaseMinor,
  decimalDigitsToMinor,
  formatRateMicros,
  parseAmountToMinor,
  percentOfMinor,
  ratioBasisPoints,
  rateToMicros,
} from '../src/domain/money';
import { assertAccountingDate } from '../src/domain/date';

describe('parseAmountToMinor estricto', () => {
  test.each([
    ['0', 0], ['5', 500], ['200.5', 20_050], ['200,50', 20_050], ['1,200', 120_000], ['1.200', 120_000],
    ['1,200.50', 120_050], ['1.200,50', 120_050], ['1,200,000', 120_000_000], ['1.200.000,5', 120_000_050],
    ['RD$ 18,000', 1_800_000], ['US$50.25', 5_025], ['  $ 1 200 ', 120_000], ['0.01', 1], ['0,99', 99], ['1,20', 120],
  ])('acepta %s', (text, expected) => expect(parseAmountToMinor(text)).toBe(expected));

  test.each([
    '12abc', 'abc12', '-5', '1e5', '12..5', '1,2,3', '1,200,50', '1.200.50', '1,200.5.0', '.50', ',50',
    '12.', '1,2000', '+5', '5-', '(5)', '1.2e3', '１２', '', '   ', 'pesos', '$', 'RD$',
  ])('rechaza %j', (text) => expect(() => parseAmountToMinor(text)).toThrow());

  test('rechaza monto sobre el máximo', () => expect(() => parseAmountToMinor('90000000000000')).toThrow());
});

describe('rateToMicros', () => {
  test.each([
    ['58.5', 58_500_000], ['58,5', 58_500_000], ['58.5000', 58_500_000], ['60.50', 60_500_000],
    ['59.123456', 59_123_456], ['1', 1_000_000], ['1000', 1_000_000_000], ['0.5', 500_000], ['0,000001', 1], ['1,000', 1_000_000],
  ])('convierte %s', (text, expected) => expect(rateToMicros(text)).toBe(expected));

  test.each(['0', '0.000000', '1.000,50', '58.1234567', '-58', '58abc', '', '5e1'])(
    'rechaza %j', (text) => expect(() => rateToMicros(text)).toThrow());

  test('ida y vuelta del formulario: tasa mostrada con 4 decimales vuelve igual (bug de la auditoría)', () => {
    const micros = 58_500_000;
    const shown = (micros / 1_000_000).toFixed(4);
    expect(rateToMicros(shown)).toBe(micros);
  });

  test('USD 100.00 a 58.5 sigue siendo 5.850,00 DOP tras editar sin cambiar nada', () => {
    const micros = rateToMicros((58_500_000 / 1_000_000).toFixed(4));
    expect(convertToBaseMinor(10_000, micros)).toBe(585_000);
  });

  test('formatRateMicros y rateToMicros son inversos', () => {
    for (const micros of [58_500_000, 59_123_456, 1_000_000, 1, 999_999_999]) {
      expect(rateToMicros(formatRateMicros(micros))).toBe(micros);
    }
  });

  test('rechaza tasas sobre 1000 DOP por USD (error de tecleo tipo "5850")', () => {
    expect(() => rateToMicros('5850')).toThrow('Tasa fuera de rango');
    expect(rateToMicros('1000')).toBe(1_000_000_000);
  });
});

describe('assertAccountingDate', () => {
  test.each(['2026-10-15', '2024-02-29', '2000-02-29', '2026-12-31', '2026-01-01', '2026-04-30'])('acepta %s',
    (d) => expect(() => assertAccountingDate(d)).not.toThrow());
  test.each(['2026-13-45', '2026-02-31', '2025-02-29', '2100-02-29', '2026-04-31', '2026-00-10', '2026-10-00',
    '2026-1-5', '26-10-15', '2026/10/15', '', 'hoy', '2026-10-15T00:00'])('rechaza %j',
    (d) => expect(() => assertAccountingDate(d)).toThrow());
});

describe('redondeo centralizado en money.ts (FC8)', () => {
  test('decimalDigitsToMinor: mitad hacia arriba, extra y tope', () => {
    expect(decimalDigitsToMinor('1', '005')).toEqual({ minor: 101, extra: true });
    expect(decimalDigitsToMinor('1', '004')).toEqual({ minor: 100, extra: true });
    expect(decimalDigitsToMinor('', '5')).toEqual({ minor: 50, extra: false });
    expect(decimalDigitsToMinor('12', '30')).toEqual({ minor: 1230, extra: false });
    expect(decimalDigitsToMinor('90000000001', '')).toBeNull();
    expect(decimalDigitsToMinor(String(MAX_SAFE_MINOR / 100), '')).toEqual({ minor: MAX_SAFE_MINOR, extra: false });
    expect(() => decimalDigitsToMinor('1a', '')).toThrow();
  });
  test('percentOfMinor: mitad hacia arriba, enteros y base negativa con floor', () => {
    expect(percentOfMinor(10_000, 18)).toBe(1_800);
    expect(percentOfMinor(5, 10)).toBe(1);
    expect(percentOfMinor(4, 10)).toBe(0);
    expect(percentOfMinor(0, 18)).toBe(0);
    expect(percentOfMinor(MAX_SAFE_MINOR, 18)).toBe(1_620_000_000_000);
    expect(percentOfMinor(-100, 18)).toBe(Math.floor((-100 * 18 + 50) / 100));
    expect(() => percentOfMinor(100, -1)).toThrow();
    expect(() => percentOfMinor(100, 1.5)).toThrow();
    expect(() => percentOfMinor(MAX_SAFE_MINOR + 1, 10)).toThrow();
  });
  test('ratioBasisPoints: puntos básicos con redondeo mitad hacia arriba', () => {
    expect(ratioBasisPoints(18, 100)).toBe(1_800);
    expect(ratioBasisPoints(1, 3)).toBe(3_333);
    expect(ratioBasisPoints(2, 3)).toBe(6_667);
    expect(ratioBasisPoints(100, 100)).toBe(10_000);
    expect(() => ratioBasisPoints(1, 0)).toThrow();
  });
});
