import * as fs from 'fs';
import * as path from 'path';
import { parseNaturalInput } from '../src/domain/parser';
import type { ParsedItem, ParserCategory, ParserContext } from '../src/domain/parser';
import { addDays, daysFromCivil, civilFromDays, weekdayOf, parseIso } from '../src/domain/parser/dates';
import { normalizeText, phraseForms, wordForms, withinOneEdit } from '../src/domain/parser/normalize';
import { parseNumberWords } from '../src/domain/parser/numbers';
import type { Flow } from '../src/domain/types';

const CATS = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures/synthetic/parser/categories.json'), 'utf8'),
) as ParserCategory[];

// 2026-10-15 es jueves (1 ene 2026 = jueves; día 288 del año; 287 % 7 = 0).
const TODAY = '2026-10-15';

function ctx(activeFlow: Flow = 'expense', today = TODAY, categories: ParserCategory[] = CATS): ParserContext {
  return { today, activeFlow, categories };
}
function parse(text: string, flow: Flow = 'expense', today = TODAY, categories: ParserCategory[] = CATS) {
  return parseNaturalInput(text, ctx(flow, today, categories));
}
function one(text: string, flow: Flow = 'expense', today = TODAY, categories: ParserCategory[] = CATS): ParsedItem {
  const r = parse(text, flow, today, categories);
  expect(r.items).toHaveLength(1);
  return r.items[0] as ParsedItem;
}
const codes = (item: ParsedItem) => item.warnings.map((w) => w.code);
const topCategory = (item: ParsedItem) => item.categoryCandidates[0]?.categoryId;

describe('parser: casos obligatorios', () => {
  test('propina con "di"', () => {
    const item = one('Di 200 pesos de propina a alguien en la calle');
    expect(item.flow).toBe('expense');
    expect(item.flowReason).toBe('verbo');
    expect(item.amountMinor).toBe(20_000);
    expect(item.currency).toBe('DOP');
    expect(topCategory(item)).toBe('exp-propinas');
    expect(item.description).toBe('Propina a alguien en la calle');
    expect(item.unmatchedConcept).toBeNull();
  });
  test('Uber Eats', () => {
    const item = one('Gasté 850 en Uber Eats');
    expect(item.amountMinor).toBe(85_000);
    expect(item.flow).toBe('expense');
    expect(topCategory(item)).toBe('exp-comida');
    expect(item.warnings).toEqual([]);
  });
  test('PedidosYa con coma de miles', () => {
    const item = one('Gasté 1,250 en PedidosYa');
    expect(item.amountMinor).toBe(125_000);
    expect(topCategory(item)).toBe('exp-comida');
    expect(item.warnings).toEqual([]);
  });
  test('universidad', () => {
    const item = one('Gasté 18,000 en la universidad');
    expect(item.amountMinor).toBe(1_800_000);
    expect(topCategory(item)).toBe('exp-educacion');
    expect(item.description).toBe('Universidad');
  });
  test('nómina como ingreso', () => {
    const item = one('Me pagaron 45,000 de nómina');
    expect(item.flow).toBe('income');
    expect(item.flowReason).toBe('verbo');
    expect(item.amountMinor).toBe(4_500_000);
    expect(topCategory(item)).toBe('inc-nomina');
    expect(item.description).toBe('Nómina');
  });
});

describe('parser: normalización', () => {
  test('minúsculas y sin tildes', () => expect(normalizeText('GASTÉ Ñandú').text).toBe('gaste nandu'));
  test('el mapa conserva la longitud', () => {
    const n = normalizeText('Café con ñame');
    expect(n.map).toHaveLength(n.text.length);
  });
  test('acentos descompuestos (NFD) también se limpian', () => {
    expect(normalizeText('gasté').text).toBe('gaste');
  });
  test('singulariza plurales regulares', () => {
    expect(wordForms('farmacias')).toContain('farmacia');
    expect(wordForms('papeles')).toContain('papel');
    expect(wordForms('luces')).toContain('luz');
  });
  test('no destruye palabras cortas', () => expect(wordForms('gas')).toEqual(['gas']));
  test('une palabras partidas por el dictado', () => expect(phraseForms(['pedidos', 'ya'])).toContain('pedidosya'));
  test('distancia de edición de uno', () => {
    expect(withinOneEdit('farmacia', 'farmasia')).toBe(true);
    expect(withinOneEdit('farmacia', 'farmacias')).toBe(true);
    expect(withinOneEdit('farmacia', 'farmcia')).toBe(true);
    expect(withinOneEdit('farmacia', 'formacio')).toBe(false);
  });
  test('"la farmacia" coincide con Farmacia', () => expect(topCategory(one('Gasté 300 en la farmacia'))).toBe('exp-farmacia'));
  test('"farmacias" en plural coincide con Farmacia', () => expect(topCategory(one('Gasté 300 en las farmacias'))).toBe('exp-farmacia'));
  test('palabra clave con tilde coincide sin tilde', () => expect(topCategory(one('Pagué 5000 de matricula'))).toBe('exp-educacion'));
  test('mayúsculas y puntuación', () => {
    const item = one('¡GASTÉ 200 PESOS EN LA FARMACIA!');
    expect(item.amountMinor).toBe(20_000);
    expect(topCategory(item)).toBe('exp-farmacia');
  });
  test('saltos de línea y espacios repetidos', () => {
    const item = one('gaste   200\n en   taxi');
    expect(item.amountMinor).toBe(20_000);
    expect(topCategory(item)).toBe('exp-transporte');
  });
  test('emoji en la frase no rompe el parseo', () => expect(one('Gasté 200 💸 en taxi').amountMinor).toBe(20_000));
  test('error de dictado de una letra en palabra clave larga (peso menor)', () => {
    const item = one('Gasté 300 en la farmasia');
    expect(item.categoryCandidates[0]?.categoryId).toBe('exp-farmacia');
    expect(item.categoryCandidates[0]?.score).toBe(6);
  });
  test('no hay corrección difusa en palabras cortas', () => {
    expect(one('Gasté 300 en lus').categoryCandidates).toEqual([]);
  });
});

