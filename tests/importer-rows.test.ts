import { readCandidates, validateMapping, type Cell, type ColumnMapping, type ReadOptions } from '../src/domain/importer';

const row = (...cells: Cell[]): Cell[] => cells;
const M3: ColumnMapping = { date: 0, description: 1, amount: 2 };
const readAll = (rows: Cell[][], mapping: ColumnMapping = M3, header = 0, options: ReadOptions = {}) =>
  readCandidates(rows, mapping, header, options);
/** Igual que readAll pero sin la fila de encabezado en `skipped` (se prueba aparte). */
const read = (rows: Cell[][], mapping: ColumnMapping = M3, header = 0, options: ReadOptions = {}) => {
  const r = readAll(rows, mapping, header, options);
  return { ...r, skipped: r.skipped.filter((s) => s.reason !== 'HEADER_ROW') };
};

describe('importador: lectura de filas a candidatos', () => {
  test('fila normal', () => {
    const r = read([row('Fecha', 'Concepto', 'Monto'), row('05/10/2026', '  Pedido   1001 ', '1,200.50')]);
    expect(r.candidates).toEqual([
      { rowIndex: 1, date: '2026-10-05', description: 'Pedido 1001', currency: 'DOP', amountMinor: 120_050, isRefund: false, warnings: [] },
    ]);
    expect(r.skipped).toEqual([]);
  });

  test.each([
    ['(500.00)'], ['-500'], ['500-'], [-500],
  ])('monto %p es reembolso con monto positivo', (cell) => {
    const r = read([row('Fecha', 'Concepto', 'Monto'), row('05/10/2026', 'Devolución', cell)]);
    expect(r.candidates[0]).toMatchObject({ amountMinor: 50_000, isRefund: true });
  });

  test('nunca produce montos negativos ni no enteros', () => {
    const r = read([
      row('Fecha', 'Concepto', 'Monto'),
      row('05/10/2026', 'a', -1.005), row('05/10/2026', 'b', '(0.99)'), row('05/10/2026', 'c', 0.1 + 0.2),
    ]);
    for (const c of r.candidates) {
      expect(Number.isInteger(c.amountMinor)).toBe(true);
      expect(c.amountMinor).toBeGreaterThanOrEqual(0);
    }
  });

  test('0.1+0.2 en celda numérica son 30 centavos sin aviso', () => {
    const r = read([row('Fecha', 'Concepto', 'Monto'), row('2026-10-05', 'a', 0.1 + 0.2)]);
    expect(r.candidates[0]).toMatchObject({ amountMinor: 30, warnings: [] });
    expect(r.warnings).toEqual([]);
  });

  test('1.005 -> 101 centavos con aviso por fila y por archivo', () => {
    const r = read([row('Fecha', 'Concepto', 'Monto'), row('05/10/2026', 'a', 1.005), row('06/10/2026', 'b', 1200.4999999)]);
    expect(r.candidates.map((c) => c.amountMinor)).toEqual([101, 120_050]);
    expect(r.candidates.every((c) => c.warnings.includes('EXTRA_DECIMALS'))).toBe(true);
    expect(r.warnings.find((w) => w.code === 'EXTRA_DECIMALS')?.count).toBe(2);
  });

  test('débito/crédito: débito normal, crédito reembolso (flujo gasto)', () => {
    const r = read(
      [row('F', 'D', 'Déb', 'Créd'), row('05/10/2026', 'a', 100, ''), row('06/10/2026', 'b', '', 40.5)],
      { date: 0, description: 1, debit: 2, credit: 3 },
    );
    expect(r.candidates).toMatchObject([
      { amountMinor: 10_000, isRefund: false },
      { amountMinor: 4_050, isRefund: true },
    ]);
  });

  test('débito/crédito con refundSide debit (flujo ingreso)', () => {
    const r = read(
      [row('F', 'D', 'Déb', 'Créd'), row('05/10/2026', 'a', 100, ''), row('06/10/2026', 'b', '', 40.5)],
      { date: 0, description: 1, debit: 2, credit: 3 },
      0,
      { refundSide: 'debit' },
    );
    expect(r.candidates).toMatchObject([
      { amountMinor: 10_000, isRefund: true },
      { amountMinor: 4_050, isRefund: false },
    ]);
  });

  test('número negativo en columna de débito invierte el tipo', () => {
    const r = read(
      [row('F', 'D', 'Déb', 'Créd'), row('05/10/2026', 'a', -30, '')],
      { date: 0, description: 1, debit: 2, credit: 3 },
    );
    expect(r.candidates[0]).toMatchObject({ amountMinor: 3_000, isRefund: true });
  });

  test('solo columna de crédito y celdas con cero en la otra', () => {
    const r = read(
      [row('F', 'D', 'Déb', 'Créd'), row('05/10/2026', 'a', 0, 25)],
      { date: 0, description: 1, debit: 2, credit: 3 },
    );
    expect(r.candidates[0]).toMatchObject({ amountMinor: 2_500, isRefund: true });
  });

  test('débito y crédito con valor a la vez se reportan', () => {
    const r = read(
      [row('F', 'D', 'Déb', 'Créd'), row('05/10/2026', 'a', 10, 10)],
      { date: 0, description: 1, debit: 2, credit: 3 },
    );
    expect(r.candidates).toEqual([]);
    expect(r.skipped).toEqual([{ rowIndex: 1, reason: 'DEBIT_AND_CREDIT' }]);
  });

  test('débito/crédito ambos vacíos -> NO_AMOUNT', () => {
    const r = read(
      [row('F', 'D', 'Déb', 'Créd'), row('05/10/2026', 'a', '', '')],
      { date: 0, description: 1, debit: 2, credit: 3 },
    );
    expect(r.skipped).toEqual([{ rowIndex: 1, reason: 'NO_AMOUNT' }]);
  });

  test('moneda por columna', () => {
    const r = read(
      [row('F', 'D', 'M', 'Mon'), row('05/10/2026', 'a', 10, 'USD'), row('05/10/2026', 'b', 10, 'RD$'), row('05/10/2026', 'c', 10, '')],
      { date: 0, description: 1, amount: 2, currency: 3 },
    );
    expect(r.candidates.map((c) => c.currency)).toEqual(['USD', 'DOP', 'DOP']);
  });

  test('moneda por defecto del archivo', () => {
    const r = read([row('F', 'D', 'M'), row('05/10/2026', 'a', 10)], M3, 0, { defaultCurrency: 'USD' });
    expect(r.candidates[0]?.currency).toBe('USD');
  });

  test('símbolo en el texto gana al valor por defecto', () => {
    const r = read([row('F', 'D', 'M'), row('05/10/2026', 'a', 'US$ 10')], M3, 0, { defaultCurrency: 'DOP' });
    expect(r.candidates[0]?.currency).toBe('USD');
  });

  test('la columna de moneda gana al símbolo', () => {
    const r = read(
      [row('F', 'D', 'M', 'Mon'), row('05/10/2026', 'a', 'US$ 10', 'DOP')],
      { date: 0, description: 1, amount: 2, currency: 3 },
    );
    expect(r.candidates[0]?.currency).toBe('DOP');
  });

  test('moneda desconocida se reporta, no se adivina', () => {
    const r = read(
      [row('F', 'D', 'M', 'Mon'), row('05/10/2026', 'a', 10, 'EUR')],
      { date: 0, description: 1, amount: 2, currency: 3 },
    );
    expect(r.candidates).toEqual([]);
    expect(r.skipped).toEqual([{ rowIndex: 1, reason: 'INVALID_CURRENCY' }]);
  });

  test('filas vacías y de solo espacios se reportan', () => {
    const r = read([row('F', 'D', 'M'), row(), row('  ', null, undefined), row('05/10/2026', 'a', 10), row('', '', '')]);
    expect(r.skipped).toEqual([
      { rowIndex: 1, reason: 'EMPTY_ROW' },
      { rowIndex: 2, reason: 'EMPTY_ROW' },
      { rowIndex: 4, reason: 'EMPTY_ROW' },
    ]);
    expect(r.candidates).toHaveLength(1);
  });

  test('filas sobre el encabezado se reportan como ABOVE_HEADER', () => {
    const r = read([row('Título'), row(), row('F', 'D', 'M'), row('05/10/2026', 'a', 10)], M3, 2);
    expect(r.skipped).toEqual([
      { rowIndex: 0, reason: 'ABOVE_HEADER' },
      { rowIndex: 1, reason: 'EMPTY_ROW' },
    ]);
    expect(r.candidates[0]?.rowIndex).toBe(3);
  });

  test('texto sin monto -> NO_AMOUNT', () => {
    const r = read([row('F', 'D', 'M'), row('', 'Generado por el sistema', '')]);
    expect(r.skipped).toEqual([{ rowIndex: 1, reason: 'NO_AMOUNT' }]);
  });

  test('monto ilegible -> INVALID_AMOUNT', () => {
    const r = read([row('F', 'D', 'M'), row('05/10/2026', 'a', 'N/D')]);
    expect(r.skipped).toEqual([{ rowIndex: 1, reason: 'INVALID_AMOUNT' }]);
  });

  test('monto cero -> ZERO_AMOUNT', () => {
    const r = read([row('F', 'D', 'M'), row('05/10/2026', 'a', 0), row('05/10/2026', 'b', '0.00')]);
    expect(r.skipped).toEqual([
      { rowIndex: 1, reason: 'ZERO_AMOUNT' },
      { rowIndex: 2, reason: 'ZERO_AMOUNT' },
    ]);
  });

  test('fecha ilegible -> INVALID_DATE', () => {
    const r = read([row('F', 'D', 'M'), row('mañana', 'a', 10), row('31/02/2026', 'b', 10)]);
    expect(r.skipped).toEqual([
      { rowIndex: 1, reason: 'INVALID_DATE' },
      { rowIndex: 2, reason: 'INVALID_DATE' },
    ]);
  });

  test('monto sin fecha sigue siendo candidato con aviso', () => {
    const r = read([row('F', 'D', 'M'), row('', 'Total', '500.00')]);
    expect(r.candidates[0]).toMatchObject({ rowIndex: 1, amountMinor: 50_000, warnings: ['NO_DATE'] });
    expect(r.candidates[0]?.date).toBeUndefined();
    expect(r.warnings.map((w) => w.code)).toContain('NO_DATE_ROWS');
  });

  test('sin descripción -> aviso NO_DESCRIPTION', () => {
    const r = read([row('F', 'D', 'M'), row('05/10/2026', '', '5')]);
    expect(r.candidates[0]?.warnings).toEqual(['NO_DESCRIPTION']);
  });

  test('descripción numérica se convierte a texto', () => {
    const r = read([row('F', 'D', 'M'), row('05/10/2026', 10234, '5')]);
    expect(r.candidates[0]?.description).toBe('10234');
  });

  test('cada fila de entrada queda como candidato o reportada (nada se pierde)', () => {
    const rows = [
      row('Título'), row(), row('F', 'D', 'M'), row('05/10/2026', 'a', 10), row(), row('x', 'y', 'z'),
      row('06/10/2026', 'b', '(5)'), row('', 'c', ''),
    ];
    const r = readAll(rows, M3, 2);
    expect(r.candidates.length + r.skipped.length).toBe(rows.length);
    const ids = [...r.candidates.map((c) => c.rowIndex), ...r.skipped.map((s) => s.rowIndex)].sort((a, b) => a - b);
    expect(ids).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(r.skipped.find((s) => s.rowIndex === 2)?.reason).toBe('HEADER_ROW');
  });

  test('las filas reportadas no incluyen montos ni descripciones', () => {
    const r = read([row('F', 'D', 'M'), row('mañana', 'Descripción privada', 123.45)]);
    expect(Object.keys(r.skipped[0] as object).sort()).toEqual(['reason', 'rowIndex']);
    expect(JSON.stringify(r.warnings)).not.toContain('privada');
  });

  test('serie de Excel en la columna de fecha', () => {
    const r = read([row('F', 'D', 'M'), row(46300, 'a', 10)]);
    expect(r.candidates[0]?.date).toBe('2026-10-05');
  });

  test('importe grande fuera de rango se reporta', () => {
    const r = read([row('F', 'D', 'M'), row('05/10/2026', 'a', '99,999,999,999.99')]);
    expect(r.skipped).toEqual([{ rowIndex: 1, reason: 'INVALID_AMOUNT' }]);
  });
});

