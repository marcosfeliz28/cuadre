import type { Cell, DateOrder } from './types';
import { isBlank } from './text';

export type DateParse =
  | { ok: true; iso: string; numericPair?: [number, number] }
  | { ok: false; numericPair?: [number, number] };

const MONTHS: Record<string, number> = {};
[
  ['enero', 'ene', 'january', 'jan'],
  ['febrero', 'feb', 'february'],
  ['marzo', 'mar', 'march'],
  ['abril', 'abr', 'april', 'apr'],
  ['mayo', 'may'],
  ['junio', 'jun', 'june'],
  ['julio', 'jul', 'july'],
  ['agosto', 'ago', 'august', 'aug'],
  ['septiembre', 'sep', 'sept', 'set', 'september', 'setiembre'],
  ['octubre', 'oct', 'october'],
  ['noviembre', 'nov', 'november'],
  ['diciembre', 'dic', 'december', 'dec'],
].forEach((names, i) => names.forEach((n) => { MONTHS[n] = i + 1; }));

/** Serie de Excel (base 1899-12-30). Se aceptan 20000..73415 (1954..2100); fuera de eso no es fecha. */
export const EXCEL_SERIAL_MIN = 20_000;
export const EXCEL_SERIAL_MAX = 73_415;
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30);

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  if (m === 2) return isLeap(y) ? 29 : 28;
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

function pad(n: number, w = 2): string {
  return String(n).padStart(w, '0');
}

function build(y: number, m: number, d: number): string | null {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

export function excelSerialToIso(serial: number): string | null {
  if (!Number.isFinite(serial)) return null;
  const days = Math.floor(serial);
  if (days < EXCEL_SERIAL_MIN || days > EXCEL_SERIAL_MAX) return null;
  return new Date(EXCEL_EPOCH_UTC + days * 86_400_000).toISOString().slice(0, 10);
}

function fullYear(text: string): number {
  const n = Number(text);
  return text.length === 2 ? 2000 + n : n;
}

function fromCompact(s: string): DateParse {
  const iso = build(Number(s.slice(0, 4)), Number(s.slice(4, 6)), Number(s.slice(6, 8)));
  return iso ? { ok: true, iso } : { ok: false };
}

/**
 * Normaliza una celda de fecha a 'YYYY-MM-DD'.
 * Soporta: número de serie de Excel, YYYY-MM-DD, DD/MM/YYYY (o MM/DD según `order`),
 * YYYYMMDD, "5 oct 2026", "5 de octubre de 2026", "Oct 5, 2026"; ignora una hora al final.
 * Devuelve null si la celda está en blanco.
 */
export function parseDateCell(cell: Cell, order: DateOrder = 'dmy'): DateParse | null {
  if (isBlank(cell)) return null;
  if (typeof cell === 'number') {
    if (Number.isInteger(cell) && cell >= 19_000_101 && cell <= 21_001_231) {
      return fromCompact(String(cell));
    }
    const iso = excelSerialToIso(cell);
    return iso ? { ok: true, iso } : { ok: false };
  }
  let s = String(cell).trim().toLowerCase();
  s = s.replace(/[ t]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:z|am|pm|a\. ?m\.|p\. ?m\.)?$/i, '').trim();

  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) {
    const iso = build(Number(m[1]), Number(m[2]), Number(m[3]));
    return iso ? { ok: true, iso } : { ok: false };
  }
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(s);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = fullYear(m[3] as string);
    const iso = order === 'dmy' ? build(y, b, a) : build(y, a, b);
    const numericPair: [number, number] = [a, b];
    return iso ? { ok: true, iso, numericPair } : { ok: false, numericPair };
  }
  if (/^\d{8}$/.test(s)) return fromCompact(s);

  const tokens = s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[,.\-/]/g, ' ')
    .split(/\s+/)
    .filter((t) => t && t !== 'de' && t !== 'del');
  if (tokens.length === 3) {
    const [t0, t1, t2] = tokens as [string, string, string];
    if (/^\d{1,2}$/.test(t0) && MONTHS[t1] && /^(\d{4}|\d{2})$/.test(t2)) {
      const iso = build(fullYear(t2), MONTHS[t1] as number, Number(t0));
      return iso ? { ok: true, iso } : { ok: false };
    }
    if (MONTHS[t0] && /^\d{1,2}$/.test(t1) && /^(\d{4}|\d{2})$/.test(t2)) {
      const iso = build(fullYear(t2), MONTHS[t0] as number, Number(t1));
      return iso ? { ok: true, iso } : { ok: false };
    }
  }
  return { ok: false };
}
