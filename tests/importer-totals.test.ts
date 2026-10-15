import { detectTotals, hasTotalKeyword, type CandidateRow } from '../src/domain/importer';

function c(rowIndex: number, amountMinor: number, description = 'Pedido', extra: Partial<CandidateRow> = {}): CandidateRow {
  return { rowIndex, date: '2026-10-01', description, currency: 'DOP', amountMinor, isRefund: false, warnings: [], ...extra };
}

describe('importador: totales por aritmética', () => {
  test('total al final igual a la suma de todas las anteriores', () => {
    const t = detectTotals([c(1, 10_000), c(2, 25_000), c(3, 5_000), c(4, 40_000, 'Resumen')]);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ rowIndex: 4, confidence: 'high', suggestExclude: true, coversRowIndexes: [1, 2, 3] });
    expect(t[0]?.reason).toContain('todas las filas anteriores');
  });

  test('el total no necesita palabra clave', () => {
    const t = detectTotals([c(1, 100), c(2, 200), c(3, 300, 'Resumen del día')]);
    expect(t[0]).toMatchObject({ rowIndex: 3, confidence: 'high', keywordHint: false });
  });

  test('total al inicio igual a la suma de las demás', () => {
    const t = detectTotals([c(1, 61_000, 'Resumen'), c(2, 10_000), c(3, 20_000), c(4, 31_000)]);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ rowIndex: 1, confidence: 'high', coversRowIndexes: [2, 3, 4] });
    expect(t[0]?.reason).toContain('demás filas');
  });

  test('total en medio de las filas', () => {
    const t = detectTotals([c(1, 10), c(2, 20), c(3, 70), c(4, 40)]);
    // 70 = 10 + 20 + 40
    expect(t.map((x) => x.rowIndex)).toEqual([3]);
  });

  test('los reembolsos restan en la suma', () => {
    const t = detectTotals([c(1, 100_000), c(2, 20_000, 'Devolución', { isRefund: true }), c(3, 80_000, 'Resumen')]);
    expect(t[0]).toMatchObject({ rowIndex: 3, confidence: 'high' });
  });

  test('un monto que no cuadra con la suma neta (reembolsos restados) no se marca', () => {
    const t = detectTotals([c(1, 100_000), c(2, 20_000, 'Devolución', { isRefund: true }), c(3, 125_000, 'Resumen')]);
    expect(t).toEqual([]);
  });

  test('bloque contiguo anterior (subtotal parcial)', () => {
    const t = detectTotals([c(1, 10), c(2, 100), c(3, 50), c(4, 25), c(5, 75, 'Parcial')]);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ rowIndex: 5, coversRowIndexes: [3, 4] });
    expect(t[0]?.reason).toContain('bloque contiguo');
  });

  test('subtotales previos y filas sueltas hasta el total general', () => {
    const rows = [
      c(1, 10_000), c(2, 20_000), c(3, 5_000), c(4, 35_000, 'Subtotal'),
      c(5, 40_000), c(6, 2_500), c(7, 42_500, 'Subtotal'),
      c(8, 7_500), c(9, 85_000, 'Total general'),
    ];
    const t = detectTotals(rows);
    expect(t.map((x) => x.rowIndex)).toEqual([4, 7, 9]);
    expect(t.every((x) => x.confidence === 'high')).toBe(true);
    expect(t[2]?.coversRowIndexes).toEqual([4, 7, 8]);
    expect(t[2]?.reason).toContain('subtotales previos y filas sueltas');
  });

  test('total general solo de subtotales', () => {
    const t = detectTotals([c(1, 10), c(2, 20), c(3, 30, 'Sub'), c(4, 5), c(5, 15), c(6, 20, 'Sub'), c(7, 50, 'Gran')]);
    expect(t.map((x) => x.rowIndex)).toEqual([3, 6, 7]);
  });

  test('las filas pueden venir desordenadas: se evalúan por rowIndex', () => {
    const t = detectTotals([c(4, 40_000, 'Resumen'), c(2, 25_000), c(1, 10_000), c(3, 5_000)]);
    expect(t.map((x) => x.rowIndex)).toEqual([4]);
  });

  test('las monedas no se mezclan en la aritmética', () => {
    const rows = [c(1, 100), c(2, 200, 'U', { currency: 'USD' }), c(3, 300)];
    expect(detectTotals(rows)).toEqual([]);
  });

  test('cada moneda tiene su propio total aunque estén intercaladas', () => {
    const rows = [
      c(1, 100), c(2, 5, 'u', { currency: 'USD' }), c(3, 200), c(4, 7, 'u', { currency: 'USD' }),
      c(5, 300, 'Resumen'), c(6, 12, 'Resumen', { currency: 'USD' }),
    ];
    const t = detectTotals(rows);
    expect(t.filter((x) => x.confidence === 'high').map((x) => x.rowIndex)).toEqual([5, 6]);
  });

  test('dos filas iguales seguidas no son un total', () => {
    expect(detectTotals([c(1, 100), c(2, 100)])).toEqual([]);
    expect(detectTotals([c(1, 100), c(2, 100), c(3, 100)])).toEqual([]);
  });

  test('una o dos filas nunca disparan aritmética', () => {
    expect(detectTotals([c(1, 100)])).toEqual([]);
    expect(detectTotals([c(1, 100), c(2, 200)])).toEqual([]);
  });

  test('filas que no suman nada no se marcan', () => {
    expect(detectTotals([c(1, 1_000), c(2, 2_500), c(3, 4_100), c(4, 999)])).toEqual([]);
  });

  test('no modifica la entrada', () => {
    const rows = [c(2, 30), c(1, 10), c(3, 20)];
    const copy = JSON.parse(JSON.stringify(rows));
    detectTotals(rows);
    expect(rows).toEqual(copy);
  });
});

