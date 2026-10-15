import { detectColumns, headerRoleScores, type Cell } from '../src/domain/importer';

const row = (...cells: Cell[]): Cell[] => cells;

describe('importador: detección de columnas', () => {
  test('encabezados en español en la primera fila', () => {
    const d = detectColumns([row('Fecha', 'Concepto', 'Monto'), row('05/10/2026', 'Pedido 1', '100.00')]);
    expect(d.headerRowIndex).toBe(0);
    expect(d.mapping).toEqual({ date: 0, description: 1, amount: 2 });
    expect(d.missing).toEqual([]);
    expect(d.confidence.date).toBe(1);
    expect(d.overallConfidence).toBe(1);
  });

  test('encabezados en inglés', () => {
    const d = detectColumns([row('Date', 'Merchant', 'Amount'), row('2026-10-05', 'Shop', 5)]);
    expect(d.mapping).toEqual({ date: 0, description: 1, amount: 2 });
  });

  test('encabezados desplazados bajo filas de título', () => {
    const d = detectColumns([
      row('Reporte sintético'),
      row('Periodo: octubre 2026'),
      row(),
      row('Fecha', 'Descripción', 'Importe'),
      row('05/10/2026', 'Pedido', '100.00'),
    ]);
    expect(d.headerRowIndex).toBe(3);
    expect(d.mapping).toEqual({ date: 0, description: 1, amount: 2 });
  });

  test('columnas en otro orden', () => {
    const d = detectColumns([row('Monto', 'Fecha', 'Comercio')]);
    expect(d.mapping).toEqual({ amount: 0, date: 1, description: 2 });
  });

  test('fecha de transacción, detalle, valor y moneda', () => {
    const d = detectColumns([row('Fecha de transacción', 'Detalle', 'Valor', 'Moneda')]);
    expect(d.mapping).toEqual({ date: 0, description: 1, amount: 2, currency: 3 });
    expect(d.confidence.amount).toBe(0.9);
  });

  test('débito y crédito separados', () => {
    const d = detectColumns([row('Fecha', 'Descripción', 'Débito', 'Crédito')]);
    expect(d.mapping).toEqual({ date: 0, description: 1, debit: 2, credit: 3 });
    expect(d.missing).toEqual([]);
  });

  test('debit/credit en inglés y currency', () => {
    const d = detectColumns([row('Date', 'Description', 'Debit', 'Credit', 'Currency')]);
    expect(d.mapping).toEqual({ date: 0, description: 1, debit: 2, credit: 3, currency: 4 });
  });

  test('"Total" como encabezado de monto tiene confianza menor', () => {
    const d = detectColumns([row('Fecha', 'Concepto', 'Total')]);
    expect(d.mapping.amount).toBe(2);
    expect(d.confidence.amount).toBe(0.7);
  });

  test('"Fecha valor" es fecha y no monto', () => {
    const d = detectColumns([row('Fecha valor', 'Concepto', 'Monto')]);
    expect(d.mapping).toEqual({ date: 0, description: 1, amount: 2 });
  });

  test('alternativas por encabezado: Monto gana y Total queda como alternativa', () => {
    const d = detectColumns([row('Fecha', 'Concepto', 'Monto', 'Total')]);
    expect(d.mapping.amount).toBe(2);
    expect(d.alternatives.amount).toEqual([{ index: 3, header: 'Total', confidence: 0.7 }]);
  });

  test('alternativas por contenido numérico (columna sin encabezado reconocible)', () => {
    const d = detectColumns([
      row('Fecha', 'Concepto', 'Monto', 'Saldo'),
      row('05/10/2026', 'A', '100.00', '900.00'),
      row('06/10/2026', 'B', '50.00', '850.00'),
    ]);
    expect(d.mapping.amount).toBe(2);
    expect(d.alternatives.amount).toEqual([{ index: 3, header: 'Saldo', confidence: 0.3 }]);
  });

  test('sin encabezado: infiere por contenido con confianza baja', () => {
    const d = detectColumns([
      row('05/10/2026', 'Pedido uno', '100.00'),
      row('06/10/2026', 'Pedido dos', '50.00'),
      row('07/10/2026', 'Pedido tres', '75.00'),
    ]);
    expect(d.headerRowIndex).toBe(-1);
    expect(d.mapping).toEqual({ date: 0, amount: 2, description: 1 });
    expect(d.inferred.sort()).toEqual(['amount', 'date', 'description']);
    expect(d.overallConfidence).toBeLessThan(0.6);
  });

  test('una fila de datos con comercio "Total" no se confunde con encabezado', () => {
    const d = detectColumns([row('05/10/2026', 'Total', '1200.00'), row('06/10/2026', 'Otro', '10.00')]);
    expect(d.headerRowIndex).toBe(-1);
  });

  test('encabezado sin monto: lo reporta como faltante', () => {
    const d = detectColumns([row('Fecha', 'Concepto')]);
    expect(d.missing).toEqual(['amount']);
  });

  test('hoja vacía: nada asignado y todo faltante', () => {
    const d = detectColumns([]);
    expect(d.headerRowIndex).toBe(-1);
    expect(d.mapping).toEqual({});
    expect(d.missing).toEqual(['date', 'description', 'amount']);
    expect(d.overallConfidence).toBe(0);
  });

  test('filas irregulares (más cortas) no rompen', () => {
    const d = detectColumns([row('Fecha', 'Concepto', 'Monto'), row('05/10/2026'), row()]);
    expect(d.mapping.amount).toBe(2);
  });

  test('encabezados con espacios, mayúsculas y puntuación', () => {
    const d = detectColumns([row('  FECHA ', 'CONCEPTO:', 'MONTO (RD$)')]);
    expect(d.mapping).toEqual({ date: 0, description: 1, amount: 2 });
  });

  test('devuelve los textos de encabezado para los desplegables', () => {
    const d = detectColumns([row('Fecha', 'Concepto', 'Monto', 'Notas')]);
    expect(d.headers).toEqual(['Fecha', 'Concepto', 'Monto', 'Notas']);
  });

  test('una columna no se asigna a dos roles', () => {
    const d = detectColumns([row('Monto total', 'Fecha', 'Descripción')]);
    const used = Object.values(d.mapping);
    expect(new Set(used).size).toBe(used.length);
  });

  test.each([
    ['Débito', 'debit', 1],
    ['Crédito', 'credit', 1],
    ['Cargo', 'debit', 0.9],
    ['Abono', 'credit', 0.9],
    ['Divisa', 'currency', 1],
    ['Importe', 'amount', 1],
    ['Comercio', 'description', 1],
    ['Monto en pesos', 'amount', 0.7],
  ] as const)('headerRoleScores(%s) -> %s %p', (header, role, score) => {
    expect(headerRoleScores(header)[role]).toBe(score);
  });

  test('un encabezado desconocido no puntúa', () => {
    expect(headerRoleScores('Observaciones')).toEqual({});
  });
});
