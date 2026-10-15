import { detectColumns } from './columns';
import { computeContentHash, computeRowHashes } from './hashes';
import { readCandidates } from './rows';
import { summarizeBatch } from './summary';
import { detectTotals } from './totals';
import type {
  BatchSummary, ColumnDetection, ColumnMapping, FileWarning, HashFn, HashedRow, ReadOptions,
  Sheet, SkippedRow, TotalSuggestion,
} from './types';

export interface AnalyzeOptions extends ReadOptions {
  hash: HashFn;
  /** Mapeo corregido por el usuario; si falta se usa la propuesta de detectColumns. */
  mapping?: ColumnMapping;
  /** Fila de encabezados corregida por el usuario; si falta se usa la detectada. */
  headerRowIndex?: number;
}

export interface ImportAnalysis {
  detection: ColumnDetection;
  mapping: ColumnMapping;
  headerRowIndex: number;
  rows: HashedRow[];
  skipped: SkippedRow[];
  warnings: FileWarning[];
  totals: TotalSuggestion[];
  contentHash: string;
  /** Resumen de TODAS las filas legibles (sin exclusiones). Recalcula con summarizeBatch al desmarcar. */
  summary: BatchSummary;
}

/** Atajo: detectar columnas -> leer -> totales -> huellas -> resumen. No decide nada por el usuario. */
export function analyzeImport(sheet: Sheet, options: AnalyzeOptions): ImportAnalysis {
  const detection = detectColumns(sheet);
  const mapping = options.mapping ?? detection.mapping;
  const headerRowIndex = options.headerRowIndex ?? detection.headerRowIndex;
  const read = readCandidates(sheet, mapping, headerRowIndex, options);
  const rows = computeRowHashes(read.candidates, options.hash);
  return {
    detection,
    mapping,
    headerRowIndex,
    rows,
    skipped: read.skipped,
    warnings: read.warnings,
    totals: detectTotals(read.candidates),
    contentHash: computeContentHash(read.candidates, options.hash),
    summary: summarizeBatch(read.candidates),
  };
}
