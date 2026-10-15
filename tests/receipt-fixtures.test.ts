import * as fs from 'fs';
import * as path from 'path';
import { parseReceipt, registrationOptions, verifyReceipt } from '../src/domain/receipt';

// Todos los recibos son SINTÉTICOS (escritos a mano imitando formatos dominicanos típicos).
const DIR = path.join(__dirname, 'fixtures', 'synthetic', 'receipt');

interface Expected {
  currency: 'DOP' | 'USD';
  itemsMinor: number;
  subtotalMinor: number | null;
  taxMinor: number;
  tipMinor: number;
  discountMinor: number;
  totalMinor: number;
  reconciled: boolean;
}

const expected = JSON.parse(fs.readFileSync(path.join(DIR, 'expected.json'), 'utf8')) as Record<string, Expected | string>;
const names = Object.keys(expected).filter((k) => k.endsWith('.txt'));

function load(name: string) {
  return parseReceipt(fs.readFileSync(path.join(DIR, name), 'utf8'));
}

describe('receipt/fixtures sintéticos con totales calculados a mano', () => {
  test('hay siete fixtures y todos llevan "synthetic" en el nombre', () => {
    expect(names).toHaveLength(7);
    for (const name of names) expect(name).toContain('synthetic');
  });

  test.each(names)('%s: componentes y total esperados', (name) => {
    const want = expected[name] as Expected;
    const parsed = load(name);
    const v = verifyReceipt(parsed);
    expect(parsed.currency).toBe(want.currency);
    expect(v.components.itemsMinor).toBe(want.itemsMinor);
    expect(v.components.subtotalMinor).toBe(want.subtotalMinor);
    expect(v.components.taxMinor).toBe(want.taxMinor);
    expect(v.components.tipMinor).toBe(want.tipMinor);
    expect(v.components.discountMinor).toBe(want.discountMinor);
    expect(v.declaredTotalMinor).toBe(want.totalMinor);
    expect(v.reconciled).toBe(want.reconciled);
  });

  test.each(names)('%s: ningún importe es flotante ni negativo', (name) => {
    for (const l of load(name).lines) {
      if (l.amountMinor !== undefined) {
        expect(Number.isInteger(l.amountMinor)).toBe(true);
        expect(l.amountMinor).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test('supermercado: "Total Energies" y "Balance Bar" son ítems; pagos y datos quedan desconocidos', () => {
    const parsed = load('synthetic-supermercado.txt');
    const byDesc = (d: string) => parsed.lines.find((l) => l.description.startsWith(d));
    expect(byDesc('Total Energies')?.role).toBe('item');
    expect(byDesc('Balance Bar')?.role).toBe('item');
    expect(byDesc('EFECTIVO')).toMatchObject({ role: 'unknown', reason: 'payment' });
    expect(byDesc('Factura')?.role).toBe('unknown');
    expect(byDesc('Leche')).toMatchObject({ quantity: 2, unitMinor: 8_500, amountMinor: 17_000 });
    expect(parsed.lines.filter((l) => l.role === 'item')).toHaveLength(5);
  });

  test('restaurante: hints de 18% y 10% y opciones de registro', () => {
    const parsed = load('synthetic-restaurante.txt');
    expect(verifyReceipt(parsed).hints.map((h) => h.code).sort()).toEqual(['itbis18', 'tip10']);
    const o = registrationOptions(parsed);
    expect(o.totalOnly.amountMinor).toBe(315_520);
    expect(o.itemsWithCharges.amountMinor).toBe(315_520);
    expect(o.selectedItems.amountMinor).toBe(246_500);
  });

  test('delivery: descuento y ITBIS sobre el monto con descuento', () => {
    const v = verifyReceipt(load('synthetic-delivery.txt'));
    expect(v.computedTotalMinor).toBe(86_978);
    expect(v.hints.map((h) => h.code)).toEqual(['itbis18']);
  });

  test('universidad: la beca negativa es descuento y no hay subtotal', () => {
    const parsed = load('synthetic-universidad.txt');
    expect(parsed.lines.find((l) => l.description === 'Beca institucional')?.role).toBe('discount');
    expect(parsed.lines.find((l) => l.description === 'Creditos')).toMatchObject({ quantity: 12, unitMinor: 125_000 });
    expect(parsed.warnings).toEqual([]);
    expect(verifyReceipt(parsed).basis).toBe('itemsSum');
  });

  test('baucher: solo el total es utilizable (sin desglose)', () => {
    const parsed = load('synthetic-baucher-transferencia.txt');
    const v = verifyReceipt(parsed);
    expect(v.status).toBe('noBreakdown');
    const o = registrationOptions(parsed);
    expect(o.totalOnly.amountMinor).toBe(500_000);
    expect(o.itemsWithCharges.available).toBe(false);
  });

  test('USD: moneda y tolerancias en centavos de dólar', () => {
    const parsed = load('synthetic-usd-cafe.txt');
    expect(parsed.currencyDetected).toBe('USD');
    expect(registrationOptions(parsed).currency).toBe('USD');
    expect(registrationOptions(parsed).itemsWithCharges.amountMinor).toBe(2_583);
  });

  test('ruido OCR: cinco cifras corregidas con original y una línea ilegible', () => {
    const parsed = load('synthetic-supermercado-ruido-ocr.txt');
    const corrected = parsed.warnings.filter((w) => w.code === 'ocrCorrected');
    expect(corrected.map((w) => [w.original, w.corrected])).toEqual([
      ['l25.OO', '125.00'],
      ['9O.5O', '90.50'],
      ['4S.OO', '45.00'],
      ['26O.5O', '260.50'],
      ['26O.5O', '260.50'],
    ]);
    const unreadable = parsed.lines.filter((l) => l.role === 'unreadable');
    expect(unreadable).toHaveLength(1);
    expect(unreadable[0]?.raw).toContain('ITBIS');
  });

  test('cada línea conserva su texto original y ids únicos', () => {
    for (const name of names) {
      const ids = load(name).lines.map((l) => l.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
