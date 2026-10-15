import { MAX_SAFE_MINOR, RATE_SCALE, convertToBaseMinor } from '../money';
import { BackupError } from './errors';
import {
  BACKUP_SETTING_KEYS,
  SNAPSHOT_SCHEMA_VERSION,
  type Snapshot,
  type ValidationIssue,
  type ValidationReport,
} from './types';

const MAX_ISSUES = 50;
const MAX_ID_LENGTH = 200;

type FieldKind =
  | 'id'
  | 'text'
  | 'name'
  | 'date'
  | 'timestamp'
  | 'yearMonth'
  | 'money'
  | 'positiveInt'
  | 'nonNegativeInt'
  | 'dayOfMonth'
  | 'bool'
  | 'strings'
  | { enum: readonly string[] };

interface FieldSpec {
  kind: FieldKind;
  optional?: boolean;
}

type EntitySpec = Record<string, FieldSpec>;

const FLOWS = ['expense', 'income'] as const;
const CURRENCIES = ['DOP', 'USD'] as const;

const SPECS: Record<string, EntitySpec> = {
  ledgers: {
    id: { kind: 'id' },
    name: { kind: 'name' },
    createdAt: { kind: 'timestamp' },
  },
  categories: {
    id: { kind: 'id' },
    ledgerId: { kind: 'id' },
    flow: { kind: { enum: FLOWS } },
    kind: { kind: { enum: ['fixed', 'variable'] } },
    name: { kind: 'name' },
    icon: { kind: 'text' },
    color: { kind: 'text' },
    keywords: { kind: 'strings' },
    isArchived: { kind: 'bool' },
  },
  transactions: {
    id: { kind: 'id' },
    ledgerId: { kind: 'id' },
    flow: { kind: { enum: FLOWS } },
    date: { kind: 'date' },
    currency: { kind: { enum: CURRENCIES } },
    amountMinor: { kind: 'money' },
    fxRateMicros: { kind: 'positiveInt' },
    amountBaseMinor: { kind: 'money' },
    categoryId: { kind: 'id' },
    description: { kind: 'text' },
    source: { kind: { enum: ['manual', 'voice', 'text', 'excel', 'image'] } },
    isRefund: { kind: 'bool' },
    batchId: { kind: 'id', optional: true },
    recurringId: { kind: 'id', optional: true },
    recurringMonth: { kind: 'yearMonth', optional: true },
    rowHash: { kind: 'name', optional: true },
    createdAt: { kind: 'timestamp' },
    updatedAt: { kind: 'timestamp' },
    deletedAt: { kind: 'timestamp', optional: true },
  },
  importBatches: {
    id: { kind: 'id' },
    ledgerId: { kind: 'id' },
    contentHash: { kind: 'name' },
    fileName: { kind: 'text' },
    dateFrom: { kind: 'date', optional: true },
    dateTo: { kind: 'date', optional: true },
    totalBaseMinor: { kind: 'money' },
    rowCount: { kind: 'nonNegativeInt' },
    createdAt: { kind: 'timestamp' },
    revertedAt: { kind: 'timestamp', optional: true },
  },
  importRows: {
    id: { kind: 'id' },
    batchId: { kind: 'id' },
    ledgerId: { kind: 'id' },
    rowIndex: { kind: 'nonNegativeInt' },
    rowHash: { kind: 'name' },
    date: { kind: 'date', optional: true },
    description: { kind: 'text' },
    currency: { kind: { enum: CURRENCIES } },
    amountMinor: { kind: 'money' },
    isRefund: { kind: 'bool' },
    status: { kind: { enum: ['pending', 'included', 'excluded', 'reverted'] } },
  },
  recurringRules: {
    id: { kind: 'id' },
    ledgerId: { kind: 'id' },
    flow: { kind: { enum: FLOWS } },
    categoryId: { kind: 'id' },
    currency: { kind: { enum: CURRENCIES } },
    amountMinor: { kind: 'money' },
    dayOfMonth: { kind: 'dayOfMonth' },
    startDate: { kind: 'date' },
    endDate: { kind: 'date', optional: true },
    isActive: { kind: 'bool' },
  },
  budgets: {
    id: { kind: 'id' },
    ledgerId: { kind: 'id' },
    categoryId: { kind: 'id' },
    monthlyLimitBaseMinor: { kind: 'money' },
  },
};

