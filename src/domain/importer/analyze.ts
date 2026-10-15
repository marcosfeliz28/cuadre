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
  /**
   * SHA-256 (hex minúsculas, 64 caracteres) de los BYTES del archivo original, calculado por la app antes
   * de interpretarlo (GUIA: "SHA-256 del contenido del archivo, no del nombre"). Es la identidad del archivo:
   * no cambia con el mapeo, el orden de fecha ni la selección de filas.
   */
  fileContentHash: string;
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
  /** Identidad del archivo: el `fileContentHash` recibido (bytes originales). Úsalo para detectar lotes ya importados. */
  contentHash: string;
  /**
   * Huella SEMÁNTICA adicional de las filas normalizadas (depende del mapeo y de dateOrder). No identifica
   * el archivo; sirve solo para avisar de que dos archivos distintos traen los mismos datos.
   */
  normalizedHash: string;
  /** Resumen de TODAS las filas legibles (sin exclusiones). Recalcula con summarizeBatch al desmarcar. */
  summary: BatchSummary;
}

/** Atajo: detectar columnas -> leer -> totales -> huellas -> resumen. No decide nada por el usuario. */
export function analyzeImport(sheet: Sheet, options: AnalyzeOptions): ImportAnalysis {
  if (!/^[0-9a-f]{64}$/.test(options.fileContentHash)) {
    throw new Error('fileContentHash debe ser un SHA-256 hexadecimal en minúsculas (64 caracteres) de los bytes del archivo.');
  }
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
    contentHash: options.fileContentHash,
    normalizedHash: computeContentHash(read.candidates, options.hash),
    summary: summarizeBatch(read.candidates),
  };
}
