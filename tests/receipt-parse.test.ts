import { parseReceipt } from '../src/domain/receipt';
import type { ReceiptLine } from '../src/domain/receipt';

function line(text: string, index = 0): ReceiptLine {
  const found = parseReceipt(text).lines[index];
  if (!found) throw new Error('línea inexistente en la prueba');
  return found;
}

describe('receipt/parse: roles por etiqueta', () => {
  test('separa subtotal, ITBIS, propina y total pagado', () => {
    const parsed = parseReceipt(
      'SUBTOTAL 1,000.00\nITBIS 18% 180.00\nPROPINA LEGAL 10% 100.00\nTOTAL A PAGAR 1,280.00',
    );
    expect(parsed.lines.map((l) => l.role)).toEqual(['subtotal', 'tax', 'tip', 'total']);
    expect(parsed.lines.map((l) => l.amountMinor)).toEqual([100_000, 18_000, 10_000, 128_000]);
    expect(parsed.lines[1]?.rateBp).toBe(1800);
    expect(parsed.lines[2]?.rateBp).toBe(1000);
    expect(parsed.lines[3]?.totalKind).toBe('paid');
  });

  test('etiquetas en inglés', () => {
    const parsed = parseReceipt('Subtotal 20.00\nTax 1.60\nTip 3.00\nTotal 24.60');
    expect(parsed.lines.map((l) => l.role)).toEqual(['subtotal', 'tax', 'tip', 'total']);
    expect(parsed.lines[3]?.totalKind).toBe('generic');
  });

  test.each([
    ['IMPUESTO 18% 90.00', 'tax'],
    ['SERVICIO 10% 50.00', 'tip'],
    ['TIP 5.00', 'tip'],
    ['VAT 12.00', 'tax'],
    ['TOTAL PAGADO 500.00', 'total'],
    ['TOTAL ITBIS 18% 30.00', 'tax'],
  ])('clasifica "%s" como %s', (text, role) => {
    expect(line(text).role).toBe(role);
  });

  test('TOTAL PAGADO y TOTAL A PAGAR son totales pagados; TOTAL a secas es genérico', () => {
    expect(line('TOTAL PAGADO 500.00').totalKind).toBe('paid');
    expect(line('TOTAL A PAGAR 500.00').totalKind).toBe('paid');
    expect(line('TOTAL 500.00').totalKind).toBe('generic');
  });

  test('descuento con etiqueta, abreviada y con porcentaje', () => {
    expect(line('DESCUENTO 10% 50.00')).toMatchObject({ role: 'discount', amountMinor: 5_000 });
    expect(line('Desc. 50.00')).toMatchObject({ role: 'discount', amountMinor: 5_000 });
  });

  test('un ítem llamado "Total Energies" con importe normal no es un total', () => {
    expect(line('Total Energies 150.00')).toMatchObject({ role: 'item', amountMinor: 15_000 });
  });

  test('un ítem llamado "Balance Bar" no es un pago ni un total', () => {
    expect(line('Balance Bar 95.00').role).toBe('item');
  });

  test('"Descafeinado" no es descuento ni "Servicio de entrega" es propina', () => {
    expect(line('Cafe Descafeinado 120.00').role).toBe('item');
    expect(line('Servicio de entrega 150.00').role).toBe('item');
  });

  test('"Tip Top Pan" no es propina', () => {
    expect(line('Tip Top Pan 50.00').role).toBe('item');
  });

  test('importe negativo sin etiqueta se trata como descuento', () => {
    expect(line('Cupon -50.00')).toMatchObject({ role: 'discount', amountMinor: 5_000 });
    expect(line('Beca (2,500.00)')).toMatchObject({ role: 'discount', amountMinor: 250_000 });
  });

  test('ITBIS incluido se conserva marcado y no se suma', () => {
    const parsed = parseReceipt('ITBIS incluido 18% 152.54');
    expect(parsed.lines[0]).toMatchObject({ role: 'tax', included: true, amountMinor: 15_254 });
    expect(parsed.warnings.some((w) => w.code === 'includedNotSummed')).toBe(true);
  });

  test('propina sugerida no es una línea de propina', () => {
    const parsed = parseReceipt('PROPINA SUGERIDA 10% 150.00');
    expect(parsed.lines[0]).toMatchObject({ role: 'unknown', reason: 'suggestedTip', amountMinor: 15_000 });
    expect(parsed.warnings.some((w) => w.code === 'suggestedTipIgnored')).toBe(true);
  });

  test('un total genérico seguido de otro total se infiere como subtotal', () => {
    const parsed = parseReceipt('TOTAL 1,000.00\nITBIS 180.00\nTOTAL A PAGAR 1,180.00');
    expect(parsed.lines.map((l) => l.role)).toEqual(['subtotal', 'tax', 'total']);
    expect(parsed.warnings.some((w) => w.code === 'roleInferred')).toBe(true);
  });

  test('con subtotal explícito no se reinterpretan los totales', () => {
    const parsed = parseReceipt('SUBTOTAL 100.00\nTOTAL 100.00\nTOTAL A PAGAR 100.00');
    expect(parsed.lines.map((l) => l.role)).toEqual(['subtotal', 'total', 'total']);
  });
});

