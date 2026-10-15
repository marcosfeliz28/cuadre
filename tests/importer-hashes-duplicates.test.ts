import { createHash } from 'crypto';
import {
  buildRowHashInput, canonicalContent, classifyDuplicates, computeContentHash, computeRowHashes,
  findBatchByContentHash, findOverlappingBatches, normalizeConcept, summarizeBatch,
  type CandidateRow, type ExistingBatch, type ExistingMovement,
} from '../src/domain/importer';
import { sha256 } from './fixtures/synthetic/importer/helpers';

function c(rowIndex: number, amountMinor: number, description = 'Pedido', extra: Partial<CandidateRow> = {}): CandidateRow {
  return { rowIndex, date: '2026-10-05', description, currency: 'DOP', amountMinor, isRefund: false, warnings: [], ...extra };
}

describe('importador: concepto normalizado', () => {
  test.each([
    ['CAFÉ  Ñandú ', 'cafe nandu'],
    ['  Pedido\t\n1001 ', 'pedido 1001'],
    ['Supermercado   La Cañada', 'supermercado la canada'],
    ['ÁÉÍÓÚ üÜ', 'aeiou uu'],
    ['', ''],
  ])('%p -> %p', (input, expected) => expect(normalizeConcept(input)).toBe(expected));
});

describe('importador: rowHash', () => {
  test('cadena exacta que se hashea', () => {
    const row = c(1, 120_050, 'Café  Ñ');
    expect(buildRowHashInput(row, 1)).toBe('2026-10-05|cafe n|120050|DOP|0|1');
    expect(buildRowHashInput({ ...row, isRefund: true, currency: 'USD' }, 3)).toBe('2026-10-05|cafe n|120050|USD|1|3');
  });

  test('rowHash es el SHA-256 de esa cadena (calculado aparte con crypto de Node)', () => {
    const [h] = computeRowHashes([c(1, 120_050, 'Café  Ñ')], sha256);
    expect(h?.rowHash).toBe(createHash('sha256').update('2026-10-05|cafe n|120050|DOP|0|1').digest('hex'));
    expect(h?.rowHash).toHaveLength(64);
  });

  test('filas idénticas obtienen hashes distintos por número de ocurrencia', () => {
    const h = computeRowHashes([c(1, 5_000, 'Propina'), c(2, 5_000, 'Propina'), c(3, 5_000, 'Propina')], sha256);
    expect(new Set(h.map((x) => x.rowHash)).size).toBe(3);
  });

  test('la ocurrencia se asigna en orden de fila aunque la entrada llegue desordenada', () => {
    const a = computeRowHashes([c(1, 5_000, 'P'), c(2, 5_000, 'P')], sha256);
    const b = computeRowHashes([c(2, 5_000, 'P'), c(1, 5_000, 'P')], sha256);
    expect(b.map((x) => x.rowHash)).toEqual(a.map((x) => x.rowHash));
  });

  test('mayúsculas, tildes y espacios no cambian el hash', () => {
    const h = computeRowHashes([c(1, 5_000, 'Propina'), c(2, 5_000, 'PROPINA '), c(3, 5_000, ' Propína')], sha256);
    // misma ocurrencia 1,2,3 -> son 3 distintos; comparar cada uno contra una sola aparición
    const single = (d: string) => computeRowHashes([c(1, 5_000, d)], sha256)[0]?.rowHash;
    expect(single('Propina')).toBe(single('PROPINA '));
    expect(single('Propina')).toBe(single(' Propína'));
    expect(h).toHaveLength(3);
  });

  test('no depende del índice de fila', () => {
    const a = computeRowHashes([c(1, 5_000, 'X')], sha256)[0]?.rowHash;
    const b = computeRowHashes([c(77, 5_000, 'X')], sha256)[0]?.rowHash;
    expect(a).toBe(b);
  });

  test.each([
    ['fecha', { date: '2026-10-06' }],
    ['monto', { amountMinor: 5_001 }],
    ['moneda', { currency: 'USD' as const }],
    ['reembolso', { isRefund: true }],
    ['concepto', { description: 'Otro' }],
  ])('cambia con %s', (_name, extra) => {
    const base = computeRowHashes([c(1, 5_000, 'X')], sha256)[0]?.rowHash;
    const other = computeRowHashes([c(1, 5_000, 'X', extra)], sha256)[0]?.rowHash;
    expect(other).not.toBe(base);
  });

  test('un "|" en el concepto no permite colisiones entre campos', () => {
    const a = computeRowHashes([c(1, 5_000, 'a|b')], sha256)[0]?.rowHash;
    const b = computeRowHashes([c(1, 5_000, 'a b')], sha256)[0]?.rowHash;
    const input = buildRowHashInput(c(1, 5_000, 'a|b'), 1);
    expect(input.split('|')).toHaveLength(6);
    expect(a).toBe(b);
  });

  test('fila sin fecha se hashea con fecha vacía', () => {
    const row: CandidateRow = { rowIndex: 1, description: 'Total', currency: 'DOP', amountMinor: 100, isRefund: false, warnings: [] };
    expect(buildRowHashInput(row, 1)).toBe('|total|100|DOP|0|1');
  });

  test('conserva los campos del candidato', () => {
    const [h] = computeRowHashes([c(4, 100, 'Z')], sha256);
    expect(h).toMatchObject({ rowIndex: 4, amountMinor: 100, description: 'Z' });
  });
});