describe('parser: entradas vacías o sin monto', () => {
  test('texto vacío', () => {
    const r = parse('');
    expect(r.items).toEqual([]);
    expect(r.warnings.map((w) => w.code)).toEqual(['empty_input']);
  });
  test('solo espacios', () => expect(parse('   \n ').warnings.map((w) => w.code)).toEqual(['empty_input']));
  test('sin monto', () => {
    const r = parse('fui a la farmacia');
    expect(r.items).toEqual([]);
    expect(r.warnings.map((w) => w.code)).toEqual(['no_amount']);
  });
  test('monto en cero se ignora con aviso', () => {
    const r = parse('gasté 0 en taxi');
    expect(r.items).toEqual([]);
    expect(r.warnings.map((w) => w.code)).toEqual(['amount_zero', 'no_amount']);
  });
  test('separadores inválidos se avisan y no producen monto', () => {
    const r = parse('gasté 5,6,7 en taxi');
    expect(r.items).toEqual([]);
    expect(r.warnings.map((w) => w.code)).toContain('amount_invalid');
  });
  test('monto fuera de rango se rechaza', () => {
    const r = parse('gasté 99,999,999,999,999 en taxi');
    expect(r.items).toEqual([]);
    expect(r.warnings.map((w) => w.code)).toContain('amount_invalid');
  });
  test('today inválido lanza error', () => {
    expect(() => parseNaturalInput('gasté 5', { today: '2026-13-01', activeFlow: 'expense', categories: [] })).toThrow();
    expect(() => parseNaturalInput('gasté 5', { today: '2026-02-30', activeFlow: 'expense', categories: [] })).toThrow();
  });
  test('basura aleatoria no lanza', () => {
    for (const s of ['$', '$$$ ...', 'mil mil mil', 'rd$ rd$', 'y y y', '1.2.3.4', ',,,', 'el el el', 'hace dias', '💸💸']) {
      expect(() => parse(s)).not.toThrow();
    }
  });
});

describe('parser: flujo por verbo', () => {
  test.each([
    ['Gasté 100 en taxi', 'expense'],
    ['Pagué 100 de luz', 'expense'],
    ['Compré 100 de medicina', 'expense'],
    ['Me cobraron 100 de internet', 'expense'],
    ['Propina 100', 'expense'],
    ['Di 100 de propina', 'expense'],
    ['Recibí 100 de un cliente', 'income'],
    ['Me pagaron 100 de una venta', 'income'],
    ['Cobré 100 de comisión', 'income'],
    ['Ingresé 100 de bono', 'income'],
    ['Me depositaron 100 de sueldo', 'income'],
    ['Depositaron 100 del cuadre', 'income'],
    ['Vendí 100 de pollo', 'income'],
    ['Gané 100 de comisión', 'income'],
  ] as Array<[string, Flow]>)('"%s" es %s por verbo', (text, flow) => {
    // La pestaña activa es la contraria para probar que el verbo gana.
    const item = one(text, flow === 'expense' ? 'income' : 'expense');
    expect(item.flow).toBe(flow);
    expect(item.flowReason).toBe('verbo');
    expect(item.amountMinor).toBe(10_000);
  });
  test('sin verbo usa la pestaña de gastos', () => {
    const item = one('200 en taxi', 'expense');
    expect(item.flow).toBe('expense');
    expect(item.flowReason).toBe('pestaña activa');
  });
  test('sin verbo usa la pestaña de ingresos', () => {
    const item = one('45000 de nómina', 'income');
    expect(item.flow).toBe('income');
    expect(item.flowReason).toBe('pestaña activa');
    expect(topCategory(item)).toBe('inc-nomina');
  });
  test('verbo de ingreso con la palabra propina gana sobre propina', () => {
    const item = one('Recibí 300 de propina', 'expense');
    expect(item.flow).toBe('income');
    expect(topCategory(item)).toBe('inc-propinas');
  });
  test('"recibo" (comprobante) no es el verbo recibí', () => {
    const item = one('Pagué el recibo de luz 800', 'income');
    expect(item.flow).toBe('expense');
    expect(topCategory(item)).toBe('exp-servicios');
  });
  test('el verbo se quita de la descripción', () => expect(one('Gasté 500 en pollo').description).toBe('Pollo'));
});

describe('parser: reembolsos', () => {
  test('"me devolvieron" conserva el flujo de gasto', () => {
    const item = one('Me devolvieron 500 de la compra del cargador', 'income');
    expect(item.isRefund).toBe(true);
    expect(item.flow).toBe('expense');
    expect(item.flowReason).toBe('verbo');
    expect(item.amountMinor).toBe(50_000);
  });
  test('"reembolso" sigue la pestaña activa (gastos)', () => {
    const item = one('Reembolso de 300 de la farmacia', 'expense');
    expect(item.isRefund).toBe(true);
    expect(item.flow).toBe('expense');
    expect(item.flowReason).toBe('pestaña activa');
    expect(topCategory(item)).toBe('exp-farmacia');
  });
  test('"devolución" sigue la pestaña activa (ingresos)', () => {
    const item = one('Devolución 1,000 de un cliente', 'income');
    expect(item.isRefund).toBe(true);
    expect(item.flow).toBe('income');
    expect(item.amountMinor).toBe(100_000);
  });
  test('un verbo explícito manda sobre el reembolso genérico', () => {
    const item = one('Devolución de lo que vendí 700', 'expense');
    expect(item.isRefund).toBe(true);
    expect(item.flow).toBe('income');
  });
  test('una compra normal no es reembolso', () => expect(one('Gasté 500 en taxi').isRefund).toBe(false));
  test('"me reembolsaron" con montos y fecha', () => {
    const item = one('Me reembolsaron 1,200 ayer');
    expect(item.isRefund).toBe(true);
    expect(item.amountMinor).toBe(120_000);
    expect(item.date).toBe('2026-10-14');
  });
});

