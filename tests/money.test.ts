import {
  convertToBaseMinor, DOP_RATE_MICROS, formatMinorForInput, formatMoney, formatRateMicros,
  parseAmountToMinor, rateToMicros, signedBaseAmount,
} from '../src/domain/money';

describe('money', () => {
  test.each([
    ['200', 20_000],
    ['1,200.50', 120_050],
    ['1.200,50', 120_050],
    ['RD$ 18,000.00', 1_800_000],
    ['US$50.25', 5_025],
    ['0.01', 1],
  ])('parsea %s a centavos', (text, expected) => {
    expect(parseAmountToMinor(text)).toBe(expected);
  });

  test('rechaza texto vacío', () => expect(() => parseAmountToMinor('')).toThrow());
  test('rechaza texto sin número', () => expect(() => parseAmountToMinor('pesos')).toThrow());
  test.each([
    '-100', '+100', 'abc200', '200abc', '1,2,3', '1.00.00',
    '1,200', '1.200', '10,555', '10.555', 'RD$ 10.555',
  ])('rechaza monto inválido o ambiguo %s', (text) => {
    expect(() => parseAmountToMinor(text)).toThrow();
  });
  test.each(['10,555', '10.555'])('explica cómo corregir el monto ambiguo %s', (text) => {
    expect(() => parseAmountToMinor(text)).toThrow(
      'Monto ambiguo: para miles usa 10555, 10,555.00 o 10.555,00; para decimales usa dos cifras, por ejemplo 10.55',
    );
  });
  test.each([
    ['1200', 120_000],
    ['1,200.00', 120_000],
    ['1.200,00', 120_000],
    ['10555', 1_055_500],
    ['10,555.00', 1_055_500],
    ['10.555,00', 1_055_500],
  ])('acepta intención explícita %s', (text, expected) => {
    expect(parseAmountToMinor(text)).toBe(expected);
  });
  test.each([
    [0, '0.00'],
    [1, '0.01'],
    [120_050, '1200.50'],
    [9_000_000_000_000, '90000000000.00'],
  ])('formatea %s centavos para edición sin flotantes', (minor, expected) => {
    const formatted = formatMinorForInput(minor as number);
    expect(formatted).toBe(expected);
    expect(parseAmountToMinor(formatted)).toBe(minor);
  });
  test('DOP conserva el monto', () => expect(convertToBaseMinor(20_000, DOP_RATE_MICROS)).toBe(20_000));
  test('convierte USD a DOP con tasa entera', () => expect(convertToBaseMinor(10_000, 60_500_000)).toBe(605_000));
  test('redondea mitad hacia arriba', () => expect(convertToBaseMinor(1, 1_500_000)).toBe(2));
  test('convierte tasa decimal a micros', () => expect(rateToMicros('60.50')).toBe(60_500_000));
  test.each([
    ['60', 60_000_000],
    ['60.0000', 60_000_000],
    ['60,123456', 60_123_456],
  ])('convierte tasa %s sin tratarla como monto', (text, expected) => {
    expect(rateToMicros(text)).toBe(expected);
  });
  test('editar US$10 a tasa 60 conserva RD$600', () => {
    const originalRate = 60_000_000;
    const fieldValue = formatRateMicros(originalRate);
    expect(convertToBaseMinor(1_000, rateToMicros(fieldValue))).toBe(60_000);
  });
  test.each([60_000_000, 60_500_000, 60_123_456])('formato de tasa conserva exactamente %s micros', (micros) => {
    expect(rateToMicros(formatRateMicros(micros))).toBe(micros);
  });
  test.each(['0', '-60', 'abc60', '60.1234567'])('rechaza tasa inválida %s', (text) => {
    expect(() => rateToMicros(text)).toThrow();
  });
  test('acepta tasa máxima de 1000', () => expect(rateToMicros('1000')).toBe(1_000_000_000));
  test.each(['1000.000001', '5850'])('rechaza tasa fuera del máximo %s', (text) => {
    expect(() => rateToMicros(text)).toThrow();
  });
  test('rechaza conversión con tasa directa fuera del máximo', () => {
    expect(() => convertToBaseMinor(100, 1_000_000_001)).toThrow();
  });
  test('reembolso cambia el signo en agregación', () => expect(signedBaseAmount({ amountBaseMinor: 2_000, isRefund: true })).toBe(-2_000));
  test('movimiento normal conserva signo', () => expect(signedBaseAmount({ amountBaseMinor: 2_000, isRefund: false })).toBe(2_000));
  test('rechaza tasa cero', () => expect(() => convertToBaseMinor(100, 0)).toThrow());
  test('formatea DOP', () => expect(formatMoney(20_000)).toContain('200'));
});

