import { editLineAmount, parseReceipt, verifyReceipt } from '../src/domain/receipt';

function verify(text: string, toleranceMinor?: number) {
  const parsed = parseReceipt(text);
  return verifyReceipt(parsed, toleranceMinor === undefined ? undefined : { toleranceMinor });
}

const RESTAURANT = [
  'Pizza 1,300.00',
  'Ensalada 450.00',
  'Cerveza 540.00',
  'Jugo 175.00',
  'SUBTOTAL 2,465.00',
  'ITBIS 18% 443.70',
  'PROPINA LEGAL 10% 246.50',
].join('\n');

describe('receipt/verify: aritmética', () => {
  test('recibo cuadrado (2,465.00 + 443.70 + 246.50 = 3,155.20)', () => {
    const r = verify(`${RESTAURANT}\nTOTAL A PAGAR 3,155.20`);
    expect(r).toMatchObject({
      status: 'reconciled',
      reconciled: true,
      differenceMinor: 0,
      computedTotalMinor: 315_520,
      declaredTotalMinor: 315_520,
      basis: 'subtotalLine',
    });
    expect(r.suspects).toEqual([]);
  });

  test('no cuadra: diferencia exacta en centavos (3,200.00 − 3,155.20 = 44.80)', () => {
    const r = verify(`${RESTAURANT}\nTOTAL A PAGAR 3,200.00`);
    expect(r.status).toBe('mismatch');
    expect(r.reconciled).toBe(false);
    expect(r.differenceMinor).toBe(4_480);
    expect(r.suspects[0]).toMatchObject({ kind: 'missing', amountMinor: 4_480, confidence: 'possible' });
  });

  test('con descuento: 1,000.00 − 100.00 + 162.00 = 1,062.00', () => {
    const r = verify('A 600.00\nB 400.00\nSUBTOTAL 1,000.00\nDESCUENTO -100.00\nITBIS 18% 162.00\nTOTAL A PAGAR 1,062.00');
    expect(r.reconciled).toBe(true);
    expect(r.components.discountMinor).toBe(10_000);
    expect(r.hints.map((h) => h.code)).toEqual(['itbis18']);
  });

  test('sin ITBIS: ítems 500.00 = total 500.00 y sin pistas', () => {
    const r = verify('A 200.00\nB 300.00\nTOTAL 500.00');
    expect(r).toMatchObject({ reconciled: true, basis: 'itemsSum', computedTotalMinor: 50_000 });
    expect(r.hints).toEqual([]);
  });

  test('propina distinta de 10% (15%) cuadra y no genera pista de 10%', () => {
    const r = verify('A 1,000.00\nSUBTOTAL 1,000.00\nPROPINA 150.00\nTOTAL 1,150.00');
    expect(r.reconciled).toBe(true);
    expect(r.hints).toEqual([]);
    expect(r.observedRatesBp.tip).toBe(1_500);
  });

  test('pistas de 18% y 10% son informativas, no obligatorias', () => {
    const r = verify(`${RESTAURANT}\nTOTAL A PAGAR 3,155.20`);
    expect(r.hints.map((h) => h.code).sort()).toEqual(['itbis18', 'tip10']);
    for (const hint of r.hints) expect(hint.message).toContain('no implica');
    expect(r.observedRatesBp).toEqual({ tax: 1_800, tip: 1_000 });
  });

  test('ITBIS con redondeo de 1 centavo sigue marcando la pista y cuadra', () => {
    const r = verify('A 819.00\nSUBTOTAL 819.00\nDESCUENTO -81.90\nITBIS 132.68\nTOTAL A PAGAR 869.78');
    expect(r.reconciled).toBe(true);
    expect(r.hints).toEqual([expect.objectContaining({ code: 'itbis18', expectedMinor: 13_268, observedMinor: 13_268 })]);
  });

  test('ITBIS que no es 18% no genera pista', () => {
    const r = verify('A 1,000.00\nSUBTOTAL 1,000.00\nITBIS 16% 160.00\nTOTAL 1,160.00');
    expect(r.reconciled).toBe(true);
    expect(r.hints).toEqual([]);
  });

  test('ITBIS incluido no se suma', () => {
    const r = verify('A 1,180.00\nSUBTOTAL 1,180.00\nITBIS incluido 18% 180.00\nTOTAL 1,180.00');
    expect(r.reconciled).toBe(true);
    expect(r.components.taxMinor).toBe(0);
  });
});

describe('receipt/verify: tolerancia', () => {
  const base = (total: string) => `A 100.00\nSUBTOTAL 100.00\nITBIS 18.00\nTOTAL ${total}`;

  test('por defecto acepta ±2 centavos', () => {
    expect(verify(base('118.02')).reconciled).toBe(true);
    expect(verify(base('117.98')).reconciled).toBe(true);
  });

  test('3 centavos de diferencia ya no cuadran', () => {
    const r = verify(base('118.03'));
    expect(r.reconciled).toBe(false);
    expect(r.differenceMinor).toBe(3);
  });

  test('tolerancia configurable: 0 es exacta y 5 es amplia', () => {
    expect(verify(base('118.01'), 0).reconciled).toBe(false);
    expect(verify(base('118.05'), 5).reconciled).toBe(true);
  });

  test('tolerancia inválida lanza error', () => {
    expect(() => verify(base('118.00'), -1)).toThrow();
    expect(() => verify(base('118.00'), 0.5)).toThrow();
  });
});