describe('parser: montos con dígitos', () => {
  test.each([
    ['gasté 1,200.50 en taxi', 120_050],
    ['gasté 15000 en taxi', 1_500_000],
    ['gasté 19.99 en netflix', 1_999],
    ['gasté 1,250.75 en cena', 125_075],
    ['gasté 1.200,50 en cena', 120_050],
    ['gasté 1,200,000 en universidad', 120_000_000],
    ['gasté 1.200.000 en universidad', 120_000_000],
    ['gasté 10.5 en taxi', 1_050],
    ['gasté 1,5 en taxi', 150],
    ['gasté 2 mil en taxi', 200_000],
    ['gasté 2.5 mil en taxi', 250_000],
    ['gasté 2 mil 500 en taxi', 250_000],
    ['gasté 2 mil quinientos en taxi', 250_000],
    ['gasté 1.5 millones en universidad', 150_000_000],
    ['gasté 2 millones de pesos en universidad', 200_000_000],
  ])('%s -> %i centavos', (text, expected) => {
    expect(one(text).amountMinor).toBe(expected);
  });
  test('todo monto es entero seguro (sin float)', () => {
    for (const s of ['gasté 0.07', 'gasté 0.10', 'gasté 1.15', 'gasté 4.35 en taxi', 'gasté 1,000.01']) {
      const a = one(s).amountMinor;
      expect(Number.isSafeInteger(a)).toBe(true);
    }
    expect(one('gasté 0.10').amountMinor).toBe(10);
    expect(one('gasté 1.15').amountMinor).toBe(115);
    expect(one('gasté 4.35 en taxi').amountMinor).toBe(435);
    expect(one('gasté 1,000.01').amountMinor).toBe(100_001);
  });
  test('"1.200" avisa separador ambiguo y vale 1200', () => {
    const item = one('gasté 1.200 en taxi');
    expect(item.amountMinor).toBe(120_000);
    expect(codes(item)).toContain('separator_ambiguous');
  });
  test('"1,200" y "1.200.000" no avisan separador', () => {
    expect(codes(one('gasté 1,200 en taxi'))).not.toContain('separator_ambiguous');
    expect(codes(one('gasté 1.200.000 en taxi'))).not.toContain('separator_ambiguous');
  });
  test('"1 200" dictado con espacio se une y se marca dudoso', () => {
    const item = one('gasté 1 200 en taxi');
    expect(item.amountMinor).toBe(120_000);
    expect(codes(item)).toContain('amount_doubtful');
  });
  test('monto menor a un peso es dudoso', () => {
    const item = one('gasté 0.50 en taxi');
    expect(item.amountMinor).toBe(50);
    expect(codes(item)).toContain('amount_doubtful');
  });
  test('monto muy grande es dudoso', () => {
    const item = one('gasté 1.5 millones en universidad');
    expect(codes(item)).toContain('amount_doubtful');
  });
  test('monto normal no tiene avisos', () => expect(one('gasté 2000 en taxi').warnings).toEqual([]));
});

describe('parser: monedas', () => {
  test('RD$ con espacio', () => {
    const item = one('Gasté RD$ 200 en taxi');
    expect(item.amountMinor).toBe(20_000);
    expect(item.currency).toBe('DOP');
    expect(item.description).toBe('Taxi');
    expect(item.warnings).toEqual([]);
  });
  test('RD$ pegado', () => expect(one('Gasté RD$200 en taxi').amountMinor).toBe(20_000));
  test('"$50" cuenta como pesos y avisa', () => {
    const item = one('Gasté $50 en taxi');
    expect(item.currency).toBe('DOP');
    expect(item.amountMinor).toBe(5_000);
    expect(codes(item)).toContain('currency_ambiguous');
  });
  test('"50 dólares" es USD', () => {
    const item = one('Gasté 50 dólares en netflix');
    expect(item.currency).toBe('USD');
    expect(item.amountMinor).toBe(5_000);
    expect(topCategory(item)).toBe('exp-entretenimiento');
  });
  test('"US$ 20"', () => {
    const item = one('Pagué US$ 20 de spotify');
    expect(item.currency).toBe('USD');
    expect(item.amountMinor).toBe(2_000);
  });
  test('"usd 30" y "30 usd"', () => {
    expect(one('Gasté USD 30 en cine').currency).toBe('USD');
    expect(one('Gasté 30 usd en cine').amountMinor).toBe(3_000);
  });
  test('"pesos" es DOP', () => expect(one('Gasté 200 pesos en taxi').currency).toBe('DOP'));
  test('sin moneda es DOP', () => expect(one('Gasté 200 en taxi').currency).toBe('DOP'));
  test('"dólares americanos" y "pesos dominicanos" no ensucian la descripción', () => {
    expect(one('Gasté 50 dólares americanos en farmacia').description).toBe('Farmacia');
    expect(one('Gasté 500 pesos dominicanos en farmacia').description).toBe('Farmacia');
  });
  test('moneda suelta en el segmento aplica al monto', () => {
    const item = one('Gasté 50 en netflix en dólares');
    expect(item.currency).toBe('USD');
  });
  test('"un dólar" cuenta como monto (1 USD)', () => {
    const item = one('Gasté un dólar en una guagua');
    expect(item.currency).toBe('USD');
    expect(item.amountMinor).toBe(100);
  });
});

