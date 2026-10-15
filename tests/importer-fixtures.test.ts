import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  analyzeImport, classifyDuplicates, findBatchByContentHash, findOverlappingBatches, summarizeBatch,
  type ExistingBatch,
} from '../src/domain/importer';
import { loadCsv, loadJson, sha256 } from './fixtures/synthetic/importer/helpers';

// En la app, fileContentHash es el SHA-256 de los bytes del archivo; aquí se simula con los bytes del fixture.
const fileHashOf = (bytes: string) => sha256(`bytes:${bytes}`);
const analyze = (name: string, extra: Partial<Parameters<typeof analyzeImport>[1]> = {}) => {
  const rows = loadJson(name).rows;
  return analyzeImport(rows, { hash: sha256, fileContentHash: fileHashOf(name), ...extra });
};

describe('importador: archivos sintéticos con totales calculados a mano', () => {
  test('PedidosYa: encabezado desplazado, reembolso entre paréntesis y total al final', () => {
    const a = analyze('synthetic-pedidosya-cuadre.json');
    expect(a.headerRowIndex).toBe(3);
    expect(a.mapping).toEqual({ date: 0, description: 1, amount: 2 });
    expect(a.skipped).toEqual([
      { rowIndex: 0, reason: 'ABOVE_HEADER' },
      { rowIndex: 1, reason: 'ABOVE_HEADER' },
      { rowIndex: 2, reason: 'EMPTY_ROW' },
      { rowIndex: 3, reason: 'HEADER_ROW' },
    ]);
    expect(a.rows).toHaveLength(6);
    expect(a.rows.find((r) => r.rowIndex === 6)).toMatchObject({ amountMinor: 15_025, isRefund: true });
    // todas las fechas tienen día y mes <= 12
    expect(a.warnings.map((w) => w.code)).toContain('DATE_AMBIGUOUS');
  });

  test('PedidosYa: el total se sugiere por aritmética y, sin la fila total, el neto es 4,400.00 al centavo', () => {
    const a = analyze('synthetic-pedidosya-cuadre.json');
    const high = a.totals.filter((t) => t.confidence === 'high');
    expect(high.map((t) => t.rowIndex)).toEqual([9]);
    expect(high[0]?.coversRowIndexes).toEqual([4, 5, 6, 7, 8]);
    const s = summarizeBatch(a.rows, high.map((t) => t.rowIndex));
    expect(s.byCurrency).toEqual([
      { currency: 'DOP', rowCount: 5, refundCount: 1, normalMinor: 455_025, refundMinor: 15_025, netMinor: 440_000, netIsRefund: false },
    ]);
    expect(s).toMatchObject({ dateFrom: '2026-10-01', dateTo: '2026-10-07', excludedCount: 1 });
  });

  test('PedidosYa: sin excluir nada el resumen suma el total dos veces (880,000)', () => {
    const a = analyze('synthetic-pedidosya-cuadre.json');
    expect(a.summary.byCurrency[0]?.netMinor).toBe(880_000);
    expect(a.summary.undatedCount).toBe(1);
  });

  test('estado de cuenta: débito/crédito, moneda por columna y comercio "Gasolinera Total"', () => {
    const a = analyze('synthetic-estado-cuenta-debito-credito.json');
    expect(a.headerRowIndex).toBe(2);
    expect(a.mapping).toEqual({ date: 0, description: 1, debit: 2, credit: 3, currency: 4 });
    expect(a.rows).toHaveLength(5);
    expect(a.warnings).toEqual([]);
    expect(a.summary.byCurrency).toEqual([
      { currency: 'DOP', rowCount: 4, refundCount: 1, normalMinor: 720_085, refundMinor: 30_025, netMinor: 690_060, netIsRefund: false },
      { currency: 'USD', rowCount: 1, refundCount: 0, normalMinor: 999, refundMinor: 0, netMinor: 999, netIsRefund: false },
    ]);
    expect(a.totals).toEqual([
      expect.objectContaining({ rowIndex: 6, confidence: 'low', suggestExclude: false }),
    ]);
  });

  test('serie de Excel y floats traicioneros: 1,370.79 exactos', () => {
    const a = analyze('synthetic-excel-serial.json');
    expect(a.rows.map((r) => r.date)).toEqual(['2026-10-05', '2026-10-06', '2026-10-15', '2026-10-15']);
    expect(a.rows.map((r) => r.amountMinor)).toEqual([35_050, 1_999, 30, 100_000]);
    expect(a.summary.byCurrency[0]?.netMinor).toBe(137_079);
    expect(a.warnings).toEqual([]);
  });

  test('comercio llamado "Total" o "Balance": NO se sugiere excluir', () => {
    const a = analyze('synthetic-comercio-total.json');
    expect(a.mapping).toEqual({ date: 0, description: 1, amount: 2 });
    expect(a.totals.filter((t) => t.confidence === 'high')).toEqual([]);
    expect(a.totals.map((t) => [t.rowIndex, t.confidence, t.suggestExclude])).toEqual([
      [1, 'low', false],
      [2, 'low', false],
    ]);
    expect(a.summary.byCurrency[0]?.netMinor).toBe(690_000);
  });

  test('subtotales y total general: se detectan los tres, el resto suma 850.00', () => {
    const a = analyze('synthetic-subtotales.json');
    const high = a.totals.filter((t) => t.confidence === 'high').map((t) => t.rowIndex);
    expect(high).toEqual([4, 7, 9]);
    expect(summarizeBatch(a.rows, high).byCurrency[0]?.netMinor).toBe(85_000);
  });

  test('CSV con título, comas entre comillas, mes en texto, negativo y USD', () => {
    const a = analyzeImport(loadCsv('synthetic-bancario.csv'), { hash: sha256, fileContentHash: fileHashOf('synthetic-bancario.csv') });
    expect(a.headerRowIndex).toBe(3);
    expect(a.rows).toMatchObject([
      { date: '2026-10-05', description: 'Supermercado Ejemplo, Sucursal 1', amountMinor: 120_050, isRefund: false, currency: 'DOP' },
      { date: '2026-10-06', description: 'Cafetería Ejemplo', amountMinor: 8_500, isRefund: true, currency: 'DOP' },
      { date: '2026-10-07', description: 'Tienda en línea Ejemplo', amountMinor: 2_000, isRefund: false, currency: 'USD' },
    ]);
    expect(a.summary.byCurrency).toMatchObject([
      { currency: 'DOP', netMinor: 111_550 },
      { currency: 'USD', netMinor: 2_000 },
    ]);
    expect(a.warnings).toEqual([]);
  });

  test('los archivos de ejemplo coinciden con su bloque "expected"', () => {
    const p = loadJson('synthetic-pedidosya-cuadre.json').expected;
    const a = analyze('synthetic-pedidosya-cuadre.json');
    expect(a.headerRowIndex).toBe(p.headerRowIndex);
    expect(a.rows).toHaveLength(p.candidates);
    const s = summarizeBatch(a.rows, [p.totalRowIndex]);
    expect(s.byCurrency[0]?.netMinor).toBe(p.netMinorWithoutTotal);
  });

  test('todos los archivos de ejemplo llevan "synthetic" en el nombre', () => {
    const dir = join(__dirname, 'fixtures', 'synthetic', 'importer');
    const data = readdirSync(dir).filter((f) => /\.(json|csv)$/.test(f));
    expect(data.length).toBeGreaterThanOrEqual(8);
    expect(data.every((f) => f.includes('synthetic'))).toBe(true);
  });
});