describe('importador: contentHash', () => {
  const rows = [c(4, 120_050, 'Pedido 1'), c(5, 85_000, 'Pedido 2', { date: '2026-10-06' })];

  test('es hex SHA-256 de la forma canónica', () => {
    const h = computeContentHash(rows, sha256);
    expect(h).toBe(createHash('sha256').update(canonicalContent(rows)).digest('hex'));
    expect(h).toHaveLength(64);
  });

  test('forma canónica: versión y una línea por fila', () => {
    expect(canonicalContent(rows)).toBe(
      'cuadre-import-content-v1\n2026-10-05|pedido 1|120050|DOP|0\n2026-10-06|pedido 2|85000|DOP|0',
    );
  });

  test('no depende de rowIndex absoluto (títulos distintos arriba)', () => {
    const shifted = rows.map((r) => ({ ...r, rowIndex: r.rowIndex + 10 }));
    expect(computeContentHash(shifted, sha256)).toBe(computeContentHash(rows, sha256));
  });

  test('cambia si cambia un monto', () => {
    const changed = [rows[0] as CandidateRow, { ...(rows[1] as CandidateRow), amountMinor: 85_001 }];
    expect(computeContentHash(changed, sha256)).not.toBe(computeContentHash(rows, sha256));
  });

  test('cambia si falta una fila', () => {
    expect(computeContentHash(rows.slice(0, 1), sha256)).not.toBe(computeContentHash(rows, sha256));
  });

  test('las advertencias no forman parte del contenido', () => {
    const warned = rows.map((r) => ({ ...r, warnings: ['EXTRA_DECIMALS' as const] }));
    expect(computeContentHash(warned, sha256)).toBe(computeContentHash(rows, sha256));
  });
});