describe('parser: números en palabras', () => {
  test.each([
    ['mil doscientos cincuenta', 125_000],
    ['dos mil quinientos', 250_000],
    ['ciento veinticinco', 12_500],
    ['un millón doscientos mil', 120_000_000],
    ['treinta y cinco', 3_500],
    ['veintiún mil', 2_100_000],
    ['cien', 10_000],
    ['mil', 100_000],
    ['quince mil', 1_500_000],
    ['doscientas cincuenta', 25_000],
    ['dos millones quinientos mil', 250_000_000],
    ['novecientos noventa y nueve mil novecientos noventa y nueve', 99_999_900],
    ['ochenta y siete', 8_700],
    ['quinientos', 50_000],
  ])('"%s" -> %i centavos', (words, expected) => {
    expect(one(`Gasté ${words} pesos en taxi`).amountMinor).toBe(expected);
  });
  test('sin la palabra pesos también', () => expect(one('Gasté mil doscientos cincuenta en comida').amountMinor).toBe(125_000));
  test('parseNumberWords se detiene en una palabra ajena', () => {
    expect(parseNumberWords(['dos', 'mil', 'quinientos', 'en', 'taxi'])).toEqual({ value: 2500, count: 3 });
  });
  test('parseNumberWords rechaza secuencias inválidas', () => {
    expect(parseNumberWords(['taxi'])).toBeNull();
    expect(parseNumberWords(['treinta', 'cinco'])).toEqual({ value: 30, count: 1 });
    expect(parseNumberWords(['dos', 'tres'])).toEqual({ value: 2, count: 1 });
    expect(parseNumberWords(['mil', 'mil'])).toEqual({ value: 1000, count: 1 });
    expect(parseNumberWords(['cinco', 'millones', 'mil'])).toEqual({ value: 5_001_000, count: 3 });
  });
  test('"cinco" seguido de preposición es monto', () => expect(one('Gasté cinco en café').amountMinor).toBe(500));
  test('"un" suelto sin moneda no es monto', () => {
    const r = parse('Compré un taxi');
    expect(r.items).toEqual([]);
  });
  test('cantidad con sustantivo no es el precio ("3 pizzas")', () => {
    const item = one('Compré 3 pizzas por 1500');
    expect(item.amountMinor).toBe(150_000);
    expect(codes(item)).not.toContain('multiple_amounts');
  });
  test('cantidad en palabras no es el precio ("tres pizzas")', () => {
    expect(one('Compré tres pizzas por quinientos pesos').amountMinor).toBe(50_000);
  });
});