const TABLES = Object.keys(SPECS);

type Row = Record<string, unknown>;

// Posición original de cada fila dentro de su tabla (para informar incidencias).
const POSITIONS = new WeakMap<object, number>();

function eachRow(rows: Row[], fn: (row: Row, index: number) => void): void {
  for (const row of rows) fn(row, POSITIONS.get(row) ?? 0);
}

function isRecord(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function isValidDateOnly(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= (days[month - 1] ?? 0);
}

const TIMESTAMP_PATTERN = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;

export function isValidTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = TIMESTAMP_PATTERN.exec(value);
  if (!match) return false;
  if (!isValidDateOnly(match[1])) return false;
  if (Number(match[2]) > 23 || Number(match[3]) > 59 || Number(match[4]) > 59) return false;
  return !Number.isNaN(Date.parse(value));
}

function kindMatches(kind: FieldKind, value: unknown): boolean {
  if (typeof kind === 'object') return typeof value === 'string' && kind.enum.includes(value);
  switch (kind) {
    case 'id':
      return typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH;
    case 'text':
      return typeof value === 'string';
    case 'name':
      return typeof value === 'string' && value.trim().length > 0;
    case 'date':
      return isValidDateOnly(value);
    case 'timestamp':
      return isValidTimestamp(value);
    case 'yearMonth':
      return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && Number(value.slice(0, 4)) >= 1;
    case 'money':
      return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= MAX_SAFE_MINOR;
    case 'positiveInt':
      return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
    case 'nonNegativeInt':
      return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
    case 'dayOfMonth':
      return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 31;
    case 'bool':
      return typeof value === 'boolean';
    case 'strings':
      return Array.isArray(value) && value.every((item) => typeof item === 'string');
  }
}

class Collector {
  readonly issues: ValidationIssue[] = [];
  truncated = false;

  add(code: string, table: string, message: string, index?: number, field?: string): void {
    if (this.issues.length >= MAX_ISSUES) {
      this.truncated = true;
      return;
    }
    const issue: ValidationIssue = { code, table, message };
    if (index !== undefined) issue.index = index;
    if (field !== undefined) issue.field = field;
    this.issues.push(issue);
  }
}

function checkStructure(c: Collector, table: string, rows: unknown[]): Row[] {
  const spec = SPECS[table] as EntitySpec;
  const valid: Row[] = [];
  rows.forEach((row, index) => {
    if (!isRecord(row)) {
      c.add('ROW_NOT_OBJECT', table, 'La fila no es un objeto.', index);
      return;
    }
    let rowOk = true;
    for (const key of Object.keys(row)) {
      if (!(key in spec)) {
        c.add('UNKNOWN_FIELD', table, 'La fila tiene un campo desconocido.', index, key);
        rowOk = false;
      }
    }
    for (const [field, fieldSpec] of Object.entries(spec)) {
      const value = row[field];
      if (value === undefined) {
        if (!fieldSpec.optional) {
          c.add('MISSING_FIELD', table, 'Falta un campo obligatorio.', index, field);
          rowOk = false;
        }
        continue;
      }
      if (!kindMatches(fieldSpec.kind, value)) {
        c.add('INVALID_FIELD', table, 'El campo tiene un valor inválido.', index, field);
        rowOk = false;
      }
    }
    if (rowOk) {
      POSITIONS.set(row, index);
      valid.push(row);
    }
  });
  return valid;
}

function checkUniqueIds(c: Collector, table: string, rows: Row[]): void {
  const seen = new Set<string>();
  eachRow(rows, (row, index) => {
    const id = row.id as string;
    if (seen.has(id)) c.add('DUPLICATE_ID', table, 'Id repetido en la tabla.', index, 'id');
    seen.add(id);
  });
}

function checkUniqueKeys(
  c: Collector,
  table: string,
  rows: Row[],
  code: string,
  keyOf: (row: Row) => string | undefined,
): void {
  const seen = new Set<string>();
  eachRow(rows, (row, index) => {
    const key = keyOf(row);
    if (key === undefined) return;
    if (seen.has(key)) c.add(code, table, 'Clave única repetida en la tabla.', index);
    seen.add(key);
  });
}

