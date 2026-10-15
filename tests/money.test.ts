import {
  convertToBaseMinor, DOP_RATE_MICROS, formatMoney, parseAmountToMinor, rateToMicros,
  signedBaseAmount,
} from '../src/domain/money';

describe('money', () => {
  test.each([
    ['200', 20_000],
    ['1,200.50', 120_050],
    ['1.200,50', 120_050],
    ['RD$ 18,000', 1_800_000],
    ['US$50.25', 5_025],
    ['0.01', 1],
  ])('parsea %s a centavos', (text, expected) => {
    expect(parseAmountToMinor(text)).toBe(expected);
  });

  test('rechaza texto vacío', () => expect(() => parseAmountToMinor('')).toThrow());
  test('rechaza texto sin número', () => expect(() => parseAmountToMinor('pesos')).toThrow());
  test('DOP conserva el monto', () => expect(convertToBaseMinor(20_000, DOP_RATE_MICROS)).toBe(20_000));
  test('convierte USD a DOP con tasa entera', () => expect(convertToBaseMinor(10_000, 60_500_000)).toBe(605_000));
  test('redondea mitad hacia arriba', () => expect(convertToBaseMinor(1, 1_500_000)).toBe(2));
  test('convierte tasa decimal a micros', () => expect(rateToMicros('60.50')).toBe(60_500_000));
  test('reembolso cambia el signo en agregación', () => expect(signedBaseAmount({ amountBaseMinor: 2_000, isRefund: true })).toBe(-2_000));
  test('movimiento normal conserva signo', () => expect(signedBaseAmount({ amountBaseMinor: 2_000, isRefund: false })).toBe(2_000));
  test('rechaza tasa cero', () => expect(() => convertToBaseMinor(100, 0)).toThrow());
  test('formatea DOP', () => expect(formatMoney(20_000)).toContain('200'));
});

