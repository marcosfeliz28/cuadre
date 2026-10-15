import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { MIGRATIONS } from '../src/data/migrations';
import { setCategoryArchived, setTransactionDeleted, upsertTransaction } from '../src/data/repository';
import { seedInitialData } from '../src/data/seed';
import type { Transaction } from '../src/domain/types';

function databaseAdapter(): { db: SQLiteDatabase; raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  for (const migration of MIGRATIONS) raw.exec(migration.sql);
  raw.prepare('INSERT INTO ledgers (id, name, created_at) VALUES (?, ?, ?)').run('personal', 'Personal', 'now');
  raw.prepare('INSERT INTO ledgers (id, name, created_at) VALUES (?, ?, ?)').run('business', 'Negocio', 'now');
  const insertCategory = raw.prepare(`INSERT INTO categories
    (id, ledger_id, flow, kind, name, icon, color, keywords_json, is_archived)
    VALUES (?, ?, 'expense', 'variable', ?, 'x', '#000', '[]', ?)`);
  insertCategory.run('personal-active', 'personal', 'Activa', 0);
  insertCategory.run('personal-archived', 'personal', 'Archivada', 1);
  insertCategory.run('business-active', 'business', 'Negocio', 0);

  const adapter = {
    getFirstAsync: async <T>(sql: string, ...params: Array<string | number | bigint | null | Uint8Array>) =>
      raw.prepare(sql).get(...params) as T | null,
    runAsync: async (sql: string, ...params: Array<string | number | bigint | null | Uint8Array>) => {
      const result = raw.prepare(sql).run(...params);
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    withTransactionAsync: async (task: () => Promise<void>) => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db: adapter as unknown as SQLiteDatabase, raw };
}

function transaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1', ledgerId: 'personal', flow: 'expense', date: '2026-10-15',
    currency: 'DOP', amountMinor: 100, fxRateMicros: 1_000_000,
    amountBaseMinor: 100, categoryId: 'personal-active', description: 'Prueba',
    source: 'manual', isRefund: false, createdAt: 'now', updatedAt: 'now',
    ...overrides,
  };
}

describe('repositorio transaccional y aislado por libro', () => {
  test('inserta y permite editar conservando una categoría archivada', async () => {
    const { db, raw } = databaseAdapter();
    await upsertTransaction(db, transaction());
    await setCategoryArchived(db, 'personal', 'personal-active', true);
    await expect(upsertTransaction(db, transaction({ description: 'Editada' }))).resolves.toBeUndefined();
    expect(raw.prepare('SELECT description FROM transactions WHERE id = ?').get('tx-1')).toMatchObject({ description: 'Editada' });
    raw.close();
  });

  test('rechaza categoría archivada para un movimiento nuevo', async () => {
    const { db, raw } = databaseAdapter();
    await expect(upsertTransaction(db, transaction({ id: 'new', categoryId: 'personal-archived' }))).rejects.toThrow();
    raw.close();
  });

  test('rechaza mover un movimiento existente a otro libro', async () => {
    const { db, raw } = databaseAdapter();
    await upsertTransaction(db, transaction());
    await expect(upsertTransaction(db, transaction({ ledgerId: 'business', categoryId: 'business-active' }))).rejects.toThrow('otro libro');
    expect(raw.prepare('SELECT ledger_id FROM transactions WHERE id = ?').get('tx-1')).toMatchObject({ ledger_id: 'personal' });
    raw.close();
  });

  test('borrado y archivo no pueden cruzar libros', async () => {
    const { db, raw } = databaseAdapter();
    await upsertTransaction(db, transaction());
    await expect(setTransactionDeleted(db, 'business', 'tx-1', true)).rejects.toThrow('no encontrado');
    await expect(setCategoryArchived(db, 'business', 'personal-active', true)).rejects.toThrow('no encontrada');
    expect(raw.prepare('SELECT deleted_at FROM transactions WHERE id = ?').get('tx-1')).toMatchObject({ deleted_at: null });
    raw.close();
  });

  test('serializa dos escrituras concurrentes sobre la conexión cifrada compartida', async () => {
    const { db, raw } = databaseAdapter();
    await expect(Promise.all([
      upsertTransaction(db, transaction({ id: 'tx-a' })),
      upsertTransaction(db, transaction({ id: 'tx-b' })),
    ])).resolves.toHaveLength(2);
    expect(raw.prepare('SELECT COUNT(*) AS count FROM transactions').get()).toMatchObject({ count: 2 });
    raw.close();
  });

  test('serializa el sembrado si coincide con un guardado pendiente', async () => {
    const { db, raw } = databaseAdapter();
    await expect(Promise.all([
      upsertTransaction(db, transaction({ id: 'during-seed' })),
      seedInitialData(db),
    ])).resolves.toHaveLength(2);
    expect(raw.prepare("SELECT id FROM transactions WHERE id = 'during-seed'").get())
      .toMatchObject({ id: 'during-seed' });
    raw.close();
  });

  test('permite editar por upsert la misma fila recurrente sin liberar su reserva', async () => {
    const { db, raw } = databaseAdapter();
    const recurring = transaction({ id: 'recurring', recurringId: 'rule-1', recurringMonth: '2026-10' });
    await upsertTransaction(db, recurring);
    await expect(upsertTransaction(db, { ...recurring, description: 'Editada' })).resolves.toBeUndefined();
    await expect(upsertTransaction(db, { ...recurring, id: 'duplicate' })).rejects.toThrow('reservado');
    expect(raw.prepare("SELECT description FROM transactions WHERE id = 'recurring'").get())
      .toMatchObject({ description: 'Editada' });
    raw.close();
  });
});
