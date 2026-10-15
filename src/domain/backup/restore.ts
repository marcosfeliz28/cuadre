import { BackupError } from './errors';
import {
  BACKUP_SETTING_KEYS,
  type BackupSettings,
  type LedgerStats,
  type RestoreMode,
  type RestorePlan,
  type RestoreStats,
  type Snapshot,
  type TableCounts,
  type TablePlan,
  type TransactionStats,
} from './types';
import { assertValidSnapshot, validateSnapshot } from './validate';
import type { Budget, Category, ImportBatch, ImportRow, RecurringRule, Transaction } from '../types';

type WithId = { id: string; ledgerId?: string };

const key = (...parts: unknown[]): string => JSON.stringify(parts);

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, index) => deepEqual(item, b[index]));
  }
  if (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null) {
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    for (const k of keys) {
      if (!deepEqual(left[k], right[k])) return false;
    }
    return true;
  }
  return false;
}

function omitUndefined<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = v;
  return out as T;
}

function conflict(): never {
  throw new BackupError('RESTORE_CONFLICT');
}

function emptyPlan<T extends { id: string }>(): TablePlan<T> {
  return { insert: [], update: [], keep: [], delete: [] };
}

function counts(plan: TablePlan<{ id: string }>): TableCounts {
  return {
    insert: plan.insert.length,
    update: plan.update.length,
    keep: plan.keep.length,
    delete: plan.delete.length,
  };
}

/** REEMPLAZAR: la base debe quedar igual al respaldo, tabla por tabla. */
function replaceTable<T extends { id: string }>(current: T[], incoming: T[]): TablePlan<T> {
  const plan = emptyPlan<T>();
  const incomingById = new Map(incoming.map((row) => [row.id, row]));
  const currentIds = new Set<string>();
  for (const row of current) {
    currentIds.add(row.id);
    const next = incomingById.get(row.id);
    if (!next) plan.delete.push(row.id);
    else if (deepEqual(row, next)) plan.keep.push(row.id);
    else plan.update.push(next);
  }
  for (const row of incoming) if (!currentIds.has(row.id)) plan.insert.push(row);
  return plan;
}

/** FUSIONAR: nunca borra; conserva todo lo actual que no se actualiza. */
function mergeResult<T extends { id: string }>(current: T[], insert: T[], update: T[]): TablePlan<T> {
  const updated = new Set(update.map((row) => row.id));
  return {
    insert,
    update,
    keep: current.filter((row) => !updated.has(row.id)).map((row) => row.id),
    delete: [],
  };
}

function sameLedgerOrConflict(currentRow: WithId, incomingRow: WithId): void {
  if (currentRow.ledgerId !== incomingRow.ledgerId) conflict();
}

function timeOf(iso: string): number {
  return Date.parse(iso);
}

function newTransactionStats(): TransactionStats {
  return {
    matchedById: 0,
    matchedByRowHash: 0,
    matchedByRecurringKey: 0,
    conflictsWonByIncoming: 0,
    conflictsWonByCurrent: 0,
    tombstonesApplied: 0,
    tombstonesKept: 0,
  };
}

interface MergeResultSet {
  ledgers: TablePlan<Snapshot['ledgers'][number]>;
  categories: TablePlan<Category>;
  transactions: TablePlan<Transaction>;
  importBatches: TablePlan<ImportBatch>;
  importRows: TablePlan<ImportRow>;
  recurringRules: TablePlan<RecurringRule>;
  budgets: TablePlan<Budget>;
  remappedCategories: number;
  remappedBatches: number;
  remappedRecurringRules: number;
  detail: TransactionStats;
}

