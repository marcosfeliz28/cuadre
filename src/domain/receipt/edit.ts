import { assertMoneyMinor, parseAmountToMinor } from '../money';
import type { ReceiptLine, ReceiptRole } from './types';

// Funciones puras de edición: devuelven un arreglo nuevo y no mutan el original.

function mapLine(
  lines: ReadonlyArray<ReceiptLine>,
  id: string,
  change: (line: ReceiptLine) => ReceiptLine,
): ReceiptLine[] {
  if (!lines.some((l) => l.id === id)) throw new Error('Línea no encontrada');
  return lines.map((l) => (l.id === id ? change(l) : l));
}

export function editLineAmount(lines: ReadonlyArray<ReceiptLine>, id: string, amountMinor: number): ReceiptLine[] {
  assertMoneyMinor(amountMinor);
  return mapLine(lines, id, (l) => {
    const next: ReceiptLine = { ...l, amountMinor };
    if (l.role === 'unreadable') next.role = 'unknown';
    return next;
  });
}

export function editLineAmountText(lines: ReadonlyArray<ReceiptLine>, id: string, text: string): ReceiptLine[] {
  return editLineAmount(lines, id, parseAmountToMinor(text));
}

export function editLineDescription(lines: ReadonlyArray<ReceiptLine>, id: string, description: string): ReceiptLine[] {
  return mapLine(lines, id, (l) => ({ ...l, description }));
}

export function setLineRole(
  lines: ReadonlyArray<ReceiptLine>,
  id: string,
  role: ReceiptRole,
  totalKind?: 'paid' | 'generic',
): ReceiptLine[] {
  return mapLine(lines, id, (l) => {
    const next: ReceiptLine = { ...l, role };
    delete next.totalKind;
    if (role === 'total') next.totalKind = totalKind ?? 'paid';
    return next;
  });
}

export function removeLine(lines: ReadonlyArray<ReceiptLine>, id: string): ReceiptLine[] {
  if (!lines.some((l) => l.id === id)) throw new Error('Línea no encontrada');
  return lines.filter((l) => l.id !== id);
}

export function addLine(
  lines: ReadonlyArray<ReceiptLine>,
  line: { role: ReceiptRole; description: string; amountMinor: number },
): ReceiptLine[] {
  assertMoneyMinor(line.amountMinor);
  let n = 1;
  while (lines.some((l) => l.id === `m${n}`)) n += 1;
  const created: ReceiptLine = {
    id: `m${n}`,
    role: line.role,
    raw: '',
    description: line.description,
    amountMinor: line.amountMinor,
  };
  if (line.role === 'total') created.totalKind = 'paid';
  return [...lines, created];
}

/** Alterna un id en la selección (devuelve un arreglo nuevo). */
export function toggleSelected(selected: ReadonlyArray<string>, id: string): string[] {
  return selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
}