describe('importador: duplicados duros y blandos', () => {
  const hashed = computeRowHashes([c(1, 10_000, 'A'), c(2, 20_000, 'B'), c(3, 30_000, 'C')], sha256);
  const kinds = (existing: Iterable<string>, movements: ExistingMovement[] = []) =>
    classifyDuplicates(hashed, existing, movements).map((r) => r.kind);
  const mv = (extra: Partial<ExistingMovement> = {}): ExistingMovement => ({
    date: '2026-10-05', amountMinor: 20_000, currency: 'DOP', isRefund: false, source: 'voice', ...extra,
  });

  test('sin existentes: ninguno', () => expect(kinds([])).toEqual(['none', 'none', 'none']));
  test('mismo rowHash: hard', () => expect(kinds(new Set([hashed[0]?.rowHash as string]))).toEqual(['hard', 'none', 'none']));
  test('acepta arreglo como existentes', () => expect(kinds([hashed[2]?.rowHash as string])).toEqual(['none', 'none', 'hard']));
  test('misma fecha y monto que un movimiento de voz: soft', () => {
    const r = classifyDuplicates(hashed, [], [mv()]);
    expect(r.map((x) => x.kind)).toEqual(['none', 'soft', 'none']);
    expect(r[1]?.matchedMovementIndex).toBe(0);
  });
  test('índice del movimiento coincidente', () => {
    const r = classifyDuplicates(hashed, [], [mv({ amountMinor: 1 }), mv({ source: 'manual' })]);
    expect(r[1]?.matchedMovementIndex).toBe(1);
  });
  test('movimiento con source excel no es coincidencia blanda', () => expect(kinds([], [mv({ source: 'excel' })])).toEqual(['none', 'none', 'none']));
  test('movimiento borrado no cuenta', () => expect(kinds([], [mv({ deletedAt: '2026-10-06T00:00:00Z' })])).toEqual(['none', 'none', 'none']));
  test('distinta moneda no cuenta', () => expect(kinds([], [mv({ currency: 'USD' })])).toEqual(['none', 'none', 'none']));
  test('distinto tipo (reembolso) no cuenta', () => expect(kinds([], [mv({ isRefund: true })])).toEqual(['none', 'none', 'none']));
  test('distinta fecha no cuenta', () => expect(kinds([], [mv({ date: '2026-10-06' })])).toEqual(['none', 'none', 'none']));
  test('hard tiene prioridad sobre soft', () => {
    expect(kinds([hashed[1]?.rowHash as string], [mv()])).toEqual(['none', 'hard', 'none']);
  });
  test('una fila sin fecha nunca es soft', () => {
    const undated = computeRowHashes([{ rowIndex: 1, description: 'T', currency: 'DOP', amountMinor: 20_000, isRefund: false, warnings: [] }], sha256);
    expect(classifyDuplicates(undated, [], [mv()])[0]?.kind).toBe('none');
  });
  test('clasifica una vez por candidato y conserva rowIndex', () => {
    expect(classifyDuplicates(hashed, [], []).map((r) => r.rowIndex)).toEqual([1, 2, 3]);
  });
});

describe('importador: lotes ya importados y solape de rangos', () => {
  const batch = (extra: Partial<ExistingBatch> = {}): ExistingBatch => ({
    id: 'b1', contentHash: 'h1', fileName: 'a.xlsx', dateFrom: '2026-10-01', dateTo: '2026-10-10', createdAt: '2026-10-11T12:00:00Z', ...extra,
  });

  test('encuentra lote por contentHash y devuelve su fecha de importación', () => {
    const found = findBatchByContentHash('h1', [batch({ id: 'x', contentHash: 'zz' }), batch()]);
    expect(found?.id).toBe('b1');
    expect(found?.createdAt).toBe('2026-10-11T12:00:00Z');
  });
  test('sin coincidencia: undefined', () => expect(findBatchByContentHash('nope', [batch()])).toBeUndefined());
  test('un lote revertido no bloquea la reimportación', () => {
    expect(findBatchByContentHash('h1', [batch({ revertedAt: '2026-10-12T00:00:00Z' })])).toBeUndefined();
  });
  test('solape parcial', () => {
    expect(findOverlappingBatches({ dateFrom: '2026-10-08', dateTo: '2026-10-15' }, [batch()])).toEqual([
      { batch: batch(), overlapFrom: '2026-10-08', overlapTo: '2026-10-10' },
    ]);
  });
  test('un solo día en común cuenta (inclusive)', () => {
    const r = findOverlappingBatches({ dateFrom: '2026-10-10', dateTo: '2026-10-12' }, [batch()]);
    expect(r[0]).toMatchObject({ overlapFrom: '2026-10-10', overlapTo: '2026-10-10' });
  });
  test('rango contenido en el lote', () => {
    const r = findOverlappingBatches({ dateFrom: '2026-10-03', dateTo: '2026-10-04' }, [batch()]);
    expect(r[0]).toMatchObject({ overlapFrom: '2026-10-03', overlapTo: '2026-10-04' });
  });
  test('rango que contiene al lote', () => {
    const r = findOverlappingBatches({ dateFrom: '2026-09-01', dateTo: '2026-12-31' }, [batch()]);
    expect(r[0]).toMatchObject({ overlapFrom: '2026-10-01', overlapTo: '2026-10-10' });
  });
  test('rangos separados: sin solape', () => {
    expect(findOverlappingBatches({ dateFrom: '2026-10-11', dateTo: '2026-10-20' }, [batch()])).toEqual([]);
  });
  test('sin rango propio: sin solape', () => expect(findOverlappingBatches({}, [batch()])).toEqual([]));
  test('lotes revertidos o sin rango se ignoran', () => {
    const list = [batch({ revertedAt: '2026-10-12T00:00:00Z' }), batch({ id: 'b3', dateFrom: undefined })];
    expect(findOverlappingBatches({ dateFrom: '2026-10-01', dateTo: '2026-10-10' }, list)).toEqual([]);
  });
  test('varios lotes solapados', () => {
    const list = [batch(), batch({ id: 'b2', dateFrom: '2026-10-09', dateTo: '2026-10-30' })];
    expect(findOverlappingBatches({ dateFrom: '2026-10-09', dateTo: '2026-10-09' }, list).map((o) => o.batch.id)).toEqual(['b1', 'b2']);
  });
});

