import { parseAmountCell } from './amounts';
import { parseDateCell } from './dates';
import { cellToText, isBlank, normalizeHeader } from './text';
import type { Cell, ColumnCandidate, ColumnDetection, ColumnMapping, ColumnRole, Sheet } from './types';

const ROLES: ColumnRole[] = ['debit', 'credit', 'currency', 'date', 'description', 'amount'];

/** [frase normalizada, peso]. Coincidencia exacta = peso; contenida como palabras = peso * 0.7. */
const SYNONYMS: Record<ColumnRole, Array<[string, number]>> = {
  date: [
    ['fecha', 1], ['date', 1], ['fecha de transaccion', 1], ['fecha transaccion', 1],
    ['fecha valor', 1], ['fecha de posteo', 1], ['fecha posteo', 1], ['fecha operacion', 1],
    ['posted date', 1], ['transaction date', 1], ['dia', 0.5],
  ],
  description: [
    ['concepto', 1], ['descripcion', 1], ['comercio', 1], ['detalle', 1], ['merchant', 1],
    ['description', 1], ['establecimiento', 1], ['beneficiario', 0.9], ['narrativa', 0.9],
    ['referencia', 0.6], ['details', 0.9], ['payee', 0.9],
  ],
  amount: [
    ['monto', 1], ['importe', 1], ['amount', 1], ['valor', 0.9], ['total', 0.7],
    ['monto total', 1], ['importe total', 1], ['cantidad', 0.5],
  ],
  debit: [
    ['debito', 1], ['debitos', 1], ['debit', 1], ['debits', 1], ['cargo', 0.9], ['cargos', 0.9],
    ['retiro', 0.9], ['retiros', 0.9], ['egreso', 0.8], ['withdrawal', 0.9],
  ],
  credit: [
    ['credito', 1], ['creditos', 1], ['credit', 1], ['credits', 1], ['abono', 0.9], ['abonos', 0.9],
    ['deposito', 0.9], ['depositos', 0.9], ['deposit', 0.9],
  ],
  currency: [['moneda', 1], ['currency', 1], ['divisa', 1], ['cur', 0.6]],
};

/** Puntaje 0..1 de un encabezado para cada rol (solo los > 0). */
export function headerRoleScores(header: string): Partial<Record<ColumnRole, number>> {
  const h = normalizeHeader(header);
  const out: Partial<Record<ColumnRole, number>> = {};
  if (!h) return out;
  for (const role of ROLES) {
    let best = 0;
    for (const [phrase, weight] of SYNONYMS[role]) {
      if (h === phrase) best = Math.max(best, weight);
      else if (` ${h} `.includes(` ${phrase} `)) best = Math.max(best, weight * 0.7);
    }
    if (best > 0) out[role] = Math.round(best * 100) / 100;
  }
  return out;
}

interface Triple { col: number; role: ColumnRole; score: number }

function assign(triples: Triple[], taken: Set<number>, assigned: Set<ColumnRole>): Triple[] {
  const sorted = [...triples].sort(
    (a, b) => b.score - a.score || ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.col - b.col,
  );
  const picked: Triple[] = [];
  for (const t of sorted) {
    if (taken.has(t.col) || assigned.has(t.role)) continue;
    taken.add(t.col);
    assigned.add(t.role);
    picked.push(t);
  }
  return picked;
}

function rowTriples(row: ReadonlyArray<Cell>): Triple[] {
  const triples: Triple[] = [];
  row.forEach((cell, col) => {
    if (typeof cell !== 'string') return;
    const scores = headerRoleScores(cell);
    for (const role of ROLES) {
      const score = scores[role];
      if (score) triples.push({ col, role, score });
    }
  });
  return triples;
}

const HEADER_SCAN_ROWS = 50;
const SAMPLE_ROWS = 200;

interface ColumnStats { nonBlank: number; dates: number; amounts: number; text: number; textLength: number }

function columnStats(rows: Sheet, start: number, col: number): ColumnStats {
  const stats: ColumnStats = { nonBlank: 0, dates: 0, amounts: 0, text: 0, textLength: 0 };
  const end = Math.min(rows.length, start + SAMPLE_ROWS);
  for (let r = start; r < end; r += 1) {
    const cell = rows[r]?.[col];
    if (isBlank(cell)) continue;
    stats.nonBlank += 1;
    // Los números se tratan como montos; una columna de series de Excel exige encabezado de fecha.
    const date = typeof cell === 'string' ? parseDateCell(cell) : null;
    if (date && date.ok) stats.dates += 1;
    else if (parseAmountCell(cell).ok) stats.amounts += 1;
    else {
      stats.text += 1;
      stats.textLength += cellToText(cell).length;
    }
  }
  return stats;
}

