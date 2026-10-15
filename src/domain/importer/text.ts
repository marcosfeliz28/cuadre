import type { Cell } from './types';

export function isBlank(cell: Cell): boolean {
  return cell === null || cell === undefined || (typeof cell === 'string' && cell.trim() === '');
}

export function cellToText(cell: Cell): string {
  if (cell === null || cell === undefined) return '';
  return String(cell).replace(/\s+/g, ' ').trim();
}

/** Concepto normalizado para huellas: minúsculas, sin tildes, espacios colapsados. */
export function normalizeConcept(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Para comparar encabezados: además quita puntuación. */
export function normalizeHeader(value: string): string {
  return normalizeConcept(value).replace(/[^a-z0-9]+/g, ' ').trim();
}