function planMerge(current: Snapshot, incoming: Snapshot): MergeResultSet {
  // Libros: solo por id. Personal y Negocio nunca se mezclan.
  const curLedgers = new Map(current.ledgers.map((row) => [row.id, row]));
  const ledgerInserts = incoming.ledgers.filter((row) => !curLedgers.has(row.id));

  // Categorías: por id; si no, por clave natural (libro, flujo, nombre) -> se redirige.
  const curCatById = new Map(current.categories.map((row) => [row.id, row]));
  const curCatByNatural = new Map(current.categories.map((row) => [key(row.ledgerId, row.flow, row.name), row]));
  const categoryMap = new Map<string, string>();
  const categoryInserts: Category[] = [];
  let remappedCategories = 0;
  for (const row of incoming.categories) {
    const same = curCatById.get(row.id);
    if (same) {
      if (same.ledgerId !== row.ledgerId || same.flow !== row.flow) conflict();
      categoryMap.set(row.id, row.id);
      continue;
    }
    const natural = curCatByNatural.get(key(row.ledgerId, row.flow, row.name));
    if (natural) {
      categoryMap.set(row.id, natural.id);
      remappedCategories += 1;
      continue;
    }
    categoryMap.set(row.id, row.id);
    categoryInserts.push(row);
  }

  // Lotes de importación: por id; si no, por (libro, contentHash).
  const curBatchById = new Map(current.importBatches.map((row) => [row.id, row]));
  const curBatchByHash = new Map(current.importBatches.map((row) => [key(row.ledgerId, row.contentHash), row]));
  const batchMap = new Map<string, string>();
  const batchInserts: ImportBatch[] = [];
  let remappedBatches = 0;
  for (const row of incoming.importBatches) {
    const same = curBatchById.get(row.id);
    if (same) {
      sameLedgerOrConflict(same, row);
      batchMap.set(row.id, row.id);
      continue;
    }
    const natural = curBatchByHash.get(key(row.ledgerId, row.contentHash));
    if (natural) {
      batchMap.set(row.id, natural.id);
      remappedBatches += 1;
      continue;
    }
    batchMap.set(row.id, row.id);
    batchInserts.push(row);
  }

  // Reglas recurrentes: por id; si no, por contenido idéntico.
  const ruleContent = (r: RecurringRule, categoryId: string): string =>
    key(r.ledgerId, r.flow, categoryId, r.currency, r.amountMinor, r.dayOfMonth, r.startDate, r.endDate ?? null);
  const curRuleById = new Map(current.recurringRules.map((row) => [row.id, row]));
  const curRuleByContent = new Map(current.recurringRules.map((row) => [ruleContent(row, row.categoryId), row]));
  const ruleMap = new Map<string, string>();
  const ruleInserts: RecurringRule[] = [];
  let remappedRecurringRules = 0;
  for (const row of incoming.recurringRules) {
    const same = curRuleById.get(row.id);
    if (same) {
      sameLedgerOrConflict(same, row);
      ruleMap.set(row.id, row.id);
      continue;
    }
    const categoryId = categoryMap.get(row.categoryId) ?? row.categoryId;
    const natural = curRuleByContent.get(ruleContent(row, categoryId));
    if (natural) {
      ruleMap.set(row.id, natural.id);
      remappedRecurringRules += 1;
      continue;
    }
    ruleMap.set(row.id, row.id);
    const next = { ...row, categoryId };
    ruleInserts.push(next);
    curRuleByContent.set(ruleContent(next, categoryId), next);
  }

  // Presupuestos: por id; si no, por (libro, categoría) -> gana el actual.
  const curBudgetById = new Map(current.budgets.map((row) => [row.id, row]));
  const budgetKeys = new Set(current.budgets.map((row) => key(row.ledgerId, row.categoryId)));
  const budgetInserts: Budget[] = [];
  for (const row of incoming.budgets) {
    const same = curBudgetById.get(row.id);
    if (same) {
      sameLedgerOrConflict(same, row);
      continue;
    }
    const categoryId = categoryMap.get(row.categoryId) ?? row.categoryId;
    const k = key(row.ledgerId, categoryId);
    if (budgetKeys.has(k)) continue;
    budgetKeys.add(k);
    budgetInserts.push({ ...row, categoryId });
  }

  // Filas de importación: por id; si no, por (lote, índice) y (libro, rowHash, índice).
  const curRowById = new Map(current.importRows.map((row) => [row.id, row]));
  const rowKeysA = new Set(current.importRows.map((row) => key(row.batchId, row.rowIndex)));
  const rowKeysB = new Set(current.importRows.map((row) => key(row.ledgerId, row.rowHash, row.rowIndex)));
  const rowInserts: ImportRow[] = [];
  for (const row of incoming.importRows) {
    const same = curRowById.get(row.id);
    if (same) {
      sameLedgerOrConflict(same, row);
      continue;
    }
    const batchId = batchMap.get(row.batchId) ?? row.batchId;
    const a = key(batchId, row.rowIndex);
    const b = key(row.ledgerId, row.rowHash, row.rowIndex);
    if (rowKeysA.has(a) || rowKeysB.has(b)) continue;
    rowKeysA.add(a);
    rowKeysB.add(b);
    rowInserts.push({ ...row, batchId });
  }

  // Movimientos.
  const detail = newTransactionStats();
  const remapTx = (t: Transaction): Transaction =>
    omitUndefined({
      ...t,
      categoryId: categoryMap.get(t.categoryId) ?? t.categoryId,
      batchId: t.batchId === undefined ? undefined : (batchMap.get(t.batchId) ?? t.batchId),
      recurringId: t.recurringId === undefined ? undefined : (ruleMap.get(t.recurringId) ?? t.recurringId),
    });

  const curTxById = new Map(current.transactions.map((row) => [row.id, row]));
  const claimed = new Set<string>();
  const pairs: Array<{ cur: Transaction; inc: Transaction }> = [];
  const pending: Transaction[] = [];

  for (const raw of incoming.transactions) {
    const inc = remapTx(raw);
    const cur = curTxById.get(inc.id);
    if (cur) {
      sameLedgerOrConflict(cur, inc);
      claimed.add(cur.id);
      detail.matchedById += 1;
      pairs.push({ cur, inc });
    } else {
      pending.push(inc);
    }
  }

  const byRowHash = new Map<string, Transaction[]>();
  const byRecurring = new Map<string, Transaction[]>();
  for (const cur of current.transactions) {
    if (claimed.has(cur.id)) continue;
    if (cur.rowHash !== undefined) {
      const k = key(cur.ledgerId, cur.rowHash);
      byRowHash.set(k, [...(byRowHash.get(k) ?? []), cur]);
    }
    if (cur.recurringId !== undefined && cur.recurringMonth !== undefined) {
      const k = key(cur.ledgerId, cur.recurringId, cur.recurringMonth);
      byRecurring.set(k, [...(byRecurring.get(k) ?? []), cur]);
    }
  }
  const takeFirstFree = (list: Transaction[] | undefined): Transaction | undefined =>
    list?.find((item) => !claimed.has(item.id));

  // Los movimientos vivos se emparejan primero (evita chocar con el índice único recurrente).
  const ordered = [...pending.filter((t) => t.deletedAt === undefined), ...pending.filter((t) => t.deletedAt !== undefined)];
  const transactionInserts: Transaction[] = [];
  for (const inc of ordered) {
    let cur: Transaction | undefined;
    let via: 'rowHash' | 'recurring' | undefined;
    if (inc.rowHash !== undefined) {
      cur = takeFirstFree(byRowHash.get(key(inc.ledgerId, inc.rowHash)));
      if (cur) via = 'rowHash';
    }
    if (!cur && inc.recurringId !== undefined && inc.recurringMonth !== undefined) {
      cur = takeFirstFree(byRecurring.get(key(inc.ledgerId, inc.recurringId, inc.recurringMonth)));
      if (cur) via = 'recurring';
    }
    if (cur && via) {
      claimed.add(cur.id);
      if (via === 'rowHash') detail.matchedByRowHash += 1;
      else detail.matchedByRecurringKey += 1;
      pairs.push({ cur, inc: { ...inc, id: cur.id } });
    } else {
      if (inc.deletedAt !== undefined) detail.tombstonesApplied += 1;
      transactionInserts.push(inc);
    }
  }

  const transactionUpdates: Transaction[] = [];
  for (const { cur, inc } of pairs) {
    if (deepEqual(cur, inc)) continue;
    const incTime = timeOf(inc.updatedAt);
    const curTime = timeOf(cur.updatedAt);
    let incomingWins: boolean;
    if (incTime !== curTime) incomingWins = incTime > curTime;
    else incomingWins = inc.deletedAt !== undefined && cur.deletedAt === undefined; // empate: el borrado gana
    if (incomingWins) {
      detail.conflictsWonByIncoming += 1;
      if (inc.deletedAt !== undefined) detail.tombstonesApplied += 1;
      transactionUpdates.push(inc);
    } else {
      detail.conflictsWonByCurrent += 1;
      if (cur.deletedAt !== undefined && inc.deletedAt === undefined) detail.tombstonesKept += 1;
    }
  }

  return {
    ledgers: mergeResult(current.ledgers, ledgerInserts, []),
    categories: mergeResult(current.categories, categoryInserts, []),
    transactions: mergeResult(current.transactions, transactionInserts, transactionUpdates),
    importBatches: mergeResult(current.importBatches, batchInserts, []),
    importRows: mergeResult(current.importRows, rowInserts, []),
    recurringRules: mergeResult(current.recurringRules, ruleInserts, []),
    budgets: mergeResult(current.budgets, budgetInserts, []),
    remappedCategories,
    remappedBatches,
    remappedRecurringRules,
    detail,
  };
}