/**
 * Encuentra la fila de encabezados (aunque haya títulos arriba) y propone un mapeo de columnas
 * con confianza por rol y alternativas. Acepta encabezados en español e inglés.
 * Es solo una propuesta: la interfaz debe dejar corregirla.
 */
export function detectColumns(rows: Sheet): ColumnDetection {
  let bestRow = -1;
  let bestScore = 0;
  const scanEnd = Math.min(rows.length, HEADER_SCAN_ROWS);
  for (let r = 0; r < scanEnd; r += 1) {
    const picked = assign(rowTriples(rows[r] ?? []), new Set(), new Set());
    if (picked.length < 2) continue;
    const score = picked.reduce((sum, t) => sum + t.score, 0);
    if (score > bestScore) {
      bestScore = score;
      bestRow = r;
    }
  }

  const headerRow = bestRow >= 0 ? rows[bestRow] ?? [] : [];
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const headers = Array.from({ length: width }, (_, i) => cellToText(headerRow[i]));
  const dataStart = bestRow + 1;

  const triples = bestRow >= 0 ? rowTriples(headerRow) : [];
  const taken = new Set<number>();
  const assigned = new Set<ColumnRole>();
  const picked = assign(triples, taken, assigned);

  const mapping: ColumnMapping = {};
  const confidence: Partial<Record<ColumnRole, number>> = {};
  const inferred: ColumnRole[] = [];
  for (const t of picked) {
    mapping[t.role] = t.col;
    confidence[t.role] = t.score;
  }

  const stats = Array.from({ length: width }, (_, c) => columnStats(rows, dataStart, c));
  const ratio = (c: number, key: 'dates' | 'amounts' | 'text'): number => {
    const s = stats[c];
    return s && s.nonBlank > 0 ? s[key] / s.nonBlank : 0;
  };
  const infer = (role: ColumnRole, key: 'dates' | 'amounts' | 'text', minRatio: number, conf: number): void => {
    if (assigned.has(role)) return;
    let best = -1;
    let bestValue = 0;
    for (let c = 0; c < width; c += 1) {
      if (taken.has(c)) continue;
      const s = stats[c];
      if (!s || s.nonBlank < 1) continue;
      const value = ratio(c, key) * (key === 'text' ? Math.min(1, s.textLength / s.nonBlank / 6) : 1);
      if (ratio(c, key) >= minRatio && value > bestValue) {
        best = c;
        bestValue = value;
      }
    }
    if (best >= 0) {
      mapping[role] = best;
      confidence[role] = conf;
      taken.add(best);
      assigned.add(role);
      inferred.push(role);
    }
  };
  infer('date', 'dates', 0.7, 0.5);
  if (!assigned.has('debit') && !assigned.has('credit')) infer('amount', 'amounts', 0.7, 0.5);
  infer('description', 'text', 0.6, 0.4);

  const alternatives: Partial<Record<ColumnRole, ColumnCandidate[]>> = {};
  for (const role of ROLES) {
    const list = new Map<number, number>();
    for (const t of triples) if (t.role === role) list.set(t.col, Math.max(list.get(t.col) ?? 0, t.score));
    for (let c = 0; c < width; c += 1) {
      const key = role === 'date' ? 'dates' : role === 'description' ? 'text' : role === 'currency' ? null : 'amounts';
      if (!key || list.has(c)) continue;
      if (ratio(c, key) >= 0.7) list.set(c, 0.3);
    }
    const options = [...list.entries()]
      .filter(([c]) => c !== mapping[role])
      .map(([index, conf]) => ({ index, header: headers[index] ?? '', confidence: conf }))
      .sort((a, b) => b.confidence - a.confidence || a.index - b.index);
    if (options.length > 0) alternatives[role] = options;
  }

  const missing: ColumnRole[] = [];
  if (mapping.date === undefined) missing.push('date');
  if (mapping.description === undefined) missing.push('description');
  if (mapping.amount === undefined && mapping.debit === undefined && mapping.credit === undefined) {
    missing.push('amount');
  }
  const core = [confidence.date, confidence.description, confidence.amount ?? Math.max(confidence.debit ?? 0, confidence.credit ?? 0)];
  const overallConfidence = Math.round((core.reduce<number>((s, v) => s + (v ?? 0), 0) / 3) * 100) / 100;

  return { headerRowIndex: bestRow, headers, mapping, confidence, overallConfidence, alternatives, inferred, missing };
}
