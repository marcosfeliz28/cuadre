import { parseAmountToMinor } from '../money';

export interface ExtractedAmount {
  minor: number;
  negative: boolean;
  /** Sin separador decimal ni de miles (entero pelado). */
  bare: boolean;
  corrected: boolean;
  /** Tokens originales consumidos, unidos por espacio. */
  original: string;
  normalized: string;
}

export interface AmountExtraction {
  head: string;
  amount?: ExtractedAmount;
  junk: boolean;
  currencyMark: boolean;
}

const CUR_TAIL = /\s*(?:RD\s?\$|US\s?\$|USD|DOP|pesos?|d[oó]lares?)\s*$/i;
const CUR_PREFIX = /^(?:RD\$|US\$|USD|DOP|\$)/i;
const CUR_TOKEN = /^(?:RD\$|US\$|USD|DOP|\$)$/i;
const NUMERIC_CLASS = /^[\dOolIS][\dOolIS.,]*$/;
const US_GROUPED = /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/;
const EU_GROUPED = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/;
const PLAIN = /^\d+(?:[.,]\d{1,2})?$/;
const ALT_COMMA = /^\d{1,3}(?:,\d{3})+,\d{2}$/;
const ALT_DOT = /^\d{1,3}(?:\.\d{3})+\.\d{2}$/;
const DATE_DOTS = /^\d{1,2}\.\d{1,2}\.\d{2,4}$/;

function mapOcr(text: string): string {
  return text.replace(/[Oo]/g, '0').replace(/[lI]/g, '1').replace(/S/g, '5');
}

/** Valida un texto ya normalizado (solo dígitos y separadores). Devuelve centavos o null. */
export function parseStrictAmount(
  normalized: string,
): { minor: number; altFix: boolean; bare: boolean } | null {
  const altFix = ALT_COMMA.test(normalized) || ALT_DOT.test(normalized);
  const ok = altFix || US_GROUPED.test(normalized) || EU_GROUPED.test(normalized) || PLAIN.test(normalized);
  if (!ok) return null;
  try {
    // Corrección OCR de "1,200,50" / "1.200.50": el último separador es el decimal y debe ser el contrario.
    let text = normalized;
    if (ALT_COMMA.test(text)) text = `${text.slice(0, -3)}.${text.slice(-2)}`;
    else if (ALT_DOT.test(text)) text = `${text.slice(0, -3)},${text.slice(-2)}`;
    return { minor: parseAmountToMinor(text), altFix, bare: !/[.,]/.test(normalized) };
  } catch {
    return null;
  }
}