describe('receipt/parse: ítems, cantidades y líneas desconocidas', () => {
  test('cantidad con "2 x Pizza"', () => {
    expect(line('2 x Pizza 600.00')).toMatchObject({ role: 'item', description: 'Pizza', quantity: 2, amountMinor: 60_000 });
  });

  test('cantidad y precio unitario al final de la descripción', () => {
    expect(line('Pizza 2 x 300.00 600.00')).toMatchObject({
      role: 'item',
      description: 'Pizza',
      quantity: 2,
      unitMinor: 30_000,
      amountMinor: 60_000,
    });
  });

  test('avisa si cantidad por unitario no coincide con el importe', () => {
    const parsed = parseReceipt('Pizza 2 x 300.00 650.00');
    expect(parsed.warnings.some((w) => w.code === 'unitPriceMismatch')).toBe(true);
    expect(parsed.lines[0]?.amountMinor).toBe(65_000);
  });

  test('cantidad entera al inicio', () => {
    expect(line('3 Cerveza Nacional 540.00')).toMatchObject({ quantity: 3, description: 'Cerveza Nacional' });
  });

  test('las líneas sin importe se conservan como desconocidas', () => {
    const parsed = parseReceipt('RESTAURANTE EJEMPLO\nRNC: 1-00-00000-0\nFecha: 12/03/2026 10:45\nGracias');
    expect(parsed.lines.map((l) => l.role)).toEqual(['unknown', 'unknown', 'unknown', 'unknown']);
    expect(parsed.lines[1]?.description).toBe('RNC: 1-00-00000-0');
  });

  test('enteros pelados sin moneda (mesa, factura) no son importes', () => {
    expect(line('Mesa 7').role).toBe('unknown');
    expect(line('Factura 000123').role).toBe('unknown');
    expect(line('Cuenta ****4521').role).toBe('unknown');
  });

  test('entero pelado SÍ es importe con moneda o con etiqueta financiera', () => {
    expect(line('TOTAL RD$ 1500')).toMatchObject({ role: 'total', amountMinor: 150_000 });
    expect(line('Pan RD$ 1500')).toMatchObject({ role: 'item', amountMinor: 150_000 });
  });

  test('líneas de pago quedan desconocidas con nota, no como ítems', () => {
    const parsed = parseReceipt('EFECTIVO 1,400.00\nCAMBIO 40.05');
    expect(parsed.lines.every((l) => l.role === 'unknown' && l.reason === 'payment')).toBe(true);
    expect(parsed.lines[0]?.amountMinor).toBe(140_000);
  });

  test('separadores y líneas vacías se omiten; los ids siguen el número de línea', () => {
    const parsed = parseReceipt('\n-----\nPan 10.00\r\n=====\nAgua 5.00');
    expect(parsed.lines.map((l) => l.id)).toEqual(['l3', 'l5']);
  });

  test('conserva el texto original en raw', () => {
    expect(line('  Pan   10.00 ').raw).toBe('  Pan   10.00 ');
  });

  test('líneas duplicadas legítimas se conservan con ids distintos', () => {
    const parsed = parseReceipt('Agua 50.00\nAgua 50.00');
    expect(parsed.lines).toHaveLength(2);
    expect(parsed.lines[0]?.id).not.toBe(parsed.lines[1]?.id);
    expect(parsed.lines.map((l) => l.amountMinor)).toEqual([5_000, 5_000]);
  });

  test('bandera de impuesto al final ("E") no afecta el importe', () => {
    expect(line('Pan 45.00 E')).toMatchObject({ description: 'Pan', amountMinor: 4_500 });
  });

  test('soporta saltos CRLF', () => {
    expect(parseReceipt('Pan 10.00\r\nAgua 5.00').lines).toHaveLength(2);
  });
});

