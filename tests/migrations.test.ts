import { DatabaseSync } from 'node:sqlite';

import { MIGRATIONS } from '../src/data/migrations';

function migratedDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const migration of MIGRATIONS) db.exec(migration.sql);
  db.prepare('INSERT INTO ledgers (id, name, created_at) VALUES (?, ?, ?)').run('personal', 'Personal', '2026-10-15T00:00:00Z');
  db.prepare(`INSERT INTO categories
    (id, ledger_id, flow, kind, name, icon, color, keywords_json, is_archived)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`)
    .run('food', 'personal', 'expense', 'variable', 'Comida', '🍔', '#EA580C', '[]');
  return db;
}

describe('migraciones SQLite reales', () => {
  test('las siete migraciones se ejecutan en orden sobre SQLite', () => {
    const db = migratedDatabase();
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>;
    expect(tables.map((row) => row.name)).toEqual(expect.arrayContaining([
      'ledgers', 'categories', 'transactions', 'import_batches', 'import_rows',
      'recurring_rules', 'budgets', 'settings',
    ]));
    db.close();
  });

  test('rechaza montos negativos en la base', () => {
    const db = migratedDatabase();
    expect(() => db.prepare(`INSERT INTO transactions
      (id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
       amount_base_minor, category_id, description, source, is_refund, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'manual', 0, ?, ?)`)
      .run('bad', 'personal', 'expense', '2026-10-15', 'DOP', -1, 1_000_000, 1, 'food', 'now', 'now'))
      .toThrow();
    db.close();
  });

  test('impide dos movimientos de una regla en el mismo mes', () => {
    const db = migratedDatabase();
    const insert = db.prepare(`INSERT INTO transactions
      (id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
       amount_base_minor, category_id, description, source, is_refund,
       recurring_id, recurring_month, created_at, updated_at)
      VALUES (?, 'personal', 'expense', ?, 'DOP', 100, 1000000, 100,
       'food', '', 'manual', 0, 'rule-1', '2026-10', 'now', 'now')`);
    insert.run('one', '2026-10-01');
    expect(() => insert.run('two', '2026-10-02')).toThrow();
    db.close();
  });

  test('un movimiento recurrente borrado sigue reservando su mes y puede restaurarse', () => {
    const db = migratedDatabase();
    const insert = db.prepare(`INSERT INTO transactions
      (id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
       amount_base_minor, category_id, description, source, is_refund,
       recurring_id, recurring_month, created_at, updated_at, deleted_at)
      VALUES (?, 'personal', 'expense', '2026-10-01', 'DOP', 100, 1000000, 100,
       'food', '', 'manual', 0, 'rule-1', '2026-10', 'now', 'now', ?)`);
    insert.run('one', 'deleted');
    expect(() => insert.run('two', null)).toThrow();
    expect(() => db.prepare('UPDATE transactions SET deleted_at = NULL WHERE id = ?').run('one')).not.toThrow();
    db.close();
  });

  test('migra desde v3 sin borrar el historial duplicado permitido anteriormente', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    for (const migration of MIGRATIONS.slice(0, 3)) db.exec(migration.sql);
    db.prepare('INSERT INTO ledgers (id, name, created_at) VALUES (?, ?, ?)')
      .run('personal', 'Personal', '2026-10-15T00:00:00Z');
    db.prepare(`INSERT INTO categories
      (id, ledger_id, flow, kind, name, icon, color, keywords_json, is_archived)
      VALUES ('food', 'personal', 'expense', 'variable', 'Comida', 'x', '#EA580C', '[]', 0)`).run();
    const insert = db.prepare(`INSERT INTO transactions
      (id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
       amount_base_minor, category_id, description, source, is_refund,
       recurring_id, recurring_month, created_at, updated_at, deleted_at)
      VALUES (?, 'personal', 'expense', '2026-10-01', 'DOP', 100, 1000000, 100,
       'food', '', 'manual', 0, 'rule-legacy', '2026-10', 'now', 'now', ?)`);
    insert.run('deleted-legacy', 'deleted');
    insert.run('active-legacy', null);

    expect(() => db.exec(MIGRATIONS[3]!.sql)).not.toThrow();
    expect(() => db.exec(MIGRATIONS[4]!.sql)).not.toThrow();
    const rows = db.prepare("SELECT id FROM transactions WHERE recurring_id = 'rule-legacy'").all();
    expect(rows).toHaveLength(2);
    expect(() => insert.run('third', null)).toThrow();
    expect(() => db.prepare("UPDATE transactions SET deleted_at = NULL WHERE id = 'deleted-legacy'").run()).toThrow();
    db.close();
  });

  test('v6 repara el trigger antiguo y permite upsert del mismo recurrente', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    for (const migration of MIGRATIONS.slice(0, 5)) db.exec(migration.sql);
    db.prepare('INSERT INTO ledgers (id, name, created_at) VALUES (?, ?, ?)')
      .run('personal', 'Personal', 'now');
    db.prepare(`INSERT INTO categories
      (id, ledger_id, flow, kind, name, icon, color, keywords_json, is_archived)
      VALUES ('food', 'personal', 'expense', 'variable', 'Comida', 'x', '#EA580C', '[]', 0)`).run();
    db.exec('DROP TRIGGER trg_transactions_recurring_reservation_insert');
    db.exec(`CREATE TRIGGER trg_transactions_recurring_reservation_insert
      BEFORE INSERT ON transactions
      WHEN NEW.recurring_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM transactions existing
        WHERE existing.recurring_id = NEW.recurring_id
          AND existing.recurring_month = NEW.recurring_month
      )
      BEGIN SELECT RAISE(ABORT, 'mes recurrente ya reservado'); END;`);
    const upsert = db.prepare(`INSERT INTO transactions
      (id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
       amount_base_minor, category_id, description, source, is_refund,
       recurring_id, recurring_month, created_at, updated_at)
      VALUES ('same', 'personal', 'expense', '2026-10-01', 'DOP', 100, 1000000, 100,
       'food', ?, 'manual', 0, 'rule-1', '2026-10', 'now', 'now')
      ON CONFLICT(id) DO UPDATE SET description=excluded.description`);
    upsert.run('antes');
    expect(() => upsert.run('bloqueado')).toThrow();

    db.exec(MIGRATIONS[5]!.sql);

    expect(() => upsert.run('después')).not.toThrow();
    expect(db.prepare("SELECT description FROM transactions WHERE id = 'same'").get())
      .toMatchObject({ description: 'después' });
    db.close();
  });

  test('v7 permite editar el activo de una pareja legada sin borrar historial', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    for (const migration of MIGRATIONS.slice(0, 3)) db.exec(migration.sql);
    db.exec("INSERT INTO ledgers VALUES ('personal', 'Personal', 'now')");
    db.exec(`INSERT INTO categories
      (id, ledger_id, flow, kind, name, icon, color, keywords_json, is_archived)
      VALUES ('food', 'personal', 'expense', 'variable', 'Comida', 'x', '#EA580C', '[]', 0)`);
    const insert = db.prepare(`INSERT INTO transactions
      (id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
       amount_base_minor, category_id, description, source, is_refund,
       recurring_id, recurring_month, created_at, updated_at, deleted_at)
      VALUES (?, 'personal', 'expense', '2026-10-01', 'DOP', 100, 1000000, 100,
       'food', ?, 'manual', 0, 'rule-legacy', '2026-10', 'now', 'now', ?)`);
    insert.run('deleted-legacy', 'borrada', 'deleted');
    insert.run('active-legacy', 'activa', null);
    for (const migration of MIGRATIONS.slice(3, 6)) db.exec(migration.sql);
    db.exec('DROP TRIGGER trg_transactions_recurring_reservation_insert');
    db.exec(`CREATE TRIGGER trg_transactions_recurring_reservation_insert
      BEFORE INSERT ON transactions
      WHEN NEW.recurring_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM transactions existing
        WHERE existing.id <> NEW.id
          AND existing.recurring_id = NEW.recurring_id
          AND existing.recurring_month = NEW.recurring_month
      )
      BEGIN SELECT RAISE(ABORT, 'mes recurrente ya reservado'); END;`);
    const upsert = db.prepare(`INSERT INTO transactions
      (id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
       amount_base_minor, category_id, description, source, is_refund,
       recurring_id, recurring_month, created_at, updated_at)
      VALUES ('active-legacy', 'personal', 'expense', '2026-10-01', 'DOP', 100, 1000000, 100,
       'food', ?, 'manual', 0, 'rule-legacy', '2026-10', 'now', 'now')
      ON CONFLICT(id) DO UPDATE SET description=excluded.description`);
    expect(() => upsert.run('bloqueada')).toThrow();

    db.exec(MIGRATIONS[6]!.sql);

    expect(() => upsert.run('editada')).not.toThrow();
    expect(() => insert.run('third', 'tercera', null)).toThrow();
    expect(() => db.prepare("UPDATE transactions SET deleted_at = NULL WHERE id = 'deleted-legacy'").run()).toThrow();
    expect(db.prepare("SELECT id, description, deleted_at FROM transactions WHERE recurring_id = 'rule-legacy'").all())
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ id: 'active-legacy', description: 'editada', deleted_at: null }),
        expect.objectContaining({ id: 'deleted-legacy', description: 'borrada', deleted_at: 'deleted' }),
      ]));
    db.close();
  });

  test.each(['2026-00', '2026-13', '2026-1', 'octubre'])('rechaza recurring_month inválido %s', (month) => {
    const db = migratedDatabase();
    expect(() => db.prepare(`INSERT INTO transactions
      (id, ledger_id, flow, date, currency, amount_minor, fx_rate_micros,
       amount_base_minor, category_id, description, source, is_refund,
       recurring_id, recurring_month, created_at, updated_at)
      VALUES ('bad-month', 'personal', 'expense', '2026-10-01', 'DOP', 100, 1000000, 100,
       'food', '', 'manual', 0, 'rule-1', ?, 'now', 'now')`).run(month)).toThrow();
    db.close();
  });
});