describe('importador: ambigüedad de fechas', () => {
  const dates = (...ds: string[]) => [row('F', 'D', 'M'), ...ds.map((d) => row(d, 'x', '1'))];

  test('todas con día y mes <= 12 -> aviso dd/mm vs mm/dd', () => {
    const r = read(dates('01/10/2026', '03/10/2026', '07/10/2026'));
    expect(r.warnings.find((w) => w.code === 'DATE_AMBIGUOUS')).toMatchObject({ count: 3 });
  });

  test('un día > 12 elimina la ambigüedad', () => {
    const r = read(dates('01/10/2026', '13/10/2026'));
    expect(r.warnings.map((w) => w.code)).not.toContain('DATE_AMBIGUOUS');
  });

  test('un mes > 12 en segundo lugar (formato mm/dd) también elimina la ambigüedad', () => {
    const r = read(dates('01/10/2026', '10/25/2026'), M3, 0, { dateOrder: 'mdy' });
    expect(r.warnings.map((w) => w.code)).not.toContain('DATE_AMBIGUOUS');
  });

  test('fechas ISO nunca son ambiguas', () => {
    const r = read(dates('2026-10-01', '2026-10-03'));
    expect(r.warnings).toEqual([]);
  });

  test('fechas con mes en texto nunca son ambiguas', () => {
    const r = read(dates('1 oct 2026', '3 oct 2026'));
    expect(r.warnings).toEqual([]);
  });

  test('día igual al mes (05/05) no es ambiguo', () => {
    const r = read(dates('05/05/2026'));
    expect(r.warnings).toEqual([]);
  });

  test('con orden mdy se interpreta mm/dd y el aviso sigue', () => {
    const r = read(dates('03/04/2026'), M3, 0, { dateOrder: 'mdy' });
    expect(r.candidates[0]?.date).toBe('2026-03-04');
    expect(r.warnings.map((w) => w.code)).toContain('DATE_AMBIGUOUS');
  });

  test('fecha con mes > 12 en dmy sugiere formato mm/dd', () => {
    const r = read(dates('10/25/2026'));
    expect(r.skipped).toEqual([{ rowIndex: 1, reason: 'INVALID_DATE' }]);
    expect(r.warnings.map((w) => w.code)).toContain('DATE_MDY_SUSPECTED');
  });
});

describe('importador: validación del mapeo', () => {
  test('mapeo válido', () => expect(validateMapping({ date: 0, description: 1, amount: 2 })).toEqual([]));
  test('mapeo con débito/crédito es válido', () => expect(validateMapping({ debit: 2, credit: 3 })).toEqual([]));
  test('falta monto', () => expect(validateMapping({ date: 0, description: 1 })).toHaveLength(1));
  test('columna repetida', () => expect(validateMapping({ date: 0, description: 0, amount: 2 })).toHaveLength(1));
  test('índice inválido', () => expect(validateMapping({ amount: -1 })).toHaveLength(1));
  test('readCandidates lanza si el mapeo es inválido', () => {
    expect(() => readCandidates([], { date: 0 }, 0)).toThrow('Mapeo inválido');
  });
  test('sin columna de fecha las filas quedan sin fecha y con aviso', () => {
    const r = read([row('D', 'M'), row('a', '5')], { description: 0, amount: 1 });
    expect(r.candidates[0]?.warnings).toContain('NO_DATE');
  });
});