describe('parser: fechas relativas', () => {
  test('sin fecha es hoy', () => expect(one('Gasté 100 en taxi').date).toBe(TODAY));
  test('hoy', () => expect(one('Gasté 100 en taxi hoy').date).toBe(TODAY));
  test('ayer', () => expect(one('Ayer gasté 100 en taxi').date).toBe('2026-10-14'));
  test('anteayer', () => expect(one('Gasté 100 en taxi anteayer').date).toBe('2026-10-13'));
  test('antes de ayer', () => expect(one('Gasté 100 en taxi antes de ayer').date).toBe('2026-10-13'));
  test('anoche', () => expect(one('Gasté 100 anoche en cena').date).toBe('2026-10-14'));
  test.each([
    ['el lunes', '2026-10-12'],
    ['el martes', '2026-10-13'],
    ['el miércoles', '2026-10-14'],
    ['el viernes', '2026-10-09'],
    ['el sábado', '2026-10-10'],
    ['el domingo', '2026-10-11'],
    ['el lunes pasado', '2026-10-12'],
    ['el pasado lunes', '2026-10-12'],
  ])('"%s" es el más reciente ya ocurrido', (phrase, date) => {
    expect(one(`Gasté 100 en taxi ${phrase}`).date).toBe(date);
  });
  test('el mismo día de la semana de hoy es el de hace 7 días', () => expect(one('Gasté 100 en taxi el jueves').date).toBe('2026-10-08'));
  test('"Santo Domingo" no es el domingo', () => {
    expect(one('Gasté 300 en Santo Domingo').date).toBe(TODAY);
    expect(one('Gasté 300 en Santo Domingo el domingo').date).toBe('2026-10-11');
  });
  test('"el 5" es el 5 de este mes', () => expect(one('Gasté 100 en taxi el 5').date).toBe('2026-10-05'));
  test('"el 15" cuando hoy es 15 es hoy', () => expect(one('Gasté 100 en taxi el 15').date).toBe('2026-10-15'));
  test('"el 20" aún no llegó este mes: es el del mes pasado', () => {
    const item = one('Gasté 100 en taxi el 20');
    expect(item.date).toBe('2026-09-20');
    expect(codes(item)).not.toContain('future_date');
  });
  test('"el 5 de octubre"', () => expect(one('Gasté 100 en taxi el 5 de octubre').date).toBe('2026-10-05'));
  test('"el 5 de enero de 2025"', () => expect(one('Gasté 100 en taxi el 5 de enero de 2025').date).toBe('2025-01-05'));
  test('"hace 3 días" y "hace tres días"', () => {
    expect(one('Gasté 100 en taxi hace 3 días').date).toBe('2026-10-12');
    expect(one('Gasté 100 en taxi hace tres días').date).toBe('2026-10-12');
  });
  test('"hace dos semanas" y "hace una semana"', () => {
    expect(one('Gasté 100 en taxi hace dos semanas').date).toBe('2026-10-01');
    expect(one('Gasté 100 en taxi hace una semana').date).toBe('2026-10-08');
  });
  test('la fecha no se confunde con el monto', () => {
    const item = one('Gasté 300 el 5 de octubre');
    expect(item.amountMinor).toBe(30_000);
    expect(item.date).toBe('2026-10-05');
    expect(one('Gasté 300 en taxi el 5').amountMinor).toBe(30_000);
    expect(one('Gasté 300 hace 3 días').amountMinor).toBe(30_000);
  });
  test('fecha futura avisa', () => {
    const item = one('Pagué 100 de luz el 28 de diciembre');
    expect(item.date).toBe('2026-12-28');
    expect(codes(item)).toContain('future_date');
  });
  test('mañana es futura y avisa', () => {
    const item = one('Pagaré... gasté 100 mañana');
    expect(item.date).toBe('2026-10-16');
    expect(codes(item)).toContain('future_date');
  });
  test('"pasado mañana" suma dos días', () => expect(one('Gasté 100 pasado mañana').date).toBe('2026-10-17'));
  test('"esta mañana" es hoy y no avisa', () => {
    const item = one('Gasté 100 en desayuno esta mañana');
    expect(item.date).toBe(TODAY);
    expect(codes(item)).not.toContain('future_date');
  });
  test('fecha inexistente avisa y usa hoy', () => {
    const item = one('Gasté 100 el 31 de febrero');
    expect(item.date).toBe(TODAY);
    expect(codes(item)).toContain('date_invalid');
  });
  test('pasa de mes: ayer y anteayer', () => {
    expect(one('gasté 100 ayer', 'expense', '2026-03-02').date).toBe('2026-03-01');
    expect(one('gasté 100 anteayer', 'expense', '2026-03-02').date).toBe('2026-02-28');
  });
  test('año bisiesto', () => expect(one('gasté 100 ayer', 'expense', '2028-03-01').date).toBe('2028-02-29'));
  test('"el 31" salta a un mes que sí tiene 31', () => expect(one('gasté 100 el 31', 'expense', '2026-03-15').date).toBe('2026-01-31'));
  test('pasa de año', () => {
    expect(one('gasté 100 hace 5 días', 'expense', '2026-01-03').date).toBe('2025-12-29');
    expect(one('gasté 100 el 30', 'expense', '2026-01-03').date).toBe('2025-12-30');
  });
  test('depende de ctx.today y no del reloj', () => {
    const spy = jest.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('el parser no debe leer el reloj');
    });
    try {
      expect(one('gasté 100 ayer', 'expense', '2020-06-10').date).toBe('2020-06-09');
      expect(one('gasté 100 ayer', 'expense', '2031-01-01').date).toBe('2030-12-31');
    } finally {
      spy.mockRestore();
    }
  });
  test('utilidades de calendario', () => {
    expect(weekdayOf('2026-10-15')).toBe(4);
    expect(weekdayOf('1970-01-01')).toBe(4);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(civilFromDays(daysFromCivil(2026, 10, 15))).toEqual({ y: 2026, m: 10, d: 15 });
  });
});

describe('parser: varios montos en una frase', () => {
  test('dos gastos', () => {
    const r = parse('Gasté 500 en comida y 200 en taxi');
    expect(r.items).toHaveLength(2);
    const [a, b] = r.items as [ParsedItem, ParsedItem];
    expect(a.amountMinor).toBe(50_000);
    expect(b.amountMinor).toBe(20_000);
    expect(topCategory(a)).toBe('exp-comida');
    expect(topCategory(b)).toBe('exp-transporte');
    expect(a.description).toBe('Comida');
    expect(b.description).toBe('Taxi');
    expect(a.segment).toBe('Gasté 500 en comida');
    expect(b.segment).toBe('200 en taxi');
    expect(codes(a)).toContain('multiple_amounts');
    expect(codes(b)).toContain('multiple_amounts');
  });
  test('el segundo hereda el verbo del primero', () => {
    const r = parse('Recibí 5000 de nómina y 800 de bono', 'expense');
    expect(r.items.map((i) => i.flow)).toEqual(['income', 'income']);
    expect(r.items.map((i) => i.flowReason)).toEqual(['verbo', 'verbo']);
    expect(r.items.map(topCategoryOf)).toEqual(['inc-nomina', 'inc-comisiones']);
  });
  test('cada segmento puede traer su propio verbo', () => {
    const r = parse('Recibí 5000 de nómina y gasté 300 en luz');
    expect(r.items.map((i) => i.flow)).toEqual(['income', 'expense']);
    expect(r.items.map((i) => i.amountMinor)).toEqual([500_000, 30_000]);
    expect(r.items.map(topCategoryOf)).toEqual(['inc-nomina', 'exp-servicios']);
  });
  test('tres montos con comas y "y"', () => {
    const r = parse('Gasté 500 en comida, 200 en taxi y 1,000 en farmacia');
    expect(r.items.map((i) => i.amountMinor)).toEqual([50_000, 20_000, 100_000]);
    expect(r.items.map(topCategoryOf)).toEqual(['exp-comida', 'exp-transporte', 'exp-farmacia']);
  });
  test('una sola fecha aplica a todos los movimientos', () => {
    const r = parse('Gasté 500 en comida y 200 en taxi ayer');
    expect(r.items.map((i) => i.date)).toEqual(['2026-10-14', '2026-10-14']);
  });
  test('varias fechas: cada segmento usa la suya', () => {
    const r = parse('Gasté 500 en comida hoy y 200 en taxi ayer');
    expect(r.items.map((i) => i.date)).toEqual([TODAY, '2026-10-14']);
  });
  test('montos en palabras y en dígitos juntos', () => {
    const r = parse('Gasté mil doscientos en comida y 300 en taxi');
    expect(r.items.map((i) => i.amountMinor)).toEqual([120_000, 30_000]);
  });
  test('monedas distintas por segmento', () => {
    const r = parse('Gasté 50 dólares en netflix y 300 pesos en taxi');
    expect(r.items.map((i) => i.currency)).toEqual(['USD', 'DOP']);
    expect(r.items.map((i) => i.amountMinor)).toEqual([5_000, 30_000]);
  });
  test('sin separador, las palabras sueltas se quedan con el monto anterior', () => {
    const r = parse('Gasté 500 comida 200 taxi');
    expect(r.items.map((i) => i.amountMinor)).toEqual([50_000, 20_000]);
  });
  test('una frase con un solo monto no avisa múltiples montos', () => expect(codes(one('Gasté 500 en comida y taxi'))).not.toContain('multiple_amounts'));
});

