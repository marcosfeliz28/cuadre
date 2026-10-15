import type { Currency } from '../types';

/** Celda ya leída por la app (SheetJS, CSV, etc.). El módulo nunca toca archivos. */
export type Cell = string | number | null | undefined;
/** Matriz de filas tal como sale del lector; el índice de fila es 0-based. */
export type Sheet = ReadonlyArray<ReadonlyArray<Cell>>;
/** SHA-256 (hex) inyectado por la app. El módulo no importa ninguna librería de hash. */
export type HashFn = (input: string) => string;

export type ColumnRole = 'date' | 'description' | 'amount' | 'debit' | 'credit' | 'currency';

export interface ColumnMapping {
  date?: number;
  description?: number;
  amount?: number;
  debit?: number;
  credit?: number;
  currency?: number;
}

export interface ColumnCandidate {
  index: number;
  header: string;
  confidence: number;
}

export interface ColumnDetection {
  /** Índice de la fila de encabezados, o -1 si no se encontró ninguna. */
  headerRowIndex: number;
  headers: string[];
  mapping: ColumnMapping;
  /** Confianza 0..1 por rol asignado. */
  confidence: Partial<Record<ColumnRole, number>>;
  overallConfidence: number;
  /** Otras columnas posibles por rol, para los desplegables de la interfaz. */
  alternatives: Partial<Record<ColumnRole, ColumnCandidate[]>>;
  /** Roles asignados por el contenido de las celdas y no por el encabezado. */
  inferred: ColumnRole[];
  /** Roles imprescindibles que no se pudieron asignar. */
  missing: ColumnRole[];
}

export type DateOrder = 'dmy' | 'mdy';

export type RowWarningCode = 'EXTRA_DECIMALS' | 'NO_DATE' | 'NO_DESCRIPTION';

/** Forma compatible con ImportRow sin id / batchId / ledgerId / status. */
export interface CandidateRow {
  /** Índice 0-based de la fila en la matriz original. */
  rowIndex: number;
  date?: string;
  description: string;
  currency: Currency;
  /** Entero >= 0. Los negativos / devoluciones se expresan con isRefund. */
  amountMinor: number;
  isRefund: boolean;
  warnings: RowWarningCode[];
}

export type SkipReason =
  | 'EMPTY_ROW'
  | 'HEADER_ROW'
  | 'ABOVE_HEADER'
  | 'NO_AMOUNT'
  | 'INVALID_AMOUNT'
  | 'ZERO_AMOUNT'
  | 'INVALID_DATE'
  | 'INVALID_CURRENCY'
  | 'DEBIT_AND_CREDIT';

/** Fila no convertida en candidato. Nunca incluye montos ni descripciones. */
export interface SkippedRow {
  rowIndex: number;
  reason: SkipReason;
}

export type FileWarningCode =
  | 'DATE_AMBIGUOUS'
  | 'DATE_MDY_SUSPECTED'
  | 'EXTRA_DECIMALS'
  | 'NO_DATE_ROWS';

export interface FileWarning {
  code: FileWarningCode;
  message: string;
  count: number;
}

export interface ReadOptions {
  /** Moneda del archivo cuando no hay columna de moneda ni símbolo en el texto. Por defecto DOP. */
  defaultCurrency?: Currency;
  /** Orden de fechas numéricas con separador. Por defecto 'dmy' (común en RD). */
  dateOrder?: DateOrder;
  /**
   * Con columnas débito/crédito: cuál de las dos es devolución.
   * Gasto (por defecto): 'credit'. Ingreso: 'debit'.
   */
  refundSide?: 'debit' | 'credit';
}

export interface ReadResult {
  candidates: CandidateRow[];
  skipped: SkippedRow[];
  warnings: FileWarning[];
}

export interface TotalSuggestion {
  rowIndex: number;
  /** 'high' = aritmética verificada. 'low' = solo una palabra (total, balance...). */
  confidence: 'high' | 'low';
  /** Solo true con confidence 'high'. Es una sugerencia; la función nunca excluye por sí sola. */
  suggestExclude: boolean;
  reason: string;
  /** Filas que suman el monto de esta (solo aritmética). */
  coversRowIndexes: number[];
  /** La descripción contiene una palabra tipo total/subtotal/balance. */
  keywordHint: boolean;
}

export interface HashedRow extends CandidateRow {
  rowHash: string;
}

export interface ExistingMovement {
  date: string;
  amountMinor: number;
  currency: Currency;
  isRefund: boolean;
  /** 'manual' | 'voice' | 'text' | 'excel' | 'image'. 'excel' no genera coincidencia blanda. */
  source: string;
  deletedAt?: string;
}

export type DuplicateKind = 'hard' | 'soft' | 'none';

export interface DuplicateResult {
  rowIndex: number;
  kind: DuplicateKind;
  /** Índice dentro de existingMovements para coincidencias blandas. */
  matchedMovementIndex?: number;
}

export interface ExistingBatch {
  id: string;
  contentHash: string;
  fileName?: string;
  dateFrom?: string;
  dateTo?: string;
  createdAt: string;
  revertedAt?: string;
}

export interface BatchOverlap<B extends ExistingBatch = ExistingBatch> {
  batch: B;
  overlapFrom: string;
  overlapTo: string;
}

export interface CurrencySummary {
  currency: Currency;
  rowCount: number;
  refundCount: number;
  /** Suma de filas normales, >= 0. */
  normalMinor: number;
  /** Suma de devoluciones, >= 0. */
  refundMinor: number;
  /** Neto = normales - devoluciones, como magnitud >= 0 más su signo. */
  netMinor: number;
  netIsRefund: boolean;
}

export interface BatchSummary {
  rowCount: number;
  excludedCount: number;
  undatedCount: number;
  dateFrom?: string;
  dateTo?: string;
  byCurrency: CurrencySummary[];
}