function planReplace(current: Snapshot, incoming: Snapshot): MergeResultSet {
  const transactions = replaceTable(current.transactions, incoming.transactions);
  const detail = newTransactionStats();
  detail.matchedById = transactions.update.length + transactions.keep.length;
  detail.tombstonesApplied = [...transactions.insert, ...transactions.update].filter((t) => t.deletedAt !== undefined).length;
  return {
    ledgers: replaceTable(current.ledgers, incoming.ledgers),
    categories: replaceTable(current.categories, incoming.categories),
    transactions,
    importBatches: replaceTable(current.importBatches, incoming.importBatches),
    importRows: replaceTable(current.importRows, incoming.importRows),
    recurringRules: replaceTable(current.recurringRules, incoming.recurringRules),
    budgets: replaceTable(current.budgets, incoming.budgets),
    remappedCategories: 0,
    remappedBatches: 0,
    remappedRecurringRules: 0,
    detail,
  };
}

function ledgerStats(current: Snapshot, incoming: Snapshot, plan: TablePlan<Transaction>): LedgerStats[] {
  const ledgerOf = new Map<string, string>();
  for (const row of current.transactions) ledgerOf.set(row.id, row.ledgerId);
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const ledger of [...current.ledgers, ...incoming.ledgers]) {
    if (!seen.has(ledger.id)) {
      seen.add(ledger.id);
      ids.push(ledger.id);
    }
  }
  const stats = new Map<string, TableCounts>(ids.map((id) => [id, { insert: 0, update: 0, keep: 0, delete: 0 }]));
  const bump = (ledgerId: string | undefined, field: keyof TableCounts): void => {
    const entry = ledgerId === undefined ? undefined : stats.get(ledgerId);
    if (entry) entry[field] += 1;
  };
  for (const row of plan.insert) bump(row.ledgerId, 'insert');
  for (const row of plan.update) bump(row.ledgerId, 'update');
  for (const id of plan.keep) bump(ledgerOf.get(id), 'keep');
  for (const id of plan.delete) bump(ledgerOf.get(id), 'delete');
  return ids.map((ledgerId) => ({ ledgerId, transactions: stats.get(ledgerId) as TableCounts }));
}

