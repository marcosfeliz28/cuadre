/**
 * Parser determinista de texto/voz en español dominicano (puro, sin RN/Expo).
 * Punto de entrada: parseNaturalInput. No crea categorías ni guarda nada.
 */
import type { Currency } from '../types';
import { assertMoneyMinor } from '../money';
import { currencyOfToken, extractAmounts, type AmountMatch } from './amounts';
import { isAmbiguous, matchCategories, suggestConcept } from './categories';
import { extractDates, parseIso, type DateMention } from './dates';
import { decideFlow, detectVerbs, splitSegments, type FlowDecision, type VerbHit } from './flow';
import { normalizeText, STOP_WORDS, tokenize, type NormalizedText, type Token } from './normalize';
import type { ParsedItem, ParseResult, ParserContext, ParseWarning, ParseWarningCode } from './types';

export type {
  CategoryCandidate, FlowReason, ParsedItem, ParseResult, ParserCategory, ParserContext,
  ParseWarning, ParseWarningCode,
} from './types';

const MESSAGES: Record<ParseWarningCode, string> = {
  amount_doubtful: 'Revisa el monto: el dictado puede haberlo cambiado.',
  amount_invalid: 'Un monto tiene un formato que no se pudo interpretar.',
  amount_negative: 'Un monto negativo no es válido. Usa un monto positivo; para un reembolso escribe la palabra (reembolso, devolución).',
  amount_zero: 'Se ignoró un monto en cero.',
  category_ambiguous: 'Hay varias categorías posibles; elige una.',
  currency_ambiguous: 'El símbolo $ se interpretó como pesos dominicanos; confirma la moneda.',
  date_invalid: 'La fecha dicha no existe; se usó hoy. Revísala.',
  empty_input: 'No hay texto para interpretar.',
  future_date: 'La fecha es futura; confirma que es correcta.',
  multiple_amounts: 'Se detectaron varios montos; revisa cada movimiento.',
  no_amount: 'No se encontró ningún monto.',
  separator_ambiguous: 'El monto usa un punto que puede ser de miles o de decimales; confirma el valor.',
};

const warn = (code: ParseWarningCode): ParseWarning => ({ code, message: MESSAGES[code] });

/** Montos que casi seguro son error de dictado: menos de RD$1 o más de RD$1,000,000 / US$100,000. */
const DOUBTFUL_MIN_MINOR = 100;
const DOUBTFUL_MAX_MINOR: Record<Currency, number> = { DOP: 100_000_000, USD: 10_000_000 };

interface Span { start: number; end: number }

function maskSpans(text: string, spans: readonly Span[]): string {
  const chars = text.split('');
  for (const s of spans) for (let i = s.start; i < s.end && i < chars.length; i++) chars[i] = ' ';
  return chars.join('');
}

const overlaps = (a: Span, b: Span): boolean => a.start < b.end && b.start < a.end;

