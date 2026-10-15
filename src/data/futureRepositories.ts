import type { SQLiteDatabase } from 'expo-sqlite';

import { assertMoneyMinor } from '@/src/domain/money';
import type { AppSettings, Budget, ImportBatch, ImportRow, RecurringRule } from '@/src/domain/types';
import { LATEST_SCHEMA_VERSION } from '@/src/data/migrations';
import { serializeDatabaseWrite, withSerializedTransaction } from '@/src/data/writeQueue';

export async function saveImportBatch(db: SQLiteDatabase, item: ImportBatch): Promise<void> {
  assertMoneyMinor(item.totalBaseMinor);
  await serializeDatabaseWrite(() => db.runAsync(
    `INSERT INTO import_batches
      (id, ledger_id, content_hash, file_name, date_from, date_to, total_base_minor, row_count, created_at, reverted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    item.id, item.ledgerId, item.contentHash, item.fileName, item.dateFrom ?? null,
    item.dateTo ?? null, item.totalBaseMinor, item.rowCount, item.createdAt, item.revertedAt ?? null,
  ).then(() => undefined));
}

export async function saveImportRow(db: SQLiteDatabase, item: ImportRow): Promise<void> {
  assertMoneyMinor(item.amountMinor);
  await serializeDatabaseWrite(() => db.runAsync(
    `INSERT INTO import_rows
      (id, batch_id, ledger_id, row_index, row_hash, date, description, currency, amount_minor, is_refund, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    item.id, item.batchId, item.ledgerId, item.rowIndex, item.rowHash, item.date ?? null,
    item.description, item.currency, item.amountMinor, item.isRefund ? 1 : 0, item.status,
  ).then(() => undefined));
}

export async function saveRecurringRule(db: SQLiteDatabase, item: RecurringRule): Promise<void> {
  assertMoneyMinor(item.amountMinor);
  await serializeDatabaseWrite(() => db.runAsync(
    `INSERT INTO recurring_rules
      (id, ledger_id, flow, category_id, currency, amount_minor, day_of_month, start_date, end_date, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET flow=excluded.flow, category_id=excluded.category_id,
       currency=excluded.currency, amount_minor=excluded.amount_minor,
       day_of_month=excluded.day_of_month, start_date=excluded.start_date,
       end_date=excluded.end_date, is_active=excluded.is_active`,
    item.id, item.ledgerId, item.flow, item.categoryId, item.currency, item.amountMinor,
    item.dayOfMonth, item.startDate, item.endDate ?? null, item.isActive ? 1 : 0,
  ).then(() => undefined));
}

export async function saveBudget(db: SQLiteDatabase, item: Budget): Promise<void> {
  assertMoneyMinor(item.monthlyLimitBaseMinor);
  await serializeDatabaseWrite(() => db.runAsync(
    `INSERT INTO budgets (id, ledger_id, category_id, monthly_limit_base_minor)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(ledger_id, category_id) DO UPDATE SET monthly_limit_base_minor=excluded.monthly_limit_base_minor`,
    item.id, item.ledgerId, item.categoryId, item.monthlyLimitBaseMinor,
  ).then(() => undefined));
}

export async function readSetting<T>(db: SQLiteDatabase, key: string): Promise<T | undefined> {
  const row = await db.getFirstAsync<{ value_json: string }>('SELECT value_json FROM settings WHERE key = ?', key);
  return row ? JSON.parse(row.value_json) as T : undefined;
}

async function writeSettingValue(db: SQLiteDatabase, key: string, value: unknown): Promise<void> {
  await db.runAsync(
    `INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
    key, JSON.stringify(value), new Date().toISOString(),
  );
}

export async function writeSetting(db: SQLiteDatabase, key: string, value: unknown): Promise<void> {
  await serializeDatabaseWrite(() => writeSettingValue(db, key, value));
}

export async function readAppSettings(db: SQLiteDatabase): Promise<AppSettings> {
  const migration = await db.getFirstAsync<{ version: number | null }>(
    'SELECT MAX(version) AS version FROM schema_migrations',
  );
  return {
    baseCurrency: 'DOP',
    locale: 'es-DO',
    lockEnabled: await readSetting<boolean>(db, 'lockEnabled') ?? false,
    aiConsent: await readSetting<boolean>(db, 'aiConsent') ?? false,
    lastBackupAt: await readSetting<string | null>(db, 'lastBackupAt') ?? undefined,
    schemaVersion: migration?.version ?? LATEST_SCHEMA_VERSION,
  };
}

export async function writeAppSettings(db: SQLiteDatabase, settings: AppSettings): Promise<void> {
  await withSerializedTransaction(db, async () => {
    await writeSettingValue(db, 'baseCurrency', settings.baseCurrency);
    await writeSettingValue(db, 'locale', settings.locale);
    await writeSettingValue(db, 'lockEnabled', settings.lockEnabled);
    await writeSettingValue(db, 'aiConsent', settings.aiConsent);
    await writeSettingValue(db, 'lastBackupAt', settings.lastBackupAt ?? null);
  });
}
