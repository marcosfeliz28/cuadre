import type { Currency } from '../types';
import { MAX_SAFE_MINOR, parseAmountToMinor } from '../money';
import { STOP_WORDS, type Token } from './normalize';
import { isNumberWord, parseNumberWords } from './numbers';

export const CURRENCY_WORDS: Readonly<Record<string, Currency>> = {
  peso: 'DOP', pesos: 'DOP', dop: 'DOP',
  dolar: 'USD', dolares: 'USD', dollar: 'USD', dollars: 'USD', dolars: 'USD', usd: 'USD',
};

const QUALIFIERS: ReadonlySet<string> = new Set([
  'dominicano', 'dominicanos', 'americano', 'americanos', 'estadounidense', 'estadounidenses',
]);

export interface AmountMatch {
  /** Offsets en el texto normalizado (incluyen símbolo/palabra de moneda adyacente). */
  start: number;
  end: number;
  /** null si el monto no se pudo interpretar (formato inválido o fuera de rango). */
  amountMinor: number | null;
  /** Moneda explícita adyacente; null si no hay. */
  currency: Currency | null;
  /** Solo "$" sin RD/US. */
  bareDollarSign: boolean;
  /** Ej. "1.200": podría ser 1,200 o 1.20. */
  separatorAmbiguous: boolean;
  /** Monto con forma sospechosa (p. ej. "1 200" dictado con espacio). */
  doubtful: boolean;
  /** Número chico seguido de un sustantivo ("3 pizzas"): probablemente cantidad, no precio. */
  isQuantity: boolean;
}

const AMOUNT_FORMAT = /^(?:\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)$/;

function isAdjacentBySpaces(text: string, a: Token, b: Token): boolean {
  return /^\s+$/.test(text.slice(a.end, b.start));
}

function symbolCurrency(sym: string): { currency: Currency | null; bare: boolean } {
  if (sym === 'rd$') return { currency: 'DOP', bare: false };
  if (sym === 'us$') return { currency: 'USD', bare: false };
  return { currency: null, bare: true };
}

/** Multiplicación entera exacta de centavos por un factor entero (mil, millón, ×100). */
function scaleMinor(minor: number, factor: number): number {
  const result = BigInt(minor) * BigInt(factor);
  if (result > BigInt(MAX_SAFE_MINOR)) throw new Error('Monto fuera de rango');
  return Number(result);
}

function safeMinor(fn: () => number): number | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