function planSettings(current: Snapshot, incoming: Snapshot, mode: RestoreMode): BackupSettings {
  const set: Record<string, unknown> = {};
  for (const name of BACKUP_SETTING_KEYS) {
    const value = incoming.settings[name];
    if (value === undefined) continue;
    if (mode === 'replace' || current.settings[name] === undefined) set[name] = value;
  }
  return set as BackupSettings;
}

function applyTable<T extends { id: string }>(current: T[], plan: TablePlan<T>): T[] {
  const removed = new Set(plan.delete);
  const updated = new Map(plan.update.map((row) => [row.id, row]));
  const out: T[] = [];
  for (const row of current) {
    if (removed.has(row.id)) continue;
    out.push(updated.get(row.id) ?? row);
  }
  for (const row of plan.insert) out.push(row);
  return out;
}

/**
 * Aplica un plan sobre una snapshot en memoria (función pura). Sirve para verificar
 * el plan antes de escribir (planRestore lo usa para validar el resultado) y como
 * referencia de lo que debe quedar en SQLite tras aplicarlo.
 */
export function applyRestorePlan(current: Snapshot, plan: RestorePlan): Snapshot {
  return {
    schemaVersion: current.schemaVersion,
    ledgers: applyTable(current.ledgers, plan.ledgers),
    categories: applyTable(current.categories, plan.categories),
    transactions: applyTable(current.transactions, plan.transactions),
    importBatches: applyTable(current.importBatches, plan.importBatches),
    importRows: applyTable(current.importRows, plan.importRows),
    recurringRules: applyTable(current.recurringRules, plan.recurringRules),
    budgets: applyTable(current.budgets, plan.budgets),
    settings: { ...current.settings, ...plan.settings.set },
  };
}

