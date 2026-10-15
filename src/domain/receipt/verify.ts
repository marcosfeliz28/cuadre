import { ratioBasisPoints } from '../money';
import { computeComponents, percentOf } from './sums';
import type { ReceiptInput, ReceiptLine, ReceiptRole } from './types';

export interface VerifyOptions {
  /** Tolerancia de redondeo en centavos (por defecto 2). */
  toleranceMinor?: number;
}

export type VerifyStatus = 'reconciled' | 'mismatch' | 'noTotal' | 'noBreakdown';

export interface Suspect {
  kind: 'missing' | 'extra';
  /** 'total' = ecuación principal; 'items' = suma de ítems vs subtotal impreso. */
  scope: 'total' | 'items';
  role?: ReceiptRole;
  lineIds?: string[];
  amountMinor: number;
  /** match = coincide con una línea o cifra concreta; possible = solo cuadra la diferencia. */
  confidence: 'match' | 'possible';
  message: string;
}

export interface ReceiptHint {
  code: 'itbis18' | 'tip10';
  message: string;
  expectedMinor: number;
  observedMinor: number;
}

export interface VerifyResult {
  status: VerifyStatus;
  /** true solo si hay total declarado y la ecuación cuadra dentro de la tolerancia. */
  reconciled: boolean;
  toleranceMinor: number;
  declaredTotalMinor: number | null;
  computedTotalMinor: number | null;
  /** declarado − calculado (positivo: el recibo cobra más de lo que suman las líneas). Null sin total. */
  differenceMinor: number | null;
  basis: 'subtotalLine' | 'itemsSum' | null;
  components: {
    itemsMinor: number;
    subtotalMinor: number | null;
    discountMinor: number;
    taxMinor: number;
    tipMinor: number;
  };
  /** Suma de ítems vs subtotal impreso; null si no hay subtotal. */
  itemsVsSubtotalDiffMinor: number | null;
  itemsConsistent: boolean | null;
  observedRatesBp: { tax: number | null; tip: number | null };
  suspects: Suspect[];
  hints: ReceiptHint[];
}

type Amounted = ReceiptLine & { amountMinor: number };

function amounted(lines: ReadonlyArray<ReceiptLine>, roles: ReceiptRole[]): Amounted[] {
  return lines.filter(
    (l): l is Amounted => roles.includes(l.role) && !l.included && typeof l.amountMinor === 'number',
  );
}

function rateBp(partMinor: number, baseMinor: number): number | null {
  if (baseMinor <= 0 || partMinor <= 0) return null;
  return ratioBasisPoints(partMinor, baseMinor);
}

function explainExcess(
  excess: number,
  candidates: Amounted[],
  tol: number,
  scope: 'total' | 'items',
): Suspect[] {
  const out: Suspect[] = [];
  for (const line of candidates) {
    if (Math.abs(line.amountMinor - excess) <= tol) {
      const twin = candidates.some((o) => o.id !== line.id && o.description === line.description && o.amountMinor === line.amountMinor);
      out.push({
        kind: 'extra',
        scope,
        role: line.role,
        lineIds: [line.id],
        amountMinor: line.amountMinor,
        confidence: 'match',
        message: twin
          ? 'Esta línea coincide con el exceso y hay otra idéntica; puede ser un duplicado o una compra repetida legítima.'
          : 'Esta línea coincide con el exceso; quizá sobra o está mal leída.',
      });
    }
  }
  if (out.length === 0 && candidates.length <= 60) {
    outer: for (let i = 0; i < candidates.length; i += 1) {
      for (let j = i + 1; j < candidates.length; j += 1) {
        const a = candidates[i];
        const b = candidates[j];
        if (!a || !b) continue;
        if (Math.abs(a.amountMinor + b.amountMinor - excess) <= tol) {
          out.push({
            kind: 'extra',
            scope,
            lineIds: [a.id, b.id],
            amountMinor: a.amountMinor + b.amountMinor,
            confidence: 'possible',
            message: 'Estas dos líneas juntas coinciden con el exceso.',
          });
          break outer;
        }
      }
    }
  }
  return out;
}

