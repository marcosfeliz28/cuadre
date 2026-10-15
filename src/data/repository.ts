import type { SQLiteDatabase } from 'expo-sqlite';

import { assertMoneyMinor } from '@/src/domain/money';
import { assertAccountingDate } from '@/src/domain/date';
import type { Category, Ledger, Transaction } from '@/src/domain/types';

interface CategoryRow {
  id: string; ledger_id: string; flow: Category['flow']; kind: Category['kind'];
  name: string; icon: string; color: string; keywords_json: string; is_archived: number;
}

interface TransactionRow {
  id: string; ledger_id: string; flow: Transaction['flow']; date: string;
  currency: Transaction['currency']; amount_minor: number; fx_rate_micros: number;
  amount_base_minor: number; category_id: string; description: string;
  source: Transaction['source']; is_refund: number; batch_id: string | null;
  recurring_id: string | null; recurring_month: string | null; row_hash: string | null;
  created_at: string; updated_at: string; deleted_at: string | null;
}

let writeQueue: Promise<void> = Promise.resolve();

function serializedWrite<T>(task: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(() => task(), () => task());
  writeQueue = result.then(() => undefined, () => undefined);
  return result;
}

const mapCategory = (row: CategoryRow): Category => ({
  id: row.id,
  ledgerId: row.ledger_id,
  flow: row.flow,
  kind: row.kind,
  name: row.name,
  icon: row.icon,
  color: row.color,
  keywords: JSON.parse(row.keywords_json) as string[],
  isArchived: row.is_archived === 1,
});

const mapTransaction = (row: TransactionRow): Transaction => ({
  id: row.id,
  ledgerId: row.ledger_id,
  flow: row.flow,
  date: row.date,
  currency: row.currency,
  amountMinor: row.amount_minor,
  fxRateMicros: row.fx_rate_micros,
  amountBaseMinor: row.amount_base_minor,
  categoryId: row.category_id,
  description: row.description,
  source: row.source,
  isRefund: row.is_refund === 1,
  batchId: row.batch_id ?? undefined,
  recurringId: row.recurring_id ?? undefined,
  recurringMonth: row.recurring_month ?? undefined,
  rowHash: row.row_hash ?? undefined,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  deletedAt: row.deleted_at ?? undefined,
});

export async function listLedgers(db: SQLiteDatabase): Promise<Ledger[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; created_at: string }>(
    'SELECT id, name, created_at FROM ledgers ORDER BY CASE id WHEN \'personal\' THEN 0 ELSE 1 END, name',
  );
  return rows.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at }));
}

export async function listCategories(db: SQLiteDatabase, ledgerId: string): Promise<Category[]> {
  const rows = await db.getAllAsync<CategoryRow>(
    'SELECT * FROM categories WHERE ledger_id = ? ORDER BY flow, kind, name',
    ledgerId,
  );
  return rows.map(mapCategory);
}

export async function createCategory(db: SQLiteDatabase, category: Category): Promise<void> {
  if (!category.name.trim()) throw new Error('La categoría necesita un nombre');
  await serializedWrite(() => db.runAsync(
    `INSERT INTO categories
      (id, ledger_id, flow, kind, name, icon, color, keywords_json, is_archived)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    category.id,
    category.ledgerId,
    category.flow,
    category.kind,
    category.name.trim(),
    category.icon || '📦',
    category.color,
    JSON.stringify(category.keywords),
  ).then(() => undefined));
}

export async function setCategoryArchived(
  db: SQLiteDatabase,
  ledgerId: string,
  categoryId: string,
  archived: boolean,
): Promise<void> {
  await serializedWrite(async () => {
    const result = await db.runAsync(
      'UPDATE categories SET is_archived = ? WHERE id = ? AND ledger_id = ?',
      archived ? 1 : 0,
      categoryId,
      ledgerId,
    );
    if (result.changes !== 1) throw new Error('Categoría no encontrada');
  });
}

export async function listTransactions(
  db: SQLiteDatabase,
  ledgerId: string,
  month: string,
  includeDeleted = false,
): Promise<Transaction[]> {
  const deletedClause = includeDeleted ? '' : 'AND deleted_at IS NULL';
  const rows = await db.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions
     WHERE ledger_id = ? AND substr(date, 1, 7) = ? ${deletedClause}
     ORDER BY date DESC, created_at DESC`,
    ledgerId,
    month,
  );
  return rows.map(mapTransaction);
}

export async function upsertTransaction(db: SQLiteDatabase, item: Transaction): Promise<void> {
  assertMoneyMinor(item.amountMinor);
  assertMoneyMinor(item.amountBaseMinor);
  assertAccountingDate(item.date);
  await serializedWrite(() => db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<{ ledger_id: string; category_id: string }>(
      'SELECT ledger_id, category_id FROM transactions WHERE id = ?',
      item.id,
    );
    if (existing && existing.ledger_id !== item.ledgerId) {
      throw new Error('No se puede mover un movimiento a otro libro');
    }
    const category = await db.getFirstAsync<{ ledger_id: string; flow: string; is_archived: number }>(
      'SELECT ledger_id, flow, is_archived FROM categories WHERE id = ?',
      item.categoryId,
    );
    const keepsArchivedCategory = existing?.category_id === item.categoryId;
    if (!category || category.ledger_id !== item.ledgerId || category.flow !== item.flow ||
      (category.is_archived === 1 && !keepsArchivedCategory)) {
      throw new Error('La categoría no está disponible para el libro y flujo seleccionados');
    }
    await db.runAsync(
      `INSERT INTO transactions (
        id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
        amount_base_minor, category_id, description, source, is_refund,
        batch_id, recurring_id, recurring_month, row_hash, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        flow=excluded.flow, date=excluded.date, currency=excluded.currency,
        amount_minor=excluded.amount_minor, fx_rate_micros=excluded.fx_rate_micros,
        amount_base_minor=excluded.amount_base_minor, category_id=excluded.category_id,
        description=excluded.description, source=excluded.source, is_refund=excluded.is_refund,
        batch_id=excluded.batch_id, recurring_id=excluded.recurring_id,
        recurring_month=excluded.recurring_month, row_hash=excluded.row_hash,
        updated_at=excluded.updated_at, deleted_at=excluded.deleted_at`,
      item.id, item.ledgerId, item.flow, item.date, item.currency, item.amountMinor,
      item.fxRateMicros, item.amountBaseMinor, item.categoryId, item.description.trim(),
      item.source, item.isRefund ? 1 : 0, item.batchId ?? null, item.recurringId ?? null,
      item.recurringMonth ?? null, item.rowHash ?? null, item.createdAt, item.updatedAt,
      item.deletedAt ?? null,
    );
  }));
}

export async function setTransactionDeleted(
  db: SQLiteDatabase,
  ledgerId: string,
  transactionId: string,
  deleted: boolean,
): Promise<void> {
  await serializedWrite(async () => {
    const now = new Date().toISOString();
    const result = await db.runAsync(
      'UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ? AND ledger_id = ?',
      deleted ? now : null,
      now,
      transactionId,
      ledgerId,
    );
    if (result.changes !== 1) throw new Error('Movimiento no encontrado');
  });
}