const COMBINING = /[̀-ͯ]/;
const EDGE_PUNCT = /^[\s"'¿?¡!()[\]{}.,;:\-–—]+|[\s"'¿?¡!()[\]{}.,;:\-–—]+$/g;

function originalSlice(norm: NormalizedText, start: number, end: number): string {
  if (start >= end) return '';
  const from = norm.map[start] ?? 0;
  let to = (norm.map[end - 1] ?? from) + 1;
  while (to < norm.original.length && COMBINING.test(norm.original.charAt(to))) to += 1;
  return norm.original.slice(from, to);
}

function buildDescription(norm: NormalizedText, seg: Span, masks: readonly Span[]): string {
  const kept: Array<{ shown: string; bare: string }> = [];
  for (const m of norm.text.slice(seg.start, seg.end).matchAll(/\S+/g)) {
    const cs = seg.start + (m.index ?? 0);
    const ce = cs + m[0].length;
    let alnum = 0;
    let uncovered = 0;
    for (let p = cs; p < ce; p++) {
      if (/[a-z0-9]/.test(norm.text.charAt(p))) {
        alnum += 1;
        if (!masks.some((mk) => p >= mk.start && p < mk.end)) uncovered += 1;
      }
    }
    if (alnum === 0 || uncovered === 0) continue;
    const shown = originalSlice(norm, cs, ce).replace(EDGE_PUNCT, '');
    if (shown.length === 0) continue;
    kept.push({ shown, bare: normalizeText(shown).text.replace(/[^a-z0-9]/g, '') });
  }
  let lo = 0;
  let hi = kept.length;
  while (lo < hi && STOP_WORDS.has(kept[lo]?.bare ?? '')) lo += 1;
  while (hi > lo && STOP_WORDS.has(kept[hi - 1]?.bare ?? '')) hi -= 1;
  const text = kept.slice(lo, hi).map((k) => k.shown).join(' ');
  return text.length > 0 ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

const CURRENCY_TOKEN = '(?:rd\\$|us\\$|usd|dop|rd|\\$)';
// Signo menos adyacente al monto: "-100", "−100", "-$100", "-USD100", "-US$ 100", "$-100", "USD -100".
// El guion con espacios ("Taxi - 100") no es signo; el menos Unicode (−) sí admite un espacio.
const NEGATIVE_AMOUNT = new RegExp(
  `(?:(?<=^|[\\s(:;,])(?:${CURRENCY_TOKEN}\\s*)?|(?<=${CURRENCY_TOKEN}\\s*))(?:-|\\u2212\\s*)(?:${CURRENCY_TOKEN}\\s*)?\\d[\\d.,]*`,
  'giu',
);

/** Rangos [start,end) del texto ORIGINAL con un monto precedido por signo menos adyacente (- o −). */
function findNegativeAmountSpans(original: string): Array<{ start: number; end: number }> {
  const spans: Array<{ start: number; end: number }> = [];
  for (const m of original.matchAll(NEGATIVE_AMOUNT)) {
    const start = m.index ?? 0;
    spans.push({ start, end: start + m[0].length });
  }
  return spans;
}

export function parseNaturalInput(text: string, ctx: ParserContext): ParseResult {
  if (!parseIso(ctx.today)) throw new Error('ctx.today debe ser YYYY-MM-DD válido');

  const norm = normalizeText(text);
  if (norm.text.trim().length === 0) return { items: [], warnings: [warn('empty_input')] };

  // Un signo menos pegado a un monto cambia su significado financiero: no se borra en silencio.
  // Se rechaza ese monto con aviso (nunca se propone como gasto positivo). Un guion con espacios
  // ("Taxi - 100") es separador de texto, no signo; tampoco cuenta el guion dentro de fechas o teléfonos.
  const negatives = findNegativeAmountSpans(text);
  let negativeWarning = false;
  if (negatives.length > 0) {
    negativeWarning = true;
    const chars = norm.text.split('');
    for (let i = 0; i < norm.map.length; i++) {
      const o = norm.map[i] as number;
      if (negatives.some((n) => o >= n.start && o < n.end)) chars[i] = ' ';
    }
    norm.text = chars.join('');
  }

  const mentions: DateMention[] = extractDates(norm.text, ctx.today);
  const masked = maskSpans(norm.text, mentions);
  const tokens: Token[] = tokenize(masked);
  const allAmounts: AmountMatch[] = extractAmounts(masked, tokens);

  const globalWarnings: ParseWarning[] = negativeWarning ? [warn('amount_negative')] : [];
  const dropped: Span[] = [];
  const amounts: Array<AmountMatch & { amountMinor: number }> = [];
  for (const a of allAmounts) {
    if (a.amountMinor === null) {
      globalWarnings.push(warn('amount_invalid'));
      dropped.push(a);
    } else if (a.amountMinor === 0) {
      globalWarnings.push(warn('amount_zero'));
      dropped.push(a);
    } else {
      assertMoneyMinor(a.amountMinor);
      amounts.push({ ...a, amountMinor: a.amountMinor });
    }
  }
  if (amounts.length === 0) return { items: [], warnings: [...globalWarnings, warn('no_amount')] };

  const verbs: VerbHit[] = detectVerbs(masked, tokens);
  const segments = splitSegments(masked, amounts, verbs);
  const singleMention = mentions.length === 1 ? mentions[0] : undefined;

  const items: ParsedItem[] = [];
  let prev: FlowDecision | null = null;
  for (let i = 0; i < amounts.length; i++) {
    const amount = amounts[i] as AmountMatch & { amountMinor: number };
    const seg = segments[i] as Span;
    const inSeg = (s: Span): boolean => s.start >= seg.start && s.end <= seg.end;

    const segVerbs = verbs.filter(inSeg);
    const decision = decideFlow(segVerbs, amount.start, ctx.activeFlow, prev);
    prev = decision;

    const segTokens = tokens.filter(inSeg);
    const segMentions = mentions.filter(inSeg);
    const segDropped = dropped.filter(inSeg);
    const mention = singleMention ?? segMentions[0];

    // Moneda: la adyacente al monto; si no, la primera palabra/símbolo de moneda suelta del segmento.
    let currency: Currency | null = amount.currency;
    let bareDollar = amount.bareDollarSign;
    const strayCurrency = segTokens.filter((t) => !overlaps(t, amount) && currencyOfToken(t) !== null);
    if (currency === null) {
      for (const t of strayCurrency) {
        const c = currencyOfToken(t);
        if (c?.currency) { currency = c.currency; bareDollar = false; break; }
      }
    }
    const resolvedCurrency: Currency = currency ?? 'DOP';

    const masks: Span[] = [
      amount,
      ...segMentions,
      ...segDropped,
      ...segVerbs.filter((v) => v.kind !== 'tip'),
      ...strayCurrency,
    ];
    const description = buildDescription(norm, seg, masks);

    const contentWords = segTokens
      .filter((t) => t.kind === 'word' && !masks.some((m) => overlaps(t, m)))
      .map((t) => t.text);
    const candidates = matchCategories(contentWords, ctx.categories, decision.flow);

    const warnings: ParseWarning[] = [];
    if (amounts.length > 1) warnings.push(warn('multiple_amounts'));
    if (amount.separatorAmbiguous) warnings.push(warn('separator_ambiguous'));
    if (amount.doubtful || amount.amountMinor < DOUBTFUL_MIN_MINOR || amount.amountMinor >= DOUBTFUL_MAX_MINOR[resolvedCurrency]) {
      warnings.push(warn('amount_doubtful'));
    }
    if (bareDollar) warnings.push(warn('currency_ambiguous'));
    if (mention) for (const code of mention.warnings) warnings.push(warn(code));
    if (isAmbiguous(candidates)) warnings.push(warn('category_ambiguous'));

    items.push({
      flow: decision.flow,
      flowReason: decision.reason,
      amountMinor: amount.amountMinor,
      currency: resolvedCurrency,
      date: mention ? mention.date : ctx.today,
      isRefund: decision.isRefund,
      description,
      segment: originalSlice(norm, seg.start, seg.end).replace(EDGE_PUNCT, ''),
      categoryCandidates: candidates,
      unmatchedConcept: candidates.length === 0 ? suggestConcept(description) : null,
      warnings,
    });
  }
  return { items, warnings: globalWarnings };
}
