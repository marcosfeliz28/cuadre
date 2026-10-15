import {
  excelSerialToIso, numberToMinor, parseAmountCell, parseCurrencyCell, parseDateCell,
} from '../src/domain/importer';

describe('importador: montos de texto', () => {
  test.each([
    ['1,200.50', 120_050, false],
    ['RD$ 1,200.50', 120_050, false],
    ['1.200,50', 120_050, false],
    ['(500.00)', 50_000, true],
    ['-500', 50_000, true],
    ['500-', 50_000, true],
    ['(-500)', 50_000, true],
    ['−500', 50_000, true],
    ['+75', 7_500, false],
    ['0.01', 1, false],
    ['US$ 50', 5_000, false],
    ['  RD$ -1,000.00 ', 100_000, true],
  ])('%s -> %i centavos (negativo=%s)', (text, minor, negative) => {
    const r = parseAmountCell(text);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.minor).toBe(minor);
      expect(r.negative).toBe(negative);
      expect(r.extraDecimals).toBe(false);
    }
  });

  test('símbolo US$ da pista de moneda USD', () => {
    const r = parseAmountCell('US$ 50');
    expect(r.ok && r.currencyHint).toBe('USD');
  });

  test('símbolo RD$ da pista de moneda DOP', () => {
    const r = parseAmountCell('RD$ 50');
    expect(r.ok && r.currencyHint).toBe('DOP');
  });

  test('sin símbolo no hay pista', () => {
    const r = parseAmountCell('50');
    expect(r.ok && r.currencyHint).toBeUndefined();
  });

  test.each(['abc', '12abc', '1.2.3', 'RD$', '1e5', '--5', '99,999,999,999.99'])('texto ilegible %s', (text) => {
    const r = parseAmountCell(text);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.blank).toBe(false);
  });

  test.each([[''], ['   '], [null], [undefined]])('celda en blanco %p', (cell) => {
    const r = parseAmountCell(cell);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.blank).toBe(true);
  });

  test('más de 2 decimales en texto se redondea mitad hacia arriba y avisa', () => {
    const r = parseAmountCell('1200.505');
    expect(r.ok && r.minor).toBe(120_051);
    expect(r.ok && r.extraDecimals).toBe(true);
  });

  test('12.345 se lee como miles, igual que money.ts', () => {
    const r = parseAmountCell('12.345');
    expect(r.ok && r.minor).toBe(1_234_500);
  });
});

describe('importador: celdas numéricas JS sin artefactos de float', () => {
  test.each([
    ['0.1 + 0.2', 0.1 + 0.2, 30, false],
    ['19.99', 19.99, 1_999, false],
    ['4.35 (4.35*100 = 434.99999999999994)', 4.35, 435, false],
    ['1.15 (1.15*100 = 114.99999999999999)', 1.15, 115, false],
    ['8.2', 8.2, 820, false],
    ['0.07', 0.07, 7, false],
    ['1200.5', 1200.5, 120_050, false],
    ['1000', 1000, 100_000, false],
    ['0', 0, 0, false],
    ['2.675 - 2.67 ruido', 0.1 * 3, 30, false],
  ])('%s', (_label, value, minor, extra) => {
    const r = numberToMinor(value);
    expect(r).toEqual({ ok: true, minor, negative: false, extraDecimals: extra });
  });

  test('1.005 son 3 decimales reales: 101 centavos y aviso', () => {
    expect(numberToMinor(1.005)).toEqual({ ok: true, minor: 101, negative: false, extraDecimals: true });
  });

  test('1200.4999999 redondea a 120050 y avisa', () => {
    expect(numberToMinor(1200.4999999)).toEqual({ ok: true, minor: 120_050, negative: false, extraDecimals: true });
  });

  test('0.125 (decimales reales) redondea mitad hacia arriba a 13', () => {
    expect(numberToMinor(0.125)).toEqual({ ok: true, minor: 13, negative: false, extraDecimals: true });
  });

  test('negativo se devuelve como signo aparte y monto >= 0', () => {
    expect(numberToMinor(-12.5)).toEqual({ ok: true, minor: 1_250, negative: true, extraDecimals: false });
  });

  test('valor minúsculo no produce centavos pero avisa', () => {
    expect(numberToMinor(1e-9)).toEqual({ ok: true, minor: 0, negative: false, extraDecimals: true });
  });

  test.each([[NaN], [Infinity], [-Infinity], [1e12]])('%p es rechazado', (value) => {
    expect(numberToMinor(value).ok).toBe(false);
  });

  test('parseAmountCell usa la misma conversión para números', () => {
    const r = parseAmountCell(0.1 + 0.2);
    expect(r.ok && r.minor).toBe(30);
  });

  test('el máximo seguro de money.ts es aceptado', () => {
    expect(numberToMinor(90_000_000_000)).toEqual({ ok: true, minor: 9_000_000_000_000, negative: false, extraDecimals: false });
  });
});

describe('importador: monedas', () => {
  test.each([
    ['DOP', 'DOP'], ['RD$', 'DOP'], ['pesos', 'DOP'], ['Peso Dominicano', 'DOP'],
    ['USD', 'USD'], ['US$', 'USD'], ['Dólares', 'USD'], ['usd ', 'USD'],
  ])('%s -> %s', (cell, expected) => expect(parseCurrencyCell(cell)).toBe(expected));

  test.each([['EUR'], ['???'], ['']])('%p no se reconoce', (cell) => expect(parseCurrencyCell(cell)).toBeNull());
});