function topCategoryOf(i: ParsedItem): string | undefined {
  return i.categoryCandidates[0]?.categoryId;
}

describe('parser: categorías', () => {
  test('sin coincidencia sugiere concepto y no crea nada', () => {
    const item = one('Gasté 300 en cafetería');
    expect(item.categoryCandidates).toEqual([]);
    expect(item.unmatchedConcept).toBe('cafetería');
  });
  test('sugiere solo el primer sintagma', () => expect(one('Gasté 800 en tienda de mascotas').unmatchedConcept).toBe('tienda'));
  test('sin categorías en el contexto', () => {
    const item = one('Gasté 300 en la farmacia', 'expense', TODAY, []);
    expect(item.categoryCandidates).toEqual([]);
    expect(item.unmatchedConcept).toBe('farmacia');
  });
  test('con coincidencia no hay concepto sugerido', () => expect(one('Gasté 300 en taxi').unmatchedConcept).toBeNull());
  test('"uber eats" gana sobre "uber"', () => {
    const item = one('Gasté 850 en Uber Eats');
    expect(item.categoryCandidates.map((c) => c.categoryId)).toEqual(['exp-comida', 'exp-transporte']);
    expect(item.categoryCandidates[0]!.score).toBeGreaterThan(item.categoryCandidates[1]!.score);
    expect(codes(item)).not.toContain('category_ambiguous');
  });
  test('"uber" solo es Transporte', () => {
    const item = one('Gasté 300 en uber');
    expect(item.categoryCandidates.map((c) => c.categoryId)).toEqual(['exp-transporte']);
  });
  test('palabra clave repetida entre flujos: el contexto decide', () => {
    expect(topCategory(one('Propina 100', 'expense'))).toBe('exp-propinas');
    expect(topCategory(one('Recibí 100 de propina', 'expense'))).toBe('inc-propinas');
    expect(one('Propina 100', 'expense').categoryCandidates).toHaveLength(1);
  });
  test('categorías de otro flujo no se ofrecen', () => {
    const item = one('Gasté 100 de nómina');
    expect(item.categoryCandidates).toEqual([]);
  });
  test('empate entre categorías avisa ambigüedad', () => {
    const cats: ParserCategory[] = [
      { id: 'a', name: 'Colmado', flow: 'expense', kind: 'variable', keywords: ['colmado'] },
      { id: 'b', name: 'Mercado', flow: 'expense', kind: 'variable', keywords: ['colmado'] },
    ];
    const item = one('Gasté 100 en el colmado', 'expense', TODAY, cats);
    expect(item.categoryCandidates).toHaveLength(2);
    expect(codes(item)).toContain('category_ambiguous');
  });
  test('palabras clave de varias palabras valen más que las de una', () => {
    const cats: ParserCategory[] = [
      { id: 'a', name: 'Salud', flow: 'expense', kind: 'variable', keywords: ['seguro'] },
      { id: 'b', name: 'Auto', flow: 'expense', kind: 'fixed', keywords: ['seguro del carro'] },
    ];
    const item = one('Pagué 2000 del seguro del carro', 'expense', TODAY, cats);
    expect(item.categoryCandidates.map((c) => c.categoryId)).toEqual(['b', 'a']);
  });
  test('coincide por el nombre de la categoría aunque no tenga palabras clave', () => {
    const cats: ParserCategory[] = [{ id: 'x', name: 'Mascotas', flow: 'expense', kind: 'variable', keywords: [] }];
    expect(topCategory(one('Gasté 900 en mascotas', 'expense', TODAY, cats))).toBe('x');
  });
  test('plural en el texto, singular en la palabra clave', () => expect(topCategory(one('Gasté 900 en comidas'))).toBe('exp-comida'));
  test('palabras clave solo de relleno se ignoran', () => {
    const cats: ParserCategory[] = [{ id: 'x', name: 'Varios', flow: 'expense', kind: 'variable', keywords: ['de', 'el'] }];
    const item = one('Gasté 900 en el taxi de Juan', 'expense', TODAY, cats);
    expect(item.categoryCandidates).toEqual([]);
  });
  test('las palabras del verbo y del monto no cuentan como concepto', () => {
    const cats: ParserCategory[] = [{ id: 'x', name: 'Compras', flow: 'expense', kind: 'variable', keywords: ['compra'] }];
    const item = one('Compré 500 de zapatos', 'expense', TODAY, cats);
    expect(item.categoryCandidates).toEqual([]);
  });
});

