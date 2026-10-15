import {
  addLine,
  editLineAmount,
  editLineAmountText,
  parseReceipt,
  registrationOptions,
  removeLine,
  setLineRole,
  toggleSelected,
} from '../src/domain/receipt';

// ids: l1 Pizza, l2 Ensalada, l3 Cerveza, l4 Jugo (todas ítems), l5 subtotal, l6 ITBIS, l7 propina, l8 total
const RESTAURANT = [
  'Pizza 1,300.00',
  'Ensalada 450.00',
  'Cerveza 540.00',
  'Jugo 175.00',
  'SUBTOTAL 2,465.00',
  'ITBIS 18% 443.70',
  'PROPINA LEGAL 10% 246.50',
  'TOTAL A PAGAR 3,155.20',
].join('\n');

describe('receipt/options: opción 1, solo el total pagado', () => {
  test('devuelve el total pagado en centavos', () => {
    const o = registrationOptions(parseReceipt(RESTAURANT));
    expect(o.totalOnly).toMatchObject({ available: true, amountMinor: 315_520, warnings: [] });
  });

  test('sin total no se inventa: monto null y warning', () => {
    const o = registrationOptions(parseReceipt('Pan 10.00\nAgua 5.00'));
    expect(o.totalOnly.amountMinor).toBeNull();
    expect(o.totalOnly.available).toBe(false);
    expect(o.totalOnly.warnings[0]?.code).toBe('noTotal');
  });

  test('prefiere el total pagado sobre el genérico', () => {
    const o = registrationOptions(parseReceipt('Pan 100.00\nTOTAL 100.00\nTOTAL PAGADO 100.00'));
    expect(o.totalOnly.amountMinor).toBe(10_000);
  });
});

describe('receipt/options: opción 2, ítems + ITBIS + propina − descuento', () => {
  test('suma y la comprueba contra el total', () => {
    const o = registrationOptions(parseReceipt(RESTAURANT)).itemsWithCharges;
    expect(o).toMatchObject({
      available: true,
      amountMinor: 315_520,
      matchesTotal: true,
      differenceMinor: 0,
      components: { itemsMinor: 246_500, taxMinor: 44_370, tipMinor: 24_650, discountMinor: 0 },
    });
    expect(o.warnings).toEqual([]);
  });

  test('resta el descuento', () => {
    const o = registrationOptions(
      parseReceipt('A 819.00\nSUBTOTAL 819.00\nDESCUENTO -81.90\nITBIS 132.68\nTOTAL A PAGAR 869.78'),
    ).itemsWithCharges;
    expect(o.amountMinor).toBe(86_978);
    expect(o.matchesTotal).toBe(true);
  });

  test('si no coincide con el total lo avisa con la diferencia exacta', () => {
    const o = registrationOptions(parseReceipt(RESTAURANT.replace('3,155.20', '3,200.00'))).itemsWithCharges;
    expect(o.matchesTotal).toBe(false);
    expect(o.differenceMinor).toBe(4_480);
    expect(o.warnings).toEqual([expect.objectContaining({ code: 'totalMismatch', amountMinor: 4_480 })]);
  });

  test('tolerancia configurable para la comprobación', () => {
    const parsed = parseReceipt(RESTAURANT.replace('3,155.20', '3,155.25'));
    expect(registrationOptions(parsed).itemsWithCharges.matchesTotal).toBe(false);
    expect(registrationOptions(parsed, undefined, { toleranceMinor: 5 }).itemsWithCharges.matchesTotal).toBe(true);
  });

  test('sin total: calcula pero no compara', () => {
    const o = registrationOptions(parseReceipt('A 100.00\nITBIS 18.00')).itemsWithCharges;
    expect(o.amountMinor).toBe(11_800);
    expect(o.matchesTotal).toBeNull();
    expect(o.warnings[0]?.code).toBe('noTotal');
  });

  test('descuento mayor que todo: no disponible, sin monto negativo', () => {
    const o = registrationOptions(parseReceipt('A 10.00\nDESCUENTO 50.00')).itemsWithCharges;
    expect(o.amountMinor).toBeNull();
    expect(o.available).toBe(false);
    expect(o.warnings[0]?.code).toBe('negativeResult');
  });

  test('ITBIS incluido no se suma', () => {
    const o = registrationOptions(parseReceipt('A 118.00\nITBIS incluido 18.00\nTOTAL 118.00')).itemsWithCharges;
    expect(o.amountMinor).toBe(11_800);
    expect(o.matchesTotal).toBe(true);
  });

  test('ignora líneas ilegibles y desconocidas', () => {
    const o = registrationOptions(parseReceipt('A 100.00\nITBIS ???\nMesa 7\nEFECTIVO 500.00')).itemsWithCharges;
    expect(o.amountMinor).toBe(10_000);
  });
});

