import type { Flow } from '../types';
import { wordForms, type Token } from './normalize';

export type VerbKind = 'expense' | 'income' | 'tip' | 'refund_personal' | 'refund_generic';

export interface VerbHit {
  start: number;
  end: number;
  kind: VerbKind;
}

const PHRASES: ReadonlyArray<{ words: string[]; kind: VerbKind }> = [
  // Gasto
  ...['di', 'dimos', 'gaste', 'gastamos', 'pague', 'pagamos', 'compre', 'compramos'].map((w) => ({ words: [w], kind: 'expense' as const })),
  { words: ['me', 'cobraron'], kind: 'expense' },
  { words: ['me', 'cobro'], kind: 'expense' },
  { words: ['me', 'cargaron'], kind: 'expense' },
  // Propina: solo orienta a gasto si no hay otro verbo.
  { words: ['propina'], kind: 'tip' },
  // Ingreso
  ...['recibi', 'recibimos', 'cobre', 'cobramos', 'ingrese', 'ingresamos', 'vendi', 'vendimos', 'gane', 'ganamos', 'depositaron'].map((w) => ({ words: [w], kind: 'income' as const })),
  { words: ['me', 'pagaron'], kind: 'income' },
  { words: ['me', 'pago'], kind: 'income' },
  { words: ['me', 'depositaron'], kind: 'income' },
  { words: ['me', 'dieron'], kind: 'income' },
  { words: ['me', 'transfirieron'], kind: 'income' },
  // Reembolsos
  { words: ['me', 'devolvieron'], kind: 'refund_personal' },
  { words: ['me', 'devolvio'], kind: 'refund_personal' },
  { words: ['me', 'reembolsaron'], kind: 'refund_personal' },
  { words: ['devolvieron'], kind: 'refund_generic' },
  { words: ['reembolsaron'], kind: 'refund_generic' },
];

const SORTED = [...PHRASES].sort((a, b) => b.words.length - a.words.length);
const REFUND_NOUNS = new Set(['reembolso', 'devolucion']);

/** Detecta verbos de flujo y frases de reembolso sobre los tokens. Frases más largas ganan. */
export function detectVerbs(text: string, tokens: readonly Token[]): VerbHit[] {
  const hits: VerbHit[] = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (!t || t.kind !== 'word') { i += 1; continue; }
    let matched = false;
    for (const p of SORTED) {
      let ok = true;
      for (let n = 0; n < p.words.length; n++) {
        const tk = tokens[i + n];
        if (!tk || tk.text !== p.words[n]) { ok = false; break; }
        if (n > 0) {
          const prev = tokens[i + n - 1];
          if (!prev || !/^\s+$/.test(text.slice(prev.end, tk.start))) { ok = false; break; }
        }
      }
      if (ok) {
        const last = tokens[i + p.words.length - 1] as Token;
        hits.push({ start: t.start, end: last.end, kind: p.kind });
        i += p.words.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    if (wordForms(t.text).some((f) => REFUND_NOUNS.has(f))) {
      hits.push({ start: t.start, end: t.end, kind: 'refund_generic' });
    }
    i += 1;
  }
  return hits;
}

export interface SegmentRange { start: number; end: number }

const SEPARATOR = /(?:^|\s)(?:y|e|ademas|tambien|luego|despues)(?=\s)|[,;.]/g;

/**
 * Parte el texto en un segmento por monto. La frontera entre dos montos es el último
 * separador ("y", coma, "también"...) del hueco entre ellos; si no hay, el primer verbo
 * del hueco; si tampoco, el inicio del siguiente monto.
 */
export function splitSegments(
  text: string,
  amounts: ReadonlyArray<{ start: number; end: number }>,
  verbs: readonly VerbHit[],
): SegmentRange[] {
  const bounds: Array<{ endPrev: number; startNext: number }> = [];
  for (let i = 0; i + 1 < amounts.length; i++) {
    const a = amounts[i] as { start: number; end: number };
    const b = amounts[i + 1] as { start: number; end: number };
    const gap = text.slice(a.end, b.start);
    let sep: { s: number; e: number } | null = null;
    for (const m of gap.matchAll(SEPARATOR)) {
      const raw = m[0];
      const lead = raw.length - raw.trimStart().length;
      sep = { s: a.end + (m.index ?? 0) + lead, e: a.end + (m.index ?? 0) + raw.length };
    }
    if (sep) {
      bounds.push({ endPrev: sep.s, startNext: sep.e });
      continue;
    }
    const verb = verbs.find((v) => v.start >= a.end && v.start < b.start && v.kind !== 'tip');
    if (verb) {
      bounds.push({ endPrev: verb.start, startNext: verb.start });
      continue;
    }
    bounds.push({ endPrev: b.start, startNext: b.start });
  }
  const out: SegmentRange[] = [];
  let start = 0;
  for (let i = 0; i < amounts.length; i++) {
    const b = bounds[i];
    out.push({ start, end: b ? b.endPrev : text.length });
    if (b) start = b.startNext;
  }
  return out;
}

export interface FlowDecision {
  flow: Flow;
  reason: 'verbo' | 'pestaña activa';
  isRefund: boolean;
  /** Verbo o reembolso propio o heredado: lo puede heredar el segmento siguiente. */
  explicit: boolean;
}

/** Decide flujo y reembolso de un segmento. `prev` permite heredar ("gasté 500 en X y 200 en Y"). */
export function decideFlow(
  hits: readonly VerbHit[],
  amountStart: number,
  activeFlow: Flow,
  prev: FlowDecision | null,
): FlowDecision {
  const refunds = hits.filter((h) => h.kind === 'refund_personal' || h.kind === 'refund_generic');
  const flowHits = hits.filter((h) => h.kind === 'expense' || h.kind === 'income' || h.kind === 'tip');
  const strong = flowHits.filter((h) => h.kind !== 'tip');
  const pool = strong.length > 0 ? strong : flowHits;

  let chosen: VerbHit | undefined;
  for (const h of pool) {
    if (h.start < amountStart && (!chosen || h.start > chosen.start)) chosen = h;
  }
  if (!chosen) chosen = pool.find((h) => h.start >= amountStart);
  const chosenFlow: Flow | null = chosen ? (chosen.kind === 'income' ? 'income' : 'expense') : null;

  if (refunds.length > 0) {
    if (chosenFlow) return { flow: chosenFlow, reason: 'verbo', isRefund: true, explicit: true };
    if (refunds.some((h) => h.kind === 'refund_personal')) return { flow: 'expense', reason: 'verbo', isRefund: true, explicit: true };
    return { flow: activeFlow, reason: 'pestaña activa', isRefund: true, explicit: true };
  }
  if (chosenFlow) return { flow: chosenFlow, reason: 'verbo', isRefund: false, explicit: true };
  if (prev && prev.explicit) return { flow: prev.flow, reason: 'verbo', isRefund: prev.isRefund, explicit: true };
  return { flow: activeFlow, reason: 'pestaña activa', isRefund: false, explicit: false };
}