describe('parser: descripción', () => {
  test('conserva tildes y mayúsculas del original', () => expect(one('Gasté 300 en Café Santo Domingo').description).toBe('Café Santo Domingo'));
  test('quita verbo, monto, moneda y preposición inicial', () => expect(one('Pagué RD$ 1,500 de luz').description).toBe('Luz'));
  test('quita la fecha', () => expect(one('Gasté 300 en taxi el 5 de octubre').description).toBe('Taxi'));
  test('solo verbo y monto deja descripción vacía y concepto nulo', () => {
    const item = one('Gasté 300');
    expect(item.description).toBe('');
    expect(item.unmatchedConcept).toBeNull();
  });
});

describe('parser: invariantes', () => {
  const SAMPLES = [
    'Gasté 850 en Uber Eats', 'Me pagaron 45,000 de nómina', 'Di 200 pesos de propina', 'gasté 2 mil 500',
    'Recibí 1.5 millones', 'ayer pagué mil doscientos de luz', 'Gasté 500 en comida y 200 en taxi',
    'Me devolvieron 300', '$50', 'RD$ 18,000 universidad', '1.200', 'gasté 3 pizzas por 450',
  ];
  test('todo monto es entero no negativo y la fecha es ISO', () => {
    for (const s of SAMPLES) {
      for (const item of parse(s).items) {
        expect(Number.isSafeInteger(item.amountMinor)).toBe(true);
        expect(item.amountMinor).toBeGreaterThan(0);
        expect(item.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(['DOP', 'USD']).toContain(item.currency);
        expect(['verbo', 'pestaña activa']).toContain(item.flowReason);
      }
    }
  });
  test('nunca devuelve categorías fuera del contexto', () => {
    const ids = new Set(CATS.map((c) => c.id));
    for (const s of SAMPLES) {
      for (const item of parse(s).items) {
        for (const c of item.categoryCandidates) expect(ids.has(c.categoryId)).toBe(true);
      }
    }
  });
  test('candidatos ordenados por puntaje descendente', () => {
    for (const s of SAMPLES) {
      for (const item of parse(s).items) {
        const scores = item.categoryCandidates.map((c) => c.score);
        expect([...scores].sort((a, b) => b - a)).toEqual(scores);
      }
    }
  });
  test('es determinista y no muta el contexto', () => {
    const c = ctx();
    const snapshot = JSON.stringify(c);
    const a = parseNaturalInput('Gasté 500 en comida y 200 en taxi', c);
    const b = parseNaturalInput('Gasté 500 en comida y 200 en taxi', c);
    expect(a).toEqual(b);
    expect(JSON.stringify(c)).toBe(snapshot);
  });
  test('el módulo no importa RN/Expo/red ni usa float, reloj o logs', () => {
    const dir = path.join(__dirname, '../src/domain/parser');
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
      const src = fs.readFileSync(path.join(dir, file), 'utf8');
      expect(src).not.toMatch(/from ['"](react|react-native|expo)/);
      expect(src).not.toMatch(/console\./);
      expect(src).not.toMatch(/parseFloat|toFixed|Date\.now|new Date|Math\.random/);
    }
  });
});

describe('montos negativos: el signo no se borra en silencio', () => {
  const ctx = { today: '2026-10-15', activeFlow: 'expense' as const, categories: [] };
  test.each([
    'Gasté -100 en taxi',
    'Gasté −100 en taxi',
    'Gasté -$100 en taxi',
    'Gasté -RD$100 en taxi',
    'Gasté $-100 en taxi',
    'Gasté US$-25.50 en taxi',
    '-100 taxi',
    'Taxi (-100)',
  ])('rechaza "%s" sin proponer un gasto positivo', (input) => {
    const result = parseNaturalInput(input, ctx);
    expect(result.items).toEqual([]);
    expect(result.warnings.map((w) => w.code)).toContain('amount_negative');
  });

  test('con varios montos solo se rechaza el negativo y se conserva el válido', () => {
    const result = parseNaturalInput('Gasté -100 en taxi y 200 en comida', ctx);
    expect(result.warnings.map((w) => w.code)).toContain('amount_negative');
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.amountMinor).toBe(20_000);
  });

  test.each([
    ['Gasté 100 en taxi - 2026-10-15', 10_000],
    ['Taxi - 100', 10_000],
    ['Pagué 100 el 15-10-2026', 10_000],
    ['Llamé al 809-555-1234 y gasté 50', 5_000],
  ])('un guion que no es signo no genera aviso: "%s"', (input, expected) => {
    const result = parseNaturalInput(input, ctx);
    expect(result.warnings.map((w) => w.code)).not.toContain('amount_negative');
    expect(result.items.some((i) => i.amountMinor === expected)).toBe(true);
  });

  test('el reembolso por palabra se conserva', () => {
    const result = parseNaturalInput('Me devolvieron 100 del taxi', ctx);
    expect(result.warnings.map((w) => w.code)).not.toContain('amount_negative');
    expect(result.items[0]?.isRefund).toBe(true);
  });
});

describe('calendario del parser alineado con el dominio', () => {
  test('el año 0000 no es una fecha válida', () => {
    expect(parseIso('0000-01-01')).toBeNull();
    expect(parseIso('0001-01-01')).not.toBeNull();
    expect(parseIso('1900-02-29')).toBeNull();
    expect(parseIso('2000-02-29')).not.toBeNull();
  });
});

describe('negativos con moneda y fechas habladas (revisión f9fdaae)', () => {
  const ctx = { today: '2026-10-15', activeFlow: 'expense' as const, categories: [] };
  test.each([
    'Gasté -USD100 en taxi', 'Gasté -US$ 100 en taxi', 'Gasté -US$100 en taxi', 'Gasté -RD$ 100 en taxi',
    'Gasté -DOP100 en taxi', 'Gasté USD -100 en taxi', 'Gasté US$ -100 en taxi', 'Gasté − US$100 en taxi',
    'Gasté − 100 en taxi',
  ])('rechaza "%s"', (input) => {
    const result = parseNaturalInput(input, ctx);
    expect(result.items).toEqual([]);
    expect(result.warnings.map((w) => w.code)).toContain('amount_negative');
  });

  test('varios montos: solo el negativo con moneda se rechaza; el otro conserva moneda y monto', () => {
    const result = parseNaturalInput('Gasté -USD100 en taxi y 200 en comida', ctx);
    expect(result.warnings.map((w) => w.code)).toContain('amount_negative');
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ amountMinor: 20_000 });
  });

  test.each(['Taxi - US$ 100', 'Taxi - USD100'])('guion con espacios no es signo: "%s"', (input) => {
    const result = parseNaturalInput(input, ctx);
    expect(result.warnings.map((w) => w.code)).not.toContain('amount_negative');
    expect(result.items[0]?.amountMinor).toBe(10_000);
  });

  test.each([
    ['Gasté 100 el 5 de enero de 0000', 'date_invalid'],
    ['Gasté 100 el 30 de febrero de 2026', 'date_invalid'],
    ['Gasté 100 el 29 de febrero de 1900', 'date_invalid'],
  ])('fecha hablada inválida: "%s"', (input, code) => {
    const result = parseNaturalInput(input, ctx);
    const codes = [...result.warnings, ...result.items.flatMap((i) => i.warnings)].map((w) => w.code);
    expect(codes).toContain(code);
  });

  test.each([
    ['Gasté 100 el 5 de enero de 0001', '0001-01-05'],
    ['Gasté 100 el 29 de febrero de 2000', '2000-02-29'],
    ['Gasté 100 el 29 de febrero de 2024', '2024-02-29'],
  ])('fecha hablada válida: "%s"', (input, date) => {
    const result = parseNaturalInput(input, ctx);
    expect(result.items[0]?.date).toBe(date);
    expect(result.items[0]?.warnings.map((w) => w.code) ?? []).not.toContain('date_invalid');
  });
});