function stripHeadTail(tokens: string[]): string {
  const copy = [...tokens];
  while (copy.length > 0) {
    const last = copy[copy.length - 1] ?? '';
    if (CUR_TOKEN.test(last)) copy.pop();
    else break;
  }
  return copy
    .join(' ')
    .replace(/(?:\s*[.:=_-]+\s*)+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Extrae el importe del final de una línea. Solo corrige confusiones OCR dentro del token numérico final.
 * `canGroup` decide si se permite unir miles separados por espacio ("1 200.00"), según la etiqueta.
 */
export function extractTrailingAmount(
  text: string,
  canGroup: (headTokens: string[]) => boolean,
): AmountExtraction {
  let work = text.trim();
  let currencyMark = false;
  const tail = CUR_TAIL.exec(work);
  if (tail && tail.index > 0) {
    work = work.slice(0, tail.index).trimEnd();
    currencyMark = true;
  }
  const tokens = work.split(/\s+/).filter(Boolean);
  while (tokens.length > 0 && /^[|*_~\\/:;<>]+$/.test(tokens[tokens.length - 1] ?? '')) tokens.pop();
  if (tokens.length >= 2) {
    const last = tokens[tokens.length - 1] ?? '';
    const prev = tokens[tokens.length - 2] ?? '';
    if (/^[A-Za-z]$/.test(last) && /[.,]\d{2}$/.test(prev)) tokens.pop();
  }
  const noAmount = (junk: boolean): AmountExtraction => ({ head: text.trim(), junk, currencyMark });
  if (tokens.length === 0) return noAmount(false);

  const rawLast = tokens[tokens.length - 1] ?? '';
  let negative = false;
  let t = rawLast;
  if (/^\(.+\)$/.test(t)) {
    negative = true;
    t = t.slice(1, -1);
  }
  if (/^[-−–]./.test(t)) {
    negative = true;
    t = t.replace(/^[-−–]+/, '');
  }
  if (/.[-−–]$/.test(t)) {
    negative = true;
    t = t.replace(/[-−–]+$/, '');
  }
  if (CUR_PREFIX.test(t)) {
    t = t.replace(CUR_PREFIX, '');
    currencyMark = true;
  }
  if (!t) return noAmount(false);

  let consumed = 1;
  let spaceFixed = false;
  const idx = tokens.length - 1;
  const prevStripped = (k: number): string => (tokens[k] ?? '').replace(CUR_PREFIX, '');

  if (idx >= 1 && /^[.,][\dOolIS]{2}$/.test(t) && NUMERIC_CLASS.test(prevStripped(idx - 1))) {
    t = prevStripped(idx - 1) + t;
    consumed = 2;
    spaceFixed = true;
  } else if (
    idx >= 1 &&
    /^[\dOolIS]{2}$/.test(t) &&
    /[.,]$/.test(prevStripped(idx - 1)) &&
    NUMERIC_CLASS.test(prevStripped(idx - 1))
  ) {
    t = prevStripped(idx - 1) + t;
    consumed = 2;
    spaceFixed = true;
  }

  while (tokens.length - consumed - 1 >= 0) {
    const prevIdx = tokens.length - consumed - 1;
    const prevT = prevStripped(prevIdx);
    if (
      /^[\dOolIS]{1,3}$/.test(prevT) &&
      /^[\dOolIS]{3}(?:,[\dOolIS]{3})*(?:[.,][\dOolIS]{2})$/.test(t) &&
      canGroup(tokens.slice(0, prevIdx))
    ) {
      t = `${prevT},${t}`;
      consumed += 1;
      spaceFixed = true;
    } else break;
  }

  if (!NUMERIC_CLASS.test(t)) return noAmount(false);
  const hasLetters = /[OolIS]/.test(t);
  if (!/\d/.test(t)) return noAmount(false);
  if (hasLetters && !/[.,][\dOolIS]{2}$/.test(t)) return noAmount(false);

  const normalized = mapOcr(t);
  const strict = parseStrictAmount(normalized);
  if (!strict) {
    const isJunk = !hasLetters && normalized.length >= 3 && /[.,]/.test(normalized) && !DATE_DOTS.test(normalized);
    return noAmount(isJunk);
  }
  const startIdx = tokens.length - consumed;
  if (CUR_TOKEN.test(tokens[startIdx - 1] ?? '')) currencyMark = true;
  return {
    head: stripHeadTail(tokens.slice(0, startIdx)),
    junk: false,
    currencyMark,
    amount: {
      minor: strict.minor,
      negative,
      bare: strict.bare,
      corrected: hasLetters || spaceFixed || strict.altFix,
      original: tokens.slice(startIdx).join(' '),
      normalized,
    },
  };
}

/** Detecta tokens con símbolos de OCR dentro de una cifra con separador: "1#5.O", "4~5,0O". */
export function hasJunkNumber(text: string): boolean {
  const tokens = text.trim().split(/\s+/);
  const last = (tokens[tokens.length - 1] ?? '').replace(CUR_PREFIX, '');
  return /^[\dOolIS#?~|_^.,]+$/.test(last) && /\d/.test(last) && /[#?~|_^]/.test(last) && /[.,]/.test(last);
}