describe('importador: resumen del lote', () => {
  test('suma exacta por moneda, reembolsos restan', () => {
    const s = summarizeBatch([
      c(1, 120_050), c(2, 85_000), c(3, 15_025, 'Dev', { isRefund: true }),
      c(4, 999, 'USD', { currency: 'USD' }),
    ]);
    expect(s.byCurrency).toEqual([
      { currency: 'DOP', rowCount: 3, refundCount: 1, normalMinor: 205_050, refundMinor: 15_025, netMinor: 190_025, netIsRefund: false },
      { currency: 'USD', rowCount: 1, refundCount: 0, normalMinor: 999, refundMinor: 0, netMinor: 999, netIsRefund: false },
    ]);
    expect(s.rowCount).toBe(4);
  });
  test('neto negativo se expresa como magnitud con netIsRefund', () => {
    const s = summarizeBatch([c(1, 1_000), c(2, 4_000, 'Dev', { isRefund: true })]);
    expect(s.byCurrency[0]).toMatchObject({ netMinor: 3_000, netIsRefund: true });
  });
  test('las filas excluidas no suman ni cuentan en el rango', () => {
    const s = summarizeBatch(
      [c(1, 100, 'a', { date: '2026-10-01' }), c(2, 200, 'b', { date: '2026-10-09' }), c(3, 300, 'c', { date: '2026-10-20' })],
      [3],
    );
    expect(s).toMatchObject({ rowCount: 2, excludedCount: 1, dateFrom: '2026-10-01', dateTo: '2026-10-09' });
    expect(s.byCurrency[0]?.normalMinor).toBe(300);
  });
  test('rango de fechas sobre filas sin fecha', () => {
    const s = summarizeBatch([{ rowIndex: 1, description: 'x', currency: 'DOP', amountMinor: 5, isRefund: false, warnings: [] }]);
    expect(s.dateFrom).toBeUndefined();
    expect(s.undatedCount).toBe(1);
  });
  test('lote vacío', () => {
    expect(summarizeBatch([])).toEqual({ rowCount: 0, excludedCount: 0, undatedCount: 0, byCurrency: [] });
  });
  test('suma que excede el rango seguro lanza error', () => {
    const big = 9_000_000_000_000;
    const rows = Array.from({ length: 1_200 }, (_, i) => c(i, big));
    expect(() => summarizeBatch(rows)).toThrow('rango seguro');
  });
});