describe('negativos con espaciado múltiple (revisión b8819e1)', () => {
  const ctx = { today: '2026-10-15', activeFlow: 'expense' as const, categories: [] };
  const spaces = ['', ' ', '  ', '   ', '\t', '\t\t', ' \t ', ' ', '  '];
  const currencies = ['', 'US$', 'USD', 'RD$', 'DOP', '$'];

  test('menos pegado + moneda + cualquier espaciado antes de la cifra: siempre se rechaza', () => {
    for (const cur of currencies) {
      for (const sp of spaces) {
        if (cur === '' && sp !== '') continue; // "- 100" sin moneda es un guion separador
        const input = `Gasté -${cur}${sp}100 en taxi`;
        const result = parseNaturalInput(input, ctx);
        expect({ input, items: result.items.length, neg: result.warnings.some((w) => w.code === 'amount_negative') })
          .toEqual({ input, items: 0, neg: true });
      }
    }
  });

  test('menos Unicode (−) con cualquier espaciado, con y sin moneda', () => {
    for (const cur of currencies) {
      for (const sp of spaces) {
        for (const sp2 of spaces) {
          const input = `Gasté −${sp}${cur}${sp2}100 en taxi`;
          const result = parseNaturalInput(input, ctx);
          expect({ input, items: result.items.length, neg: result.warnings.some((w) => w.code === 'amount_negative') })
            .toEqual({ input, items: 0, neg: true });
        }
      }
    }
  });

  test('moneda antes del signo con cualquier espaciado', () => {
    for (const cur of ['US$', 'USD', 'RD$', 'DOP', '$']) {
      for (const sp of spaces) {
        const input = `Gasté ${cur}${sp}-100 en taxi`;
        const result = parseNaturalInput(input, ctx);
        expect({ input, items: result.items.length, neg: result.warnings.some((w) => w.code === 'amount_negative') })
          .toEqual({ input, items: 0, neg: true });
      }
    }
  });

  test('los cuatro casos de la revisión', () => {
    for (const input of ['Gasté -US$  100 en taxi', 'Gasté -US$\t\t100 en taxi', 'Gasté -RD$  100 en taxi', 'Gasté −  US$100 en taxi']) {
      const result = parseNaturalInput(input, ctx);
      expect(result.items).toEqual([]);
      expect(result.warnings.map((w) => w.code)).toContain('amount_negative');
    }
  });

  test('varios montos: se rechaza solo el negativo con espacios y se conserva el otro con moneda y reembolso', () => {
    const result = parseNaturalInput('Gasté -US$  100 en taxi y me devolvieron 50 de comida', ctx);
    expect(result.warnings.map((w) => w.code)).toContain('amount_negative');
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ amountMinor: 5_000, isRefund: true });
  });

  test('un guion separador con espacios, fechas y teléfonos no se confunde con signo', () => {
    for (const input of ['Taxi - US$  100', 'Taxi -  USD100', 'Taxi \t- \t100', 'Taxi 2026-10-15 US$  100', 'Llamé al 809-555-1234 US$  100']) {
      const result = parseNaturalInput(input, ctx);
      expect({ input, neg: result.warnings.some((w) => w.code === 'amount_negative') }).toEqual({ input, neg: false });
      expect(result.items.some((i) => i.amountMinor === 10_000)).toBe(true);
    }
  });
});