function parseAt(text: string, tokens: readonly Token[], i: number): { match: AmountMatch; nextIndex: number } | null {
  const first = tokens[i];
  if (!first) return null;
  let j = i;
  let currency: Currency | null = null;
  let bare = false;

  if (first.kind === 'sym') {
    const s = symbolCurrency(first.text);
    currency = s.currency;
    bare = s.bare;
    j += 1;
  } else if (first.kind === 'word' && (first.text === 'usd' || first.text === 'dop') && tokens[j + 1]?.kind === 'num') {
    currency = CURRENCY_WORDS[first.text] ?? null;
    j += 1;
  }

  const core = tokens[j];
  if (!core) return null;

  let amountMinor: number | null;
  let separatorAmbiguous = false;
  let doubtful = false;
  let hasMultiplier = false;
  let wholeSmall: number | null = null;
  let loneOne = false;
  let k: number;

  if (core.kind === 'num') {
    let numText = core.text;
    k = j + 1;
    const next = tokens[k];
    if (/^\d{1,3}$/.test(numText) && next && /^\d{3}$/.test(next.text) && text.slice(core.end, next.start) === ' ') {
      numText += next.text;
      k += 1;
      doubtful = true;
    }
    if (!AMOUNT_FORMAT.test(numText) && !(doubtful && /^\d+$/.test(numText))) {
      return {
        match: { start: tokens[i]?.start ?? core.start, end: tokens[k - 1]?.end ?? core.end, amountMinor: null, currency, bareDollarSign: bare, separatorAmbiguous: false, doubtful: false, isQuantity: false },
        nextIndex: k,
      };
    }
    if (/^0\d/.test(numText)) doubtful = true;
    separatorAmbiguous = /^\d{1,3}\.\d{3}$/.test(numText);
    const mult = tokens[k]?.kind === 'word' ? tokens[k]?.text : undefined;
    const mantissa = safeMinor(() => parseAmountToMinor(numText));
    if (mult === 'mil' || mult === 'millon' || mult === 'millones') {
      hasMultiplier = true;
      const factor = mult === 'mil' ? 1000 : 1_000_000;
      amountMinor = mantissa === null ? null : safeMinor(() => scaleMinor(mantissa, factor));
      k += 1;
      if (mult === 'mil' && amountMinor !== null) {
        // "2 mil 500" / "2 mil quinientos"
        const tail = tokens[k];
        if (tail && tail.kind === 'num' && /^\d{1,3}$/.test(tail.text) && isAdjacentBySpaces(text, tokens[k - 1] as Token, tail)) {
          const extra = Number(tail.text) * 100;
          amountMinor = safeMinor(() => (amountMinor as number) + extra);
          k += 1;
        } else if (tail && tail.kind === 'word' && isNumberWord(tail.text) && tail.text !== 'mil' && tail.text !== 'millon' && tail.text !== 'millones') {
          const words = collectWords(text, tokens, k);
          const r = parseNumberWords(words);
          if (r && r.value < 1000) {
            amountMinor = safeMinor(() => (amountMinor as number) + r.value * 100);
            k += r.count;
          }
        }
      }
    } else {
      amountMinor = mantissa;
      if (mantissa !== null && /^\d+$/.test(numText) && Number(numText) <= 20) wholeSmall = Number(numText);
    }
  } else if (core.kind === 'word' && isNumberWord(core.text)) {
    const words = collectWords(text, tokens, j);
    const r = parseNumberWords(words);
    if (!r) return null;
    k = j + r.count;
    amountMinor = safeMinor(() => scaleMinor(r.value, 100));
    loneOne = r.count === 1 && r.value === 1;
    if (r.value <= 20) wholeSmall = r.value;
  } else {
    return null;
  }

  // Moneda sufijo: "pesos", "dólares", "usd" (+ calificativo). "1.5 millones de pesos".
  let kk = k;
  if (tokens[kk]?.text === 'de' && hasMultiplierBefore(tokens, kk) && isCurrencyWord(tokens[kk + 1])) kk += 1;
  const cur = tokens[kk];
  let suffixCurrency: Currency | null = null;
  if (cur && isCurrencyWord(cur)) {
    suffixCurrency = CURRENCY_WORDS[cur.text] ?? null;
    kk += 1;
    const q = tokens[kk];
    if (q && q.kind === 'word' && QUALIFIERS.has(q.text)) kk += 1;
    k = kk;
  }
  if (currency === null && suffixCurrency !== null) {
    currency = suffixCurrency;
    bare = false;
  } else if (currency !== null && suffixCurrency !== null && currency !== suffixCurrency) {
    doubtful = true;
  }

  if (loneOne && currency === null && !hasMultiplier) return null;

  const hasMarker = currency !== null || bare || suffixCurrency !== null;
  const after = tokens[k];
  const isQuantity =
    !hasMarker && !hasMultiplier && !doubtful && wholeSmall !== null && wholeSmall <= 20 &&
    after !== undefined && after.kind === 'word' && !STOP_WORDS.has(after.text);

  return {
    match: {
      start: first.start,
      end: tokens[k - 1]?.end ?? core.end,
      amountMinor,
      currency,
      bareDollarSign: bare && suffixCurrency === null,
      separatorAmbiguous,
      doubtful,
      isQuantity,
    },
    nextIndex: k,
  };
}

function hasMultiplierBefore(tokens: readonly Token[], idx: number): boolean {
  const prev = tokens[idx - 1]?.text;
  return prev === 'millon' || prev === 'millones' || prev === 'mil';
}

function isCurrencyWord(t: Token | undefined): boolean {
  return t !== undefined && t.kind === 'word' && Object.prototype.hasOwnProperty.call(CURRENCY_WORDS, t.text);
}

/** Palabras consecutivas (separadas solo por espacios) desde el token `from`. */
function collectWords(text: string, tokens: readonly Token[], from: number): string[] {
  const out: string[] = [];
  for (let n = from; n < tokens.length; n++) {
    const t = tokens[n];
    if (!t || t.kind !== 'word') break;
    const prev = tokens[n - 1];
    if (n > from && prev && !isAdjacentBySpaces(text, prev, t)) break;
    out.push(t.text);
  }
  return out;
}

/**
 * Extrae los montos del texto normalizado (con las fechas ya enmascaradas).
 * Descarta cantidades ("3 pizzas") cuando existe otro monto más creíble.
 */
export function extractAmounts(text: string, tokens: readonly Token[]): AmountMatch[] {
  const found: AmountMatch[] = [];
  let i = 0;
  while (i < tokens.length) {
    const r = parseAt(text, tokens, i);
    if (r) {
      found.push(r.match);
      i = Math.max(r.nextIndex, i + 1);
    } else {
      i += 1;
    }
  }
  const nonQuantity = found.filter((m) => !m.isQuantity);
  return nonQuantity.length > 0 ? nonQuantity : found;
}

export function currencyOfToken(t: Token): { currency: Currency | null; bare: boolean } | null {
  if (t.kind === 'sym') return symbolCurrency(t.text);
  if (t.kind === 'word' && Object.prototype.hasOwnProperty.call(CURRENCY_WORDS, t.text)) {
    return { currency: CURRENCY_WORDS[t.text] ?? null, bare: false };
  }
  return null;
}