describe('importador: archivo renombrado y cuadres solapados', () => {
  const A = () => analyze('synthetic-cuadre-solapado-A.json');
  const B = () => analyze('synthetic-cuadre-solapado-B.json');

  test('A suma 525.50 y B suma 545.75', () => {
    expect(A().summary.byCurrency[0]?.netMinor).toBe(52_550);
    expect(B().summary.byCurrency[0]?.netMinor).toBe(54_575);
  });

  test('archivo renombrado: mismo contentHash y el lote existente lo bloquea', () => {
    const first = A();
    const existing: ExistingBatch = {
      id: 'batch-1', contentHash: first.contentHash, fileName: 'cuadre_octubre.xlsx', createdAt: '2026-10-11T15:30:00Z',
      dateFrom: first.summary.dateFrom, dateTo: first.summary.dateTo,
    };
    const again = A(); // mismo contenido, otro nombre de archivo: el nombre no interviene
    expect(again.contentHash).toBe(first.contentHash);
    expect(findBatchByContentHash(again.contentHash, [existing])).toBe(existing);
  });

  test('mismo contenido con montos numéricos en vez de texto: misma huella semántica, distinto archivo', () => {
    const asNumbers = [
      ['Fecha', 'Concepto', 'Monto'],
      ['2026-10-01', 'Pedido 2001', 100],
      ['2026-10-03', 'Pedido 2002', 250],
      ['2026-10-08', 'pedido 2003', 75.5],
      ['2026-10-10', 'Propina', 50],
      ['2026-10-10', 'Propina', 50],
    ];
    const other = analyzeImport(asNumbers, { hash: sha256, fileContentHash: fileHashOf('otros-bytes.xlsx') });
    expect(other.normalizedHash).toBe(A().normalizedHash);
    expect(other.contentHash).not.toBe(A().contentHash);
  });

  test('contentHash es la identidad del archivo: no cambia con el mapeo ni con dateOrder', () => {
    const rows = [['Fecha', 'Concepto', 'Monto'], ['03/04/2026', 'Pedido', '100'], ['05/06/2026', 'Otro', '50']];
    const fileContentHash = fileHashOf('mismo-archivo');
    const dmy = analyzeImport(rows, { hash: sha256, fileContentHash, dateOrder: 'dmy' });
    const mdy = analyzeImport(rows, { hash: sha256, fileContentHash, dateOrder: 'mdy' });
    expect(dmy.contentHash).toBe(fileContentHash);
    expect(mdy.contentHash).toBe(fileContentHash);
    // la huella semántica y las huellas de fila SÍ dependen de cómo se interpretan las fechas
    expect(dmy.normalizedHash).not.toBe(mdy.normalizedHash);
    expect(dmy.rows[0]?.rowHash).not.toBe(mdy.rows[0]?.rowHash);
  });

  test('archivos distintos con las mismas filas normalizadas no se confunden como el mismo archivo', () => {
    const rows = [['Fecha', 'Concepto', 'Monto'], ['2026-10-01', 'Pedido', '100']];
    const x = analyzeImport(rows, { hash: sha256, fileContentHash: fileHashOf('archivo-x') });
    const y = analyzeImport(rows, { hash: sha256, fileContentHash: fileHashOf('archivo-y') });
    expect(x.contentHash).not.toBe(y.contentHash);
    expect(findBatchByContentHash(y.contentHash, [{ id: 'x', contentHash: x.contentHash, createdAt: '2026-10-11T00:00:00Z' }])).toBeUndefined();
  });

  test('fileContentHash inválido se rechaza', () => {
    const rows = [['Fecha', 'Concepto', 'Monto'], ['2026-10-01', 'Pedido', '100']];
    for (const bad of ['', 'abc', 'G'.repeat(64), fileHashOf('x').toUpperCase(), 'a'.repeat(63)]) {
      expect(() => analyzeImport(rows, { hash: sha256, fileContentHash: bad })).toThrow('fileContentHash');
    }
  });

  test('contenido distinto: contentHash distinto', () => {
    expect(A().contentHash).not.toBe(B().contentHash);
  });

  test('cuadre solapado: 3 duplicados duros y 370.25 nuevos', () => {
    const existingHashes = new Set(A().rows.map((r) => r.rowHash));
    const b = B();
    const dup = classifyDuplicates(b.rows, existingHashes);
    expect(dup.filter((d) => d.kind === 'hard').map((d) => d.rowIndex)).toEqual([1, 2, 3]);
    const fresh = dup.filter((d) => d.kind === 'none').map((d) => d.rowIndex);
    expect(fresh).toEqual([4, 5, 6]);
    const hard = dup.filter((d) => d.kind === 'hard').map((d) => d.rowIndex);
    expect(summarizeBatch(b.rows, hard).byCurrency[0]?.netMinor).toBe(37_025);
  });

  test('la tercera propina de B no es duplicado porque A solo tenía dos', () => {
    const existingHashes = new Set(A().rows.map((r) => r.rowHash));
    const dup = classifyDuplicates(B().rows, existingHashes);
    expect(dup.find((d) => d.rowIndex === 4)?.kind).toBe('none');
  });

  test('solape de rangos entre lotes: 08 al 10 de octubre', () => {
    const a = A();
    const b = B();
    const batch: ExistingBatch = { id: 'a', contentHash: a.contentHash, createdAt: '2026-10-11T00:00:00Z', dateFrom: a.summary.dateFrom, dateTo: a.summary.dateTo };
    const o = findOverlappingBatches({ dateFrom: b.summary.dateFrom, dateTo: b.summary.dateTo }, [batch]);
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ overlapFrom: '2026-10-08', overlapTo: '2026-10-10' });
  });

  test('coincidencia blanda con un movimiento dictado por voz el mismo día', () => {
    const b = B();
    const dup = classifyDuplicates(b.rows, [], [
      { date: '2026-10-12', amountMinor: 30_000, currency: 'DOP', isRefund: false, source: 'voice' },
    ]);
    expect(dup.find((d) => d.kind === 'soft')).toMatchObject({ rowIndex: 5, matchedMovementIndex: 0 });
  });
});

describe('importador: pureza y privacidad del módulo', () => {
  const dir = join(__dirname, '..', 'src', 'domain', 'importer');
  const sources = readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => [f, readFileSync(join(dir, f), 'utf8')] as const);

  test.each(sources)('%s no importa react-native, expo, hojas de cálculo ni crypto', (_file, text) => {
    expect(text).not.toMatch(/from ['"](react-native|react|expo[^'"]*|xlsx|exceljs|papaparse|crypto|node:crypto|fs)['"]/);
  });

  test.each(sources)('%s no usa console ni parseFloat', (_file, text) => {
    expect(text).not.toMatch(/console\.|parseFloat/);
  });

  test('analizar un archivo no escribe en consola', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => jest.spyOn(console, m).mockImplementation(() => undefined));
    analyze('synthetic-estado-cuenta-debito-credito.json');
    spies.forEach((s) => {
      expect(s).not.toHaveBeenCalled();
      s.mockRestore();
    });
  });

  test('hay README de la API pública', () => {
    expect(readFileSync(join(dir, 'README.md'), 'utf8')).toContain('analyzeImport');
  });
});
