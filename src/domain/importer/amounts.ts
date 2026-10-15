import { MAX_SAFE_MINOR, parseAmountToMinor } from '../money';
import type { Cell } from './types';
import { isBlank } from './text';

export type AmountParse =
  | {
      ok: true;
      /** Entero >= 0 (centavos). */
      minor: number;
      /** Signo negativo en origen: "-500", "(500.00)", "500-". Se traduce a isRefund. */
      negative: boolean;
      /** Había más de 2 decimales reales y se redondeó mitad hacia arriba. */
      extraDecimals: boolean;
      /** Moneda deducida de un símbolo en el texto (RD$, US$, USD, DOP). */
      currencyHint?: 'DOP' | 'USD';
    }
  | { ok: false; blank: boolean };

const MAX_UNITS = MAX_SAFE_MINOR / 100;

/** Convierte parte entera + fracción (solo dígitos) a centavos, mitad hacia arriba, con BigInt. */
function digitsToMinor(intDigits: string, fracDigits: string): { minor: number; extra: boolean } | null {
  const frac = fracDigits.replace(/0+$/, '');
  const whole = BigInt(intDigits === '' ? '0' : intDigits);
  const cents = BigInt((frac + '00').slice(0, 2));
  let total = whole * 100n + cents;
  if (frac.length > 2 && frac.charCodeAt(2) - 48 >= 5) total += 1n;
  if (total > BigInt(MAX_SAFE_MINOR)) return null;
  return { minor: Number(total), extra: frac.length > 2 };
}

/**
 * ÚNICA conversión de celdas numéricas JS a centavos.
 *
 * Un float no puede representar 0.1+0.2, 1.005 ni 1200.4999999 de forma exacta. Aquí no se
 * multiplica por 100 (eso arrastra el error: 1.005*100 = 100.49999999999999). En su lugar:
 *  1. Se toma la representación decimal con 15 cifras significativas (`toPrecision(15)`),
 *     que absorbe el ruido binario: 0.1+0.2 -> "0.300000000000000".
 *  2. Se quitan ceros finales y el resto se trata como texto decimal exacto.
 *  3. Si quedan más de 2 decimales reales (1.005, 1200.4999999) se redondea mitad hacia
 *     arriba con enteros BigInt y se marca `extraDecimals`.
 * El signo negativo se devuelve aparte (`negative`); el monto nunca es negativo.
 */
export function numberToMinor(
  value: number,
): { ok: true; minor: number; negative: boolean; extraDecimals: boolean } | { ok: false } {
  if (!Number.isFinite(value)) return { ok: false };
  const negative = value < 0;
  const abs = Math.abs(value);
  if (abs > MAX_UNITS) return { ok: false };
  if (abs < 1e-6) {
    return { ok: true, minor: 0, negative: false, extraDecimals: abs !== 0 };
  }
  const text = abs.toPrecision(15);
  const [intPart = '0', fracPart = ''] = text.split('.');
  const result = digitsToMinor(intPart, fracPart);
  if (!result) return { ok: false };
  return { ok: true, minor: result.minor, negative, extraDecimals: result.extra };
}

const GROUPED = /^\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?$/;
const PLAIN = /^\d+(?:[.,]\d{1,2})?$/;
const LONG_DECIMALS = /^(\d+)[.,](\d{3,})$/;

/**
 * Convierte una celda (texto o número) a centavos.
 * Texto: "RD$ 1,200.50", "1.200,50", "(500.00)", "-500", "500-", "US$ 50".
 * Ambigüedad conocida: "12.345" se lee como 12 345 (miles), igual que money.ts.
 */
export function parseAmountCell(cell: Cell): AmountParse {
  if (isBlank(cell)) return { ok: false, blank: true };
  if (typeof cell === 'number') {
    const r = numberToMinor(cell);
    return r.ok
      ? { ok: true, minor: r.minor, negative: r.negative, extraDecimals: r.extraDecimals }
      : { ok: false, blank: false };
  }
  let s = String(cell).trim();
  let currencyHint: 'DOP' | 'USD' | undefined;
  let negative = false;
  let signed = false;
  const paren = /^\((.*)\)$/.exec(s);
  if (paren) {
    negative = true;
    s = (paren[1] as string).trim();
  }
  // La moneda y el signo solo se consumen en los extremos (prefijo o sufijo), nunca dentro de las cifras:
  // "1USD200" o "1 2" son entradas inválidas, no 1200 ni 12.
  const CURRENCY_PREFIX = /^(RD\$|US\$|USD|DOP|RD|\$)\s*/i;
  const CURRENCY_SUFFIX = /\s*(RD\$|US\$|USD|DOP|RD|\$)$/i;
  const note = (token: string): void => {
    if (/^(US\$|USD)$/i.test(token)) currencyHint = 'USD';
    else if (/^(RD\$|DOP|RD)$/i.test(token) && currencyHint === undefined) currencyHint = 'DOP';
  };
  for (let pass = 0; pass < 3; pass++) {
    const lead = CURRENCY_PREFIX.exec(s);
    if (lead) { note(lead[1] as string); s = s.slice(lead[0].length); continue; }
    if (/^[-−–]/.test(s)) { if (signed) return { ok: false, blank: false }; signed = true; negative = true; s = s.slice(1).trimStart(); continue; }
    if (s.startsWith('+')) { if (signed) return { ok: false, blank: false }; signed = true; s = s.slice(1).trimStart(); continue; }
    break;
  }
  for (let pass = 0; pass < 3; pass++) {
    const tail = CURRENCY_SUFFIX.exec(s);
    if (tail) { note(tail[1] as string); s = s.slice(0, s.length - tail[0].length); continue; }
    if (s.endsWith('-')) { if (signed) return { ok: false, blank: false }; signed = true; negative = true; s = s.slice(0, -1).trimEnd(); continue; }
    break;
  }
  // Los espacios solo valen como separador de miles en grupos exactos de tres cifras.
  if (/\s/.test(s)) {
    if (!/^\d{1,3}(?: \d{3})+(?:[.,]\d{1,2})?$/.test(s)) return { ok: false, blank: false };
    s = s.replace(/ /g, '');
  }
  if (GROUPED.test(s) || PLAIN.test(s)) {
    try {
      return { ok: true, minor: parseAmountToMinor(s), negative, extraDecimals: false, currencyHint };
    } catch {
      return { ok: false, blank: false };
    }
  }
  const long = LONG_DECIMALS.exec(s);
  if (long) {
    const r = digitsToMinor(long[1] as string, long[2] as string);
    if (r) return { ok: true, minor: r.minor, negative, extraDecimals: r.extra, currencyHint };
  }
  return { ok: false, blank: false };
}

/** Moneda de una celda de moneda: 'DOP', 'RD$', 'pesos', 'USD', 'US$', 'dólares'... null si no se reconoce. */
export function parseCurrencyCell(cell: Cell): 'DOP' | 'USD' | null {
  const s = String(cell ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z$]/g, '');
  if (['dop', 'rd$', 'rd', 'peso', 'pesos', 'pesodominicano', 'pesosdominicanos'].includes(s)) return 'DOP';
  if (['usd', 'us$', 'us', 'dolar', 'dolares', 'dolaramericano', 'dolaresamericanos', '$us'].includes(s)) return 'USD';
  return null;
}