/**
 * Calcula el PLAN de restauración sin escribir nada. Ambas snapshots deben estar en la
 * versión actual del esquema (usa readBackup/migrateSnapshot antes) y se validan aquí.
 *
 * replace: el resultado es exactamente `incoming` (filas ausentes se eliminan).
 * merge: nunca elimina. Movimientos: por id, luego por rowHash y por regla+mes, sin
 *   duplicar (emparejamiento uno a uno); conflicto por updatedAt más reciente (empate:
 *   gana el borrado); los deletedAt se conservan como tombstones. Categorías, lotes,
 *   reglas, presupuestos y filas de importación no tienen updatedAt: ante el mismo id
 *   o clave natural se conserva la fila actual.
 *
 * Aplica el plan dentro de UNA transacción SQLite: elimina (hijos antes que padres),
 * inserta (libros → categorías → lotes → reglas → resto) y actualiza.
 * Lanza RESTORE_CONFLICT si el resultado violaría la integridad (p. ej. mismo id en
 * libros distintos).
 */
export function planRestore(current: Snapshot, incoming: Snapshot, mode: RestoreMode): RestorePlan {
  if (mode !== 'replace' && mode !== 'merge') throw new BackupError('INVALID_ARGUMENT');
  assertValidSnapshot(current);
  assertValidSnapshot(incoming);

  const result = mode === 'replace' ? planReplace(current, incoming) : planMerge(current, incoming);
  const stats: RestoreStats = {
    tables: {
      ledgers: counts(result.ledgers),
      categories: counts(result.categories),
      transactions: counts(result.transactions),
      importBatches: counts(result.importBatches),
      importRows: counts(result.importRows),
      recurringRules: counts(result.recurringRules),
      budgets: counts(result.budgets),
    },
    transactionDetail: result.detail,
    byLedger: ledgerStats(current, incoming, result.transactions),
    remappedCategories: result.remappedCategories,
    remappedBatches: result.remappedBatches,
    remappedRecurringRules: result.remappedRecurringRules,
  };
  const plan: RestorePlan = {
    mode,
    ledgers: result.ledgers,
    categories: result.categories,
    transactions: result.transactions,
    importBatches: result.importBatches,
    importRows: result.importRows,
    recurringRules: result.recurringRules,
    budgets: result.budgets,
    settings: { set: planSettings(current, incoming, mode) },
    stats,
  };

  // Red de seguridad: el resultado debe ser una snapshot íntegra (claves únicas, referencias, libros).
  const report = validateSnapshot(applyRestorePlan(current, plan));
  if (!report.ok) throw new BackupError('RESTORE_CONFLICT', { issues: report.issues });
  return plan;
}