describe('importador: fechas', () => {
  const ok = (cell: string | number, order?: 'dmy' | 'mdy') => {
    const r = parseDateCell(cell, order);
    return r && r.ok ? r.iso : r;
  };

  test.each([
    ['05/10/2026', '2026-10-05'],
    ['5/10/26', '2026-10-05'],
    ['2026-10-05', '2026-10-05'],
    ['2026/10/05', '2026-10-05'],
    ['05-10-2026', '2026-10-05'],
    ['05.10.2026', '2026-10-05'],
    ['20261005', '2026-10-05'],
    ['5 oct 2026', '2026-10-05'],
    ['5 de octubre de 2026', '2026-10-05'],
    ['5-oct-2026', '2026-10-05'],
    ['Oct 5, 2026', '2026-10-05'],
    ['5 Octubre 2026', '2026-10-05'],
    ['5 sept 2026', '2026-09-05'],
    ['1 ene 2027', '2027-01-01'],
    ['31 dic 2026', '2026-12-31'],
    ['2026-10-05 14:30', '2026-10-05'],
    ['05/10/2026 14:30:15', '2026-10-05'],
    ['2026-10-05T14:30:00', '2026-10-05'],
    ['29/02/2024', '2024-02-29'],
  ])('%s -> %s', (text, iso) => expect(ok(text)).toBe(iso));

  test.each([
    [46300, '2026-10-05'],
    [46301.75, '2026-10-06'],
    [46310, '2026-10-15'],
    [46387, '2026-12-31'],
    [45351, '2024-02-29'],
    [20261005, '2026-10-05'],
  ])('número %p -> %s (serie de Excel base 1899-12-30 o AAAAMMDD)', (n, iso) => expect(ok(n)).toBe(iso));

  test('excelSerialToIso fuera de rango devuelve null', () => {
    expect(excelSerialToIso(5)).toBeNull();
    expect(excelSerialToIso(99_999)).toBeNull();
    expect(excelSerialToIso(NaN)).toBeNull();
  });

  test.each(['ayer', '32/01/2026', '00/10/2026', '29/02/2026', '31/04/2026', '5 foo 2026', '13/13/2026', '2026-13-01'])(
    'fecha inválida %s',
    (text) => expect(parseDateCell(text)).toMatchObject({ ok: false }),
  );

  test('números que no son fecha son inválidos', () => {
    expect(parseDateCell(12_345)).toMatchObject({ ok: false });
    expect(parseDateCell(99_999_999)).toMatchObject({ ok: false });
  });

  test.each([[''], ['  '], [null], [undefined]])('blanco %p -> null', (cell) => expect(parseDateCell(cell)).toBeNull());

  test('por defecto dd/mm', () => expect(ok('03/04/2026')).toBe('2026-04-03'));
  test('con orden mdy se lee mm/dd', () => expect(ok('03/04/2026', 'mdy')).toBe('2026-03-04'));
  test('10/25/2026 es inválida en dmy y devuelve el par', () => {
    expect(parseDateCell('10/25/2026')).toEqual({ ok: false, numericPair: [10, 25] });
  });
  test('10/25/2026 es válida en mdy', () => expect(ok('10/25/2026', 'mdy')).toBe('2026-10-25'));
});

describe('parseAmountCell: moneda y espacios solo en posiciones admitidas', () => {
  test.each(['1USD200', '1 2', '1RD$200', '12 USD 34', '1 20', '1  200', '1 2000', 'US$1 2', '$ 1 2.50'])(
    'rechaza "%s"', (input) => {
      expect(parseAmountCell(input).ok).toBe(false);
    },
  );

  test.each([
    ['RD$ 1,200.50', 120_050, false, 'DOP'], ['US$ 50', 5_000, false, 'USD'], ['50 USD', 5_000, false, 'USD'],
    ['1 200', 120_000, false, undefined], ['1 200 000', 120_000_000, false, undefined], ['$ 1 200.50', 120_050, false, undefined],
    ['(500.00)', 50_000, true, undefined], ['-RD$500', 50_000, true, 'DOP'], ['RD$-500', 50_000, true, 'DOP'],
    ['500-', 50_000, true, undefined], ['−75', 7_500, true, undefined], ['+75', 7_500, false, undefined],
  ])('acepta "%s"', (input, minor, negative, hint) => {
    expect(parseAmountCell(input)).toMatchObject({ ok: true, minor, negative, currencyHint: hint });
  });
});

describe('parseAmountCell: un solo signo', () => {
  test.each(['++75', '+++75', '+-75', '-+75', '+75-', '--75', '-75-', '+ +75'])('rechaza "%s"', (input) => {
    expect(parseAmountCell(input).ok).toBe(false);
  });
  test.each([['+75', 7_500, false], ['-75', 7_500, true], ['75-', 7_500, true], ['(75)', 7_500, true], ['(-75)', 7_500, true]])(
    'acepta "%s"', (input, minor, negative) => {
      expect(parseAmountCell(input)).toMatchObject({ ok: true, minor, negative });
    },
  );
});