describe('receipt/verify: qué falta o sobra', () => {
  test('falta ITBIS (diferencia = 18% del subtotal)', () => {
    const r = verify('A 600.00\nB 400.00\nSUBTOTAL 1,000.00\nTOTAL A PAGAR 1,180.00');
    expect(r.differenceMinor).toBe(18_000);
    expect(r.suspects[0]).toMatchObject({ kind: 'missing', role: 'tax', amountMinor: 18_000, confidence: 'match' });
  });

  test('falta propina (diferencia = 10% del subtotal)', () => {
    const r = verify('A 600.00\nB 400.00\nSUBTOTAL 1,000.00\nITBIS 180.00\nTOTAL A PAGAR 1,280.00');
    expect(r.suspects[0]).toMatchObject({ kind: 'missing', role: 'tip', amountMinor: 10_000, confidence: 'match' });
  });

  test('faltan ITBIS y propina a la vez', () => {
    const r = verify('A 600.00\nB 400.00\nSUBTOTAL 1,000.00\nTOTAL A PAGAR 1,280.00');
    expect(r.suspects.map((s) => [s.role, s.amountMinor])).toEqual([
      ['tax', 18_000],
      ['tip', 10_000],
    ]);
  });

  test('línea que sobra: la propina de 100.00 explica el exceso', () => {
    const r = verify('A 600.00\nB 400.00\nSUBTOTAL 1,000.00\nITBIS 180.00\nPROPINA 100.00\nTOTAL A PAGAR 1,180.00');
    expect(r.differenceMinor).toBe(-10_000);
    const extra = r.suspects.find((s) => s.kind === 'extra');
    expect(extra).toMatchObject({ role: 'tip', amountMinor: 10_000, confidence: 'match' });
    expect(extra?.lineIds).toHaveLength(1);
  });

  test('exceso sin línea que lo explique: podría faltar un descuento', () => {
    const r = verify('A 1,000.00\nSUBTOTAL 1,000.00\nITBIS 180.00\nTOTAL A PAGAR 1,080.00');
    expect(r.suspects).toEqual([expect.objectContaining({ kind: 'missing', role: 'discount', amountMinor: 10_000 })]);
  });

  test('dos líneas juntas explican el exceso', () => {
    const r = verify('A 500.00\nB 300.00\nC 200.00\nD 100.00\nSUBTOTAL 1,100.00\nTOTAL 700.00');
    const pair = r.suspects.find((s) => s.kind === 'extra');
    expect(pair?.lineIds).toHaveLength(2);
    expect(pair?.amountMinor).toBe(40_000);
  });

  test('ítems vs subtotal: falta un ítem (900.00 vs 1,000.00)', () => {
    const r = verify('A 600.00\nB 300.00\nSUBTOTAL 1,000.00\nTOTAL 1,000.00');
    expect(r.reconciled).toBe(true);
    expect(r.itemsConsistent).toBe(false);
    expect(r.itemsVsSubtotalDiffMinor).toBe(10_000);
    expect(r.suspects).toEqual([expect.objectContaining({ scope: 'items', kind: 'missing', amountMinor: 10_000 })]);
  });

  test('ítems vs subtotal: exceso con líneas idénticas legítimas menciona la duplicidad', () => {
    const r = verify('A 600.00\nB 400.00\nB 400.00\nSUBTOTAL 1,000.00\nTOTAL 1,000.00');
    const extras = r.suspects.filter((s) => s.scope === 'items' && s.kind === 'extra');
    expect(extras).toHaveLength(2);
    expect(extras[0]?.message).toContain('idéntica');
  });

  test('corregir el importe mal leído hace que cuadre', () => {
    const parsed = parseReceipt('A 600.00\nB 400.00\nSUBTOTAL 1,000.00\nITBIS 18% 180.00\nTOTAL A PAGAR 1,000.00');
    expect(verifyReceipt(parsed).reconciled).toBe(false);
    const totalId = parsed.lines.find((l) => l.role === 'total')?.id ?? '';
    const fixed = editLineAmount(parsed.lines, totalId, 118_000);
    expect(verifyReceipt({ lines: fixed }).reconciled).toBe(true);
  });
});

describe('receipt/verify: sin total o sin desglose', () => {
  test('sin total no se inventa uno', () => {
    const r = verify('A 600.00\nB 400.00\nSUBTOTAL 1,000.00\nITBIS 180.00');
    expect(r).toMatchObject({ status: 'noTotal', reconciled: false, declaredTotalMinor: null, differenceMinor: null });
    expect(r.computedTotalMinor).toBe(118_000);
    expect(r.suspects).toEqual([]);
  });

  test('"Total Energies" e ítems solos no producen total declarado', () => {
    const r = verify('Total Energies 150.00\nBalance Bar 95.00');
    expect(r.declaredTotalMinor).toBeNull();
    expect(r.components.itemsMinor).toBe(24_500);
    expect(r.status).toBe('noTotal');
  });

  test('solo total (baucher): sin desglose, no cuadra ni falla', () => {
    const r = verify('Monto transferido RD$ 5,000.00');
    expect(r).toMatchObject({ status: 'noBreakdown', reconciled: false, differenceMinor: null, declaredTotalMinor: 500_000 });
  });

  test('líneas ilegibles no entran en la suma', () => {
    const r = verify('A 100.00\nITBIS 18% ???\nTOTAL 100.00');
    expect(r.reconciled).toBe(true);
    expect(r.components.taxMinor).toBe(0);
  });

  test('con varios totales prevalece el pagado sobre el genérico', () => {
    const r = verify('A 100.00\nTOTAL 100.00\nTOTAL A PAGAR 100.00');
    expect(r.declaredTotalMinor).toBe(10_000);
  });

  test('USD: 21.00 + 1.68 + 3.15 = 25.83', () => {
    const r = verify('Latte 9.00\nCake 12.00\nSubtotal 21.00\nTax 1.68\nTip 3.15\nTotal 25.83\nUSD');
    expect(r.reconciled).toBe(true);
    expect(r.computedTotalMinor).toBe(2_583);
  });
});
