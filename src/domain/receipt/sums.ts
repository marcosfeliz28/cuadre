import type { ReceiptLine } from './types';

export interface Components {
  itemsMinor: number;
  discountMinor: number;
  taxMinor: number;
  tipMinor: number;
  /** Último subtotal impreso, si existe. */
  subtotalMinor: number | null;
  subtotalLineId?: string;
  /** Total declarado: el último "pagado"; si no hay, el último genérico. */
  totalMinor: number | null;
  totalLineId?: string;
}

function hasAmount(line: ReceiptLine): line is ReceiptLine & { amountMinor: number } {
  return typeof line.amountMinor === 'number';
}

export function sumRole(lines: ReadonlyArray<ReceiptLine>, role: ReceiptLine['role']): number {
  let sum = 0;
  for (const line of lines) {
    if (line.role === role && !line.included && hasAmount(line)) sum += line.amountMinor;
  }
  return sum;
}

export function computeComponents(lines: ReadonlyArray<ReceiptLine>): Components {
  const subtotals = lines.filter((l) => l.role === 'subtotal' && hasAmount(l));
  const totals = lines.filter((l) => l.role === 'total' && hasAmount(l));
  const paid = totals.filter((l) => l.totalKind === 'paid');
  const totalLine = (paid.length > 0 ? paid : totals).at(-1);
  const subtotalLine = subtotals.at(-1);
  const result: Components = {
    itemsMinor: sumRole(lines, 'item'),
    discountMinor: sumRole(lines, 'discount'),
    taxMinor: sumRole(lines, 'tax'),
    tipMinor: sumRole(lines, 'tip'),
    subtotalMinor: subtotalLine?.amountMinor ?? null,
    totalMinor: totalLine?.amountMinor ?? null,
  };
  if (subtotalLine) result.subtotalLineId = subtotalLine.id;
  if (totalLine) result.totalLineId = totalLine.id;
  return result;
}

/** Porcentaje entero con redondeo mitad hacia arriba. */
export function percentOf(baseMinor: number, percent: number): number {
  return Math.floor((baseMinor * percent + 50) / 100);
}