describe('receipt/options: opción 3, ítems seleccionados', () => {
  test('por defecto todos los ítems, con warning explícito de que omite impuestos y propina', () => {
    const o = registrationOptions(parseReceipt(RESTAURANT)).selectedItems;
    expect(o.amountMinor).toBe(246_500);
    expect(o.omittedMinor).toBe(69_020);
    expect(o.warnings[0]).toMatchObject({ code: 'omitsTaxesAndTip', amountMinor: 69_020 });
    expect(o.warnings[0]?.message).toContain('omite impuestos y propina');
  });

  test('selección parcial: Pizza + Jugo = 1,475.00', () => {
    const o = registrationOptions(parseReceipt(RESTAURANT), ['l1', 'l4']).selectedItems;
    expect(o.amountMinor).toBe(147_500);
    expect(o.selectedIds).toEqual(['l1', 'l4']);
    expect(o.warnings.map((w) => w.code)).toEqual(['omitsTaxesAndTip', 'partialSelection']);
    expect(o.warnings[1]?.amountMinor).toBe(99_000);
  });

  test('acepta un Set y descarta ids que no son ítems', () => {
    const o = registrationOptions(parseReceipt(RESTAURANT), new Set(['l2', 'l6', 'zzz'])).selectedItems;
    expect(o.selectedIds).toEqual(['l2']);
    expect(o.amountMinor).toBe(45_000);
  });

  test('selección vacía: sin monto', () => {
    const o = registrationOptions(parseReceipt(RESTAURANT), []).selectedItems;
    expect(o).toMatchObject({ available: false, amountMinor: null });
    expect(o.warnings.map((w) => w.code)).toContain('noItemsSelected');
  });

  test('la selección no cambia las opciones 1 y 2', () => {
    const parsed = parseReceipt(RESTAURANT);
    const all = registrationOptions(parsed);
    const some = registrationOptions(parsed, ['l1']);
    expect(some.totalOnly).toEqual(all.totalOnly);
    expect(some.itemsWithCharges).toEqual(all.itemsWithCharges);
  });

  test('toggleSelected alterna sin mutar', () => {
    const start = ['l1', 'l2'];
    expect(toggleSelected(start, 'l2')).toEqual(['l1']);
    expect(toggleSelected(start, 'l3')).toEqual(['l1', 'l2', 'l3']);
    expect(start).toEqual(['l1', 'l2']);
  });
});