export function verifyReceipt(input: ReceiptInput, opts: VerifyOptions = {}): VerifyResult {
  const tol = opts.toleranceMinor ?? 2;
  if (!Number.isInteger(tol) || tol < 0) throw new Error('toleranceMinor debe ser un entero >= 0');
  const lines = input.lines;
  const c = computeComponents(lines);

  const hasItems = lines.some((l) => l.role === 'item' && (l.amountMinor ?? 0) > 0);
  const basis: VerifyResult['basis'] =
    c.subtotalMinor !== null ? 'subtotalLine' : hasItems ? 'itemsSum' : null;
  const baseMinor = c.subtotalMinor ?? (hasItems ? c.itemsMinor : null);

  const itemsVsSubtotalDiffMinor = c.subtotalMinor !== null ? c.subtotalMinor - c.itemsMinor : null;
  const itemsConsistent =
    itemsVsSubtotalDiffMinor === null || !hasItems ? null : Math.abs(itemsVsSubtotalDiffMinor) <= tol;

  const computedTotalMinor =
    baseMinor === null ? null : baseMinor - c.discountMinor + c.taxMinor + c.tipMinor;
  const differenceMinor =
    c.totalMinor !== null && computedTotalMinor !== null ? c.totalMinor - computedTotalMinor : null;

  let status: VerifyStatus;
  if (c.totalMinor === null) status = 'noTotal';
  else if (computedTotalMinor === null) status = 'noBreakdown';
  else status = Math.abs(c.totalMinor - computedTotalMinor) <= tol ? 'reconciled' : 'mismatch';

  const suspects: Suspect[] = [];
  const hints: ReceiptHint[] = [];

  if (baseMinor !== null && baseMinor > 0) {
    const afterDiscount = baseMinor - c.discountMinor;
    const near = (observed: number, pct: number): number | null => {
      for (const b of [baseMinor, afterDiscount]) {
        if (b > 0 && Math.abs(observed - percentOf(b, pct)) <= tol) return percentOf(b, pct);
      }
      return null;
    };
    if (c.taxMinor > 0) {
      const expected = near(c.taxMinor, 18);
      if (expected !== null) {
        hints.push({
          code: 'itbis18',
          expectedMinor: expected,
          observedMinor: c.taxMinor,
          message: 'El impuesto es ≈18% del subtotal. Es solo una pista: no implica que sea obligatorio ni universal.',
        });
      }
    }
    if (c.tipMinor > 0) {
      const expected = near(c.tipMinor, 10);
      if (expected !== null) {
        hints.push({
          code: 'tip10',
          expectedMinor: expected,
          observedMinor: c.tipMinor,
          message: 'La propina es ≈10% del subtotal. Es solo una pista: no implica que sea obligatoria ni universal.',
        });
      }
    }

    if (status === 'mismatch' && differenceMinor !== null) {
      if (differenceMinor > 0) {
        const taxAbsent = !lines.some((l) => l.role === 'tax' && !l.included);
        const tipAbsent = !lines.some((l) => l.role === 'tip' && !l.included);
        const p18 = percentOf(baseMinor, 18);
        const p10 = percentOf(baseMinor, 10);
        const p18d = percentOf(afterDiscount, 18);
        const p10d = percentOf(afterDiscount, 10);
        const tax18 = taxAbsent && (Math.abs(differenceMinor - p18) <= tol || Math.abs(differenceMinor - p18d) <= tol);
        const tip10 = tipAbsent && (Math.abs(differenceMinor - p10) <= tol || Math.abs(differenceMinor - p10d) <= tol);
        const both =
          taxAbsent &&
          tipAbsent &&
          (Math.abs(differenceMinor - (p18 + p10)) <= tol || Math.abs(differenceMinor - (p18d + p10d)) <= tol);
        if (both) {
          suspects.push(
            { kind: 'missing', scope: 'total', role: 'tax', amountMinor: p18, confidence: 'match', message: 'Falta quizá una línea de impuesto (≈18% del subtotal; pista, no regla).' },
            { kind: 'missing', scope: 'total', role: 'tip', amountMinor: p10, confidence: 'match', message: 'Falta quizá una línea de propina (≈10% del subtotal; pista, no regla).' },
          );
        } else if (tax18) {
          suspects.push({ kind: 'missing', scope: 'total', role: 'tax', amountMinor: differenceMinor, confidence: 'match', message: 'Falta quizá una línea de impuesto: la diferencia es ≈18% del subtotal (pista, no regla).' });
        } else if (tip10) {
          suspects.push({ kind: 'missing', scope: 'total', role: 'tip', amountMinor: differenceMinor, confidence: 'match', message: 'Falta quizá una línea de propina: la diferencia es ≈10% del subtotal (pista, no regla).' });
        } else {
          suspects.push({
            kind: 'missing',
            scope: 'total',
            role: taxAbsent && !tipAbsent ? 'tax' : tipAbsent && !taxAbsent ? 'tip' : 'unknown',
            amountMinor: differenceMinor,
            confidence: 'possible',
            message: 'El recibo cobra más de lo que suman las líneas: falta un cargo, un ítem o hay una cifra mal leída.',
          });
        }
      } else {
        const excess = -differenceMinor;
        const pool = amounted(lines, ['item', 'tax', 'tip']);
        suspects.push(...explainExcess(excess, pool, tol, 'total'));
        suspects.push({
          kind: 'missing',
          scope: 'total',
          role: 'discount',
          amountMinor: excess,
          confidence: 'possible',
          message: 'Las líneas suman más que el total: podría faltar un descuento por esta cantidad.',
        });
      }
    }
  }

  if (itemsVsSubtotalDiffMinor !== null && itemsConsistent === false) {
    if (itemsVsSubtotalDiffMinor > 0) {
      suspects.push({
        kind: 'missing',
        scope: 'items',
        role: 'item',
        amountMinor: itemsVsSubtotalDiffMinor,
        confidence: 'possible',
        message: 'Los ítems suman menos que el subtotal impreso: falta un ítem o hay un importe mal leído.',
      });
    } else {
      suspects.push(...explainExcess(-itemsVsSubtotalDiffMinor, amounted(lines, ['item']), tol, 'items'));
    }
  }

  return {
    status,
    reconciled: status === 'reconciled',
    toleranceMinor: tol,
    declaredTotalMinor: c.totalMinor,
    computedTotalMinor,
    differenceMinor,
    basis,
    components: {
      itemsMinor: c.itemsMinor,
      subtotalMinor: c.subtotalMinor,
      discountMinor: c.discountMinor,
      taxMinor: c.taxMinor,
      tipMinor: c.tipMinor,
    },
    itemsVsSubtotalDiffMinor,
    itemsConsistent,
    observedRatesBp: {
      tax: baseMinor === null ? null : rateBp(c.taxMinor, baseMinor),
      tip: baseMinor === null ? null : rateBp(c.tipMinor, baseMinor),
    },
    suspects,
    hints,
  };
}