describe('importador: palabras como pista débil', () => {
  test('comercio "Total" con fecha y monto normales: low, nunca exclusión', () => {
    const t = detectTotals([c(1, 180_000, 'Total'), c(2, 90_000, 'Supermercado'), c(3, 420_000, 'Farmacia')]);
    expect(t).toEqual([
      expect.objectContaining({ rowIndex: 1, confidence: 'low', suggestExclude: false, keywordHint: true }),
    ]);
  });

  test('comercio "Balance" también es solo pista débil', () => {
    const t = detectTotals([c(1, 12_345, 'Balance'), c(2, 999, 'Colmado'), c(3, 5_000, 'Taxi')]);
    expect(t[0]).toMatchObject({ rowIndex: 1, confidence: 'low', suggestExclude: false });
  });

  test('Gasolinera Total sin aritmética no se sugiere excluir', () => {
    const t = detectTotals([c(1, 250_000, 'Gasolinera Total'), c(2, 1_200, 'Café'), c(3, 8_000, 'Taxi')]);
    expect(t.every((x) => !x.suggestExclude)).toBe(true);
  });

  test('ninguna sugerencia low tiene suggestExclude true', () => {
    const rows = ['Total', 'Subtotal', 'Balance', 'Suma', 'ITBIS incluido', 'Totales'].map((d, i) => c(i + 1, 1_000 + i * 17, d));
    const t = detectTotals(rows);
    expect(t).toHaveLength(6);
    expect(t.every((x) => x.confidence === 'low' && !x.suggestExclude)).toBe(true);
  });

  test('palabra + aritmética sí es high y conserva la pista', () => {
    const t = detectTotals([c(1, 100), c(2, 200), c(3, 300, 'TOTAL')]);
    expect(t[0]).toMatchObject({ rowIndex: 3, confidence: 'high', suggestExclude: true, keywordHint: true });
  });

  test('una fila high nunca aparece duplicada como low', () => {
    const t = detectTotals([c(1, 100), c(2, 200), c(3, 300, 'Total')]);
    expect(t.filter((x) => x.rowIndex === 3)).toHaveLength(1);
  });

  test.each([
    ['Total', true], ['TOTAL:', true], ['Sub total', true], ['Subtotal', true], ['Balance', true],
    ['Suma', true], ['ITBIS incluido', true], ['Total general', true], ['Gasolinera Total', true],
    ['Totalmente Fit', false], ['Balanceados Gym', false], ['Sumario', false], ['Pedido 1001', false], ['', false],
  ])('hasTotalKeyword(%p) = %s', (text, expected) => expect(hasTotalKeyword(text)).toBe(expected));
});