describe('receipt/options: recálculo en vivo con líneas editadas', () => {
  test('editar un importe recalcula las tres opciones', () => {
    const parsed = parseReceipt(RESTAURANT);
    const edited = editLineAmount(parsed.lines, 'l4', 20_000);
    const o = registrationOptions({ lines: edited, currency: parsed.currency });
    expect(o.itemsWithCharges.amountMinor).toBe(318_020);
    expect(o.itemsWithCharges.matchesTotal).toBe(false);
    expect(o.itemsWithCharges.differenceMinor).toBe(-2_500);
    expect(o.selectedItems.amountMinor).toBe(249_000);
    expect(o.totalOnly.amountMinor).toBe(315_520);
  });

  test('editar con texto usa parseAmountToMinor', () => {
    const parsed = parseReceipt(RESTAURANT);
    const edited = editLineAmountText(parsed.lines, 'l4', 'RD$ 200.50');
    expect(edited.find((l) => l.id === 'l4')?.amountMinor).toBe(20_050);
  });

  test('las funciones de edición no mutan el original', () => {
    const parsed = parseReceipt(RESTAURANT);
    const before = JSON.stringify(parsed.lines);
    editLineAmount(parsed.lines, 'l1', 1);
    removeLine(parsed.lines, 'l1');
    setLineRole(parsed.lines, 'l1', 'tax');
    addLine(parsed.lines, { role: 'item', description: 'Extra', amountMinor: 100 });
    expect(JSON.stringify(parsed.lines)).toBe(before);
  });

  test('corregir el total editado hace que cuadre la opción 2', () => {
    const parsed = parseReceipt(RESTAURANT.replace('3,155.20', '3,000.00'));
    expect(registrationOptions(parsed).itemsWithCharges.matchesTotal).toBe(false);
    const fixed = editLineAmount(parsed.lines, 'l8', 315_520);
    expect(registrationOptions({ lines: fixed }).itemsWithCharges.matchesTotal).toBe(true);
  });

  test('quitar una línea de propina recalcula la opción 2', () => {
    const parsed = parseReceipt(RESTAURANT);
    const o = registrationOptions({ lines: removeLine(parsed.lines, 'l7') }).itemsWithCharges;
    expect(o.amountMinor).toBe(290_870);
    expect(o.matchesTotal).toBe(false);
  });

  test('reclasificar una línea desconocida como ITBIS la suma', () => {
    const parsed = parseReceipt('A 100.00\nCargo raro 18.00\nTOTAL 118.00');
    expect(registrationOptions(parsed).itemsWithCharges.amountMinor).toBe(11_800);
    const lines = setLineRole(parsed.lines, 'l2', 'tax');
    const o = registrationOptions({ lines }).itemsWithCharges;
    expect(o.components).toMatchObject({ itemsMinor: 10_000, taxMinor: 1_800 });
  });

  test('añadir una línea manual y un total manual', () => {
    const parsed = parseReceipt('A 100.00');
    const withTax = addLine(parsed.lines, { role: 'tax', description: 'ITBIS', amountMinor: 1_800 });
    const withTotal = addLine(withTax, { role: 'total', description: 'Total', amountMinor: 11_800 });
    expect(withTotal.map((l) => l.id)).toEqual(['l1', 'm1', 'm2']);
    const o = registrationOptions({ lines: withTotal });
    expect(o.itemsWithCharges.matchesTotal).toBe(true);
    expect(o.totalOnly.amountMinor).toBe(11_800);
  });

  test('editar una línea ilegible la vuelve utilizable', () => {
    const parsed = parseReceipt('A 100.00\nITBIS 18% ???\nTOTAL 118.00');
    expect(parsed.lines[1]?.role).toBe('unreadable');
    const lines = setLineRole(editLineAmount(parsed.lines, 'l2', 1_800), 'l2', 'tax');
    expect(registrationOptions({ lines }).itemsWithCharges.matchesTotal).toBe(true);
  });

  test('importes inválidos o líneas inexistentes lanzan error', () => {
    const parsed = parseReceipt(RESTAURANT);
    expect(() => editLineAmount(parsed.lines, 'l1', -1)).toThrow();
    expect(() => editLineAmount(parsed.lines, 'l1', 10.5)).toThrow();
    expect(() => editLineAmount(parsed.lines, 'nope', 100)).toThrow();
    expect(() => removeLine(parsed.lines, 'nope')).toThrow();
  });

  test('todos los montos devueltos son centavos enteros', () => {
    const o = registrationOptions(parseReceipt(RESTAURANT), ['l1', 'l3']);
    const amounts = [
      o.totalOnly.amountMinor,
      o.itemsWithCharges.amountMinor,
      o.selectedItems.amountMinor,
      o.selectedItems.omittedMinor,
    ];
    for (const amount of amounts) expect(Number.isInteger(amount)).toBe(true);
  });

  test('la moneda detectada viaja con las opciones', () => {
    expect(registrationOptions(parseReceipt('Latte 4.50 USD\nTotal 4.50')).currency).toBe('USD');
    expect(registrationOptions({ lines: [] }).currency).toBe('DOP');
  });
});