describe('receipt/parse: ruido OCR', () => {
  test('O → 0 dentro del importe, con warning y original', () => {
    const parsed = parseReceipt('Pan 1O.5O');
    expect(parsed.lines[0]?.amountMinor).toBe(1_050);
    expect(parsed.warnings).toEqual([
      expect.objectContaining({ code: 'ocrCorrected', lineId: 'l1', original: '1O.5O', corrected: '10.50' }),
    ]);
  });

  test('l e I → 1', () => {
    expect(line('Pan l2.OO').amountMinor).toBe(1_200);
    expect(line('Pan I5.00').amountMinor).toBe(1_500);
  });

  test('S → 5', () => {
    expect(line('Pan 1S.00').amountMinor).toBe(1_500);
  });

  test('espacio junto al separador decimal', () => {
    const parsed = parseReceipt('Pan 45 .00\nAgua 45. 00');
    expect(parsed.lines.map((l) => l.amountMinor)).toEqual([4_500, 4_500]);
    expect(parsed.warnings.filter((w) => w.code === 'ocrCorrected')).toHaveLength(2);
  });

  test('espacio de miles en total: "1 180.00"', () => {
    const parsed = parseReceipt('TOTAL A PAGAR 1 180.00');
    expect(parsed.lines[0]).toMatchObject({ role: 'total', amountMinor: 118_000 });
    expect(parsed.warnings[0]).toMatchObject({ code: 'ocrCorrected', original: '1 180.00' });
  });

  test('en un ítem no se unen miles con espacio (podría ser cantidad)', () => {
    expect(line('Pizza 2 450.00')).toMatchObject({ amountMinor: 45_000, description: 'Pizza 2' });
  });

  test('en porcentaje sin signo no se funde con el importe', () => {
    expect(line('ITBIS 18 270.00')).toMatchObject({ role: 'tax', amountMinor: 27_000 });
  });

  test('coma por punto: "1,200,50" se corrige con warning', () => {
    const parsed = parseReceipt('Pan 1,200,50');
    expect(parsed.lines[0]?.amountMinor).toBe(120_050);
    expect(parsed.warnings[0]?.code).toBe('ocrCorrected');
  });

  test('formatos válidos no generan warning', () => {
    const parsed = parseReceipt('Pan 1.200,50\nAgua 45,50\nLeche 1,200.50');
    expect(parsed.lines.map((l) => l.amountMinor)).toEqual([120_050, 4_550, 120_050]);
    expect(parsed.warnings).toHaveLength(0);
  });

  test('NO corrige letras en palabras ni en tokens ambiguos', () => {
    expect(line('Sol Naciente').role).toBe('unknown');
    expect(line('Combo S5').role).toBe('unknown');
    expect(parseReceipt('Sol Naciente\nCombo S5').warnings).toHaveLength(0);
  });

  test('cifra con símbolo basura es ilegible y conserva el texto', () => {
    expect(line('Pollo asado 1#5.O')).toMatchObject({ role: 'unreadable', raw: 'Pollo asado 1#5.O' });
  });

  test('etiqueta financiera sin importe es ilegible', () => {
    expect(line('TOTAL ???')).toMatchObject({ role: 'unreadable', reason: 'labelWithoutAmount' });
    expect(line('ITBIS 18%').role).toBe('unreadable');
  });

  test('línea de pura basura es ilegible', () => {
    expect(line('@#~~ ??|7').role).toBe('unreadable');
  });

  test('una fecha con puntos no se confunde con cifra ilegible', () => {
    expect(line('Fecha 12.03.2026').role).toBe('unknown');
  });
});

describe('receipt/parse: moneda', () => {
  test('detecta RD$, USD, US$ y "pesos"', () => {
    expect(parseReceipt('TOTAL RD$ 100.00').currency).toBe('DOP');
    expect(parseReceipt('TOTAL US$ 10.00').currency).toBe('USD');
    expect(parseReceipt('Total 10.00 USD').currency).toBe('USD');
    expect(parseReceipt('Total 100.00 pesos').currency).toBe('DOP');
  });

  test('sin marca: usa la moneda por defecto y no marca detección', () => {
    const parsed = parseReceipt('Pan 10.00');
    expect(parsed.currency).toBe('DOP');
    expect(parsed.currencyDetected).toBeNull();
    expect(parseReceipt('Pan 10.00', { defaultCurrency: 'USD' }).currency).toBe('USD');
  });

  test('pesos y dólares a la vez: conflicto, se usa la predeterminada', () => {
    const parsed = parseReceipt('Total RD$ 100.00\nTasa US$ 1.00');
    expect(parsed.currencyDetected).toBeNull();
    expect(parsed.warnings.some((w) => w.code === 'currencyConflict')).toBe(true);
  });

  test('el signo de moneda no se queda en la descripción', () => {
    expect(line('Pan RD$ 10.00').description).toBe('Pan');
  });
});