const key = (...parts: unknown[]): string => JSON.stringify(parts);

/**
 * Valida la integridad de una Snapshot ANTES de tocar cualquier dato.
 * Los mensajes e incidencias solo contienen tabla, posición y campo; nunca valores.
 * Un solo problema invalida el archivo entero.
 */
export function validateSnapshot(input: unknown): ValidationReport {
  const c = new Collector();
  if (!isRecord(input)) {
    c.add('NOT_OBJECT', 'snapshot', 'La snapshot no es un objeto.');
    return { ok: false, issues: c.issues, truncated: false };
  }
  const known = new Set<string>(['schemaVersion', 'settings', ...TABLES]);
  for (const k of Object.keys(input)) {
    if (!known.has(k)) c.add('UNKNOWN_FIELD', 'snapshot', 'La snapshot tiene un campo desconocido.', undefined, k);
  }
  if (input.schemaVersion !== SNAPSHOT_SCHEMA_VERSION) {
    c.add('SCHEMA_VERSION', 'snapshot', 'La versión de esquema no es la actual.', undefined, 'schemaVersion');
  }

  // Ajustes
  if (!isRecord(input.settings)) {
    c.add('INVALID_FIELD', 'settings', 'Los ajustes no son un objeto.', undefined, 'settings');
  } else {
    const settings = input.settings;
    for (const k of Object.keys(settings)) {
      if (!(BACKUP_SETTING_KEYS as readonly string[]).includes(k)) {
        c.add('UNKNOWN_FIELD', 'settings', 'Ajuste desconocido.', undefined, k);
      }
    }
    if (settings.baseCurrency !== undefined && settings.baseCurrency !== 'DOP') {
      c.add('INVALID_FIELD', 'settings', 'Valor inválido.', undefined, 'baseCurrency');
    }
    if (settings.locale !== undefined && settings.locale !== 'es-DO') {
      c.add('INVALID_FIELD', 'settings', 'Valor inválido.', undefined, 'locale');
    }
  }

  const valid: Record<string, Row[]> = {};
  for (const table of TABLES) {
    const raw = input[table];
    if (!Array.isArray(raw)) {
      c.add('MISSING_TABLE', table, 'La tabla falta o no es un arreglo.');
      valid[table] = [];
      continue;
    }
    valid[table] = checkStructure(c, table, raw);
  }
  for (const table of TABLES) checkUniqueIds(c, table, valid[table] as Row[]);

  const ledgers = valid.ledgers as Row[];
  const categories = valid.categories as Row[];
  const transactions = valid.transactions as Row[];
  const importBatches = valid.importBatches as Row[];
  const importRows = valid.importRows as Row[];
  const recurringRules = valid.recurringRules as Row[];
  const budgets = valid.budgets as Row[];

  const ledgerIds = new Set(ledgers.map((row) => row.id as string));
  const categoryById = new Map(categories.map((row) => [row.id as string, row]));
  const batchById = new Map(importBatches.map((row) => [row.id as string, row]));

  const needLedger = (table: string, rows: Row[]): void => {
    eachRow(rows, (row, index) => {
      if (!ledgerIds.has(row.ledgerId as string)) {
        c.add('ORPHAN_LEDGER', table, 'Referencia a un libro inexistente.', index, 'ledgerId');
      }
    });
  };
  for (const table of ['categories', 'transactions', 'importBatches', 'importRows', 'recurringRules', 'budgets']) {
    needLedger(table, valid[table] as Row[]);
  }

  const needCategory = (table: string, rows: Row[], flowCheck: boolean): void => {
    eachRow(rows, (row, index) => {
      const category = categoryById.get(row.categoryId as string);
      if (!category) {
        c.add('ORPHAN_CATEGORY', table, 'Referencia a una categoría inexistente.', index, 'categoryId');
        return;
      }
      if (category.ledgerId !== row.ledgerId) {
        c.add('LEDGER_MIXED', table, 'La categoría pertenece a otro libro.', index, 'categoryId');
      }
      if (flowCheck && category.flow !== row.flow) {
        c.add('FLOW_MISMATCH', table, 'La categoría tiene otro flujo.', index, 'categoryId');
      }
    });
  };
  needCategory('transactions', transactions, true);
  needCategory('recurringRules', recurringRules, true);
  needCategory('budgets', budgets, false);

  eachRow(importRows, (row, index) => {
    const batch = batchById.get(row.batchId as string);
    if (!batch) {
      c.add('ORPHAN_BATCH', 'importRows', 'Referencia a un lote inexistente.', index, 'batchId');
    } else if (batch.ledgerId !== row.ledgerId) {
      c.add('LEDGER_MIXED', 'importRows', 'El lote pertenece a otro libro.', index, 'batchId');
    }
  });

  eachRow(transactions, (row, index) => {
    const amountMinor = row.amountMinor as number;
    let expected: number | undefined;
    try {
      expected = convertToBaseMinor(amountMinor, row.fxRateMicros as number);
    } catch {
      expected = undefined;
    }
    if (expected === undefined || expected !== row.amountBaseMinor) {
      c.add('AMOUNT_BASE_MISMATCH', 'transactions', 'amountBaseMinor no coincide con la conversión.', index, 'amountBaseMinor');
    }
    // Una fila en DOP ya está en la moneda base: tasa exactamente 1 y equivalente igual al monto.
    if (row.currency === 'DOP' && (row.fxRateMicros !== RATE_SCALE || row.amountBaseMinor !== amountMinor)) {
      c.add('AMOUNT_BASE_MISMATCH', 'transactions', 'Una fila en DOP debe tener tasa 1 y equivalente igual al monto.', index, 'fxRateMicros');
    }
  });

  eachRow(importBatches, (row, index) => {
    if (row.dateFrom !== undefined && row.dateTo !== undefined && (row.dateFrom as string) > (row.dateTo as string)) {
      c.add('DATE_RANGE', 'importBatches', 'dateFrom es posterior a dateTo.', index, 'dateFrom');
    }
  });

  // Claves únicas que la base de datos impone (para que restaurar nunca falle a medias).
  checkUniqueKeys(c, 'categories', categories, 'DUPLICATE_KEY', (r) => key(r.ledgerId, r.flow, r.name));
  checkUniqueKeys(c, 'importBatches', importBatches, 'DUPLICATE_KEY', (r) => key(r.ledgerId, r.contentHash));
  checkUniqueKeys(c, 'importRows', importRows, 'DUPLICATE_KEY', (r) => key(r.batchId, r.rowIndex));
  checkUniqueKeys(c, 'importRows', importRows, 'DUPLICATE_KEY', (r) => key(r.ledgerId, r.rowHash, r.rowIndex));
  checkUniqueKeys(c, 'budgets', budgets, 'DUPLICATE_KEY', (r) => key(r.ledgerId, r.categoryId));
  // El índice único de la base solo cubre filas vivas: un borrado lógico y una fila viva con la misma regla/mes
  // (o varios borrados) son un estado legado válido que el respaldo debe conservar. Solo dos o más filas VIVAS
  // con la misma clave son corrupción.
  checkUniqueKeys(c, 'transactions', transactions, 'DUPLICATE_RECURRING', (r) =>
    r.recurringId !== undefined && r.recurringMonth !== undefined && r.deletedAt === undefined
      ? key(r.recurringId, r.recurringMonth)
      : undefined,
  );
  // Regla y mes recurrentes van juntos o ninguno (triggers de la base de datos).
  eachRow(transactions, (row, index) => {
    if ((row.recurringId === undefined) !== (row.recurringMonth === undefined)) {
      c.add('INVALID_FIELD', 'transactions', 'recurringId y recurringMonth deben venir juntos.', index, 'recurringMonth');
    }
  });

  return { ok: c.issues.length === 0, issues: c.issues, truncated: c.truncated };
}

/** Lanza BackupError('SNAPSHOT_INVALID') si la snapshot no es íntegra. */
export function assertValidSnapshot(input: unknown): asserts input is Snapshot {
  const report = validateSnapshot(input);
  if (!report.ok) throw new BackupError('SNAPSHOT_INVALID', { issues: report.issues });
}
