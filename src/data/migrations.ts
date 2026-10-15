export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const LATEST_SCHEMA_VERSION = 7;

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'core-ledgers-categories-transactions',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ledgers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id),
        flow TEXT NOT NULL CHECK (flow IN ('expense','income')),
        kind TEXT NOT NULL CHECK (kind IN ('fixed','variable')),
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        keywords_json TEXT NOT NULL DEFAULT '[]',
        is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0,1)),
        UNIQUE (ledger_id, flow, name)
      );
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id),
        flow TEXT NOT NULL CHECK (flow IN ('expense','income')),
        date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
        currency TEXT NOT NULL CHECK (currency IN ('DOP','USD')),
        amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
        fx_rate_micros INTEGER NOT NULL CHECK (fx_rate_micros > 0),
        amount_base_minor INTEGER NOT NULL CHECK (amount_base_minor >= 0),
        category_id TEXT NOT NULL REFERENCES categories(id),
        description TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL CHECK (source IN ('manual','voice','text','excel','image')),
        is_refund INTEGER NOT NULL DEFAULT 0 CHECK (is_refund IN (0,1)),
        batch_id TEXT,
        recurring_id TEXT,
        recurring_month TEXT,
        row_hash TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_transactions_ledger_date
        ON transactions (ledger_id, date) WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_transactions_category
        ON transactions (category_id) WHERE deleted_at IS NULL;
    `,
  },
  {
    version: 2,
    name: 'imports-recurring-budgets-settings',
    sql: `
      CREATE TABLE IF NOT EXISTS import_batches (
        id TEXT PRIMARY KEY,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id),
        content_hash TEXT NOT NULL,
        file_name TEXT NOT NULL,
        date_from TEXT,
        date_to TEXT,
        total_base_minor INTEGER NOT NULL CHECK (total_base_minor >= 0),
        row_count INTEGER NOT NULL CHECK (row_count >= 0),
        created_at TEXT NOT NULL,
        reverted_at TEXT,
        UNIQUE (ledger_id, content_hash)
      );
      CREATE TABLE IF NOT EXISTS import_rows (
        id TEXT PRIMARY KEY,
        batch_id TEXT NOT NULL REFERENCES import_batches(id),
        ledger_id TEXT NOT NULL REFERENCES ledgers(id),
        row_index INTEGER NOT NULL,
        row_hash TEXT NOT NULL,
        date TEXT,
        description TEXT NOT NULL DEFAULT '',
        currency TEXT NOT NULL CHECK (currency IN ('DOP','USD')),
        amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
        is_refund INTEGER NOT NULL DEFAULT 0 CHECK (is_refund IN (0,1)),
        status TEXT NOT NULL CHECK (status IN ('pending','included','excluded','reverted')),
        UNIQUE (batch_id, row_index),
        UNIQUE (ledger_id, row_hash, row_index)
      );
      CREATE INDEX IF NOT EXISTS idx_import_rows_hash ON import_rows (ledger_id, row_hash);
      CREATE TABLE IF NOT EXISTS recurring_rules (
        id TEXT PRIMARY KEY,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id),
        flow TEXT NOT NULL CHECK (flow IN ('expense','income')),
        category_id TEXT NOT NULL REFERENCES categories(id),
        currency TEXT NOT NULL CHECK (currency IN ('DOP','USD')),
        amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
        day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
        start_date TEXT NOT NULL,
        end_date TEXT,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1))
      );
      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY,
        ledger_id TEXT NOT NULL REFERENCES ledgers(id),
        category_id TEXT NOT NULL REFERENCES categories(id),
        monthly_limit_base_minor INTEGER NOT NULL CHECK (monthly_limit_base_minor >= 0),
        UNIQUE (ledger_id, category_id)
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 3,
    name: 'recurring-idempotency-and-row-linkage',
    sql: `
      CREATE UNIQUE INDEX IF NOT EXISTS idx_recurring_one_per_month
        ON transactions (recurring_id, recurring_month)
        WHERE recurring_id IS NOT NULL AND deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_transactions_row_hash
        ON transactions (ledger_id, row_hash)
        WHERE row_hash IS NOT NULL AND deleted_at IS NULL;
    `,
  },
  {
    version: 4,
    name: 'recurring-restore-safety-and-month-validation',
    sql: `
      CREATE UNIQUE INDEX IF NOT EXISTS idx_recurring_one_per_month
        ON transactions (recurring_id, recurring_month)
        WHERE recurring_id IS NOT NULL AND deleted_at IS NULL;
      CREATE TRIGGER IF NOT EXISTS trg_transactions_recurring_month_insert
      BEFORE INSERT ON transactions
      WHEN (NEW.recurring_id IS NULL) <> (NEW.recurring_month IS NULL)
        OR (NEW.recurring_month IS NOT NULL AND (
          NEW.recurring_month NOT GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
          OR substr(NEW.recurring_month, 6, 2) NOT BETWEEN '01' AND '12'
        ))
      BEGIN
        SELECT RAISE(ABORT, 'recurring_month inválido');
      END;
      CREATE TRIGGER IF NOT EXISTS trg_transactions_recurring_month_update
      BEFORE UPDATE OF recurring_id, recurring_month ON transactions
      WHEN (NEW.recurring_id IS NULL) <> (NEW.recurring_month IS NULL)
        OR (NEW.recurring_month IS NOT NULL AND (
          NEW.recurring_month NOT GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
          OR substr(NEW.recurring_month, 6, 2) NOT BETWEEN '01' AND '12'
        ))
      BEGIN
        SELECT RAISE(ABORT, 'recurring_month inválido');
      END;
      CREATE TRIGGER IF NOT EXISTS trg_transactions_recurring_reservation_insert
      BEFORE INSERT ON transactions
      WHEN NEW.recurring_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM transactions self
          WHERE self.id = NEW.id
            AND self.recurring_id = NEW.recurring_id
            AND self.recurring_month = NEW.recurring_month
        )
        AND EXISTS (
        SELECT 1 FROM transactions existing
        WHERE existing.id <> NEW.id
          AND existing.recurring_id = NEW.recurring_id
          AND existing.recurring_month = NEW.recurring_month
      )
      BEGIN
        SELECT RAISE(ABORT, 'mes recurrente ya reservado');
      END;
      CREATE TRIGGER IF NOT EXISTS trg_transactions_recurring_reservation_update
      BEFORE UPDATE OF recurring_id, recurring_month, deleted_at ON transactions
      WHEN NEW.recurring_id IS NOT NULL
        AND (
          NEW.recurring_id IS NOT OLD.recurring_id
          OR NEW.recurring_month IS NOT OLD.recurring_month
          OR (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL)
        )
        AND EXISTS (
          SELECT 1 FROM transactions existing
          WHERE existing.id <> NEW.id
            AND existing.recurring_id = NEW.recurring_id
            AND existing.recurring_month = NEW.recurring_month
        )
      BEGIN
        SELECT RAISE(ABORT, 'mes recurrente ya reservado');
      END;
    `,
  },
  {
    version: 5,
    name: 'repair-recurring-index-without-history-loss',
    sql: `
      DROP INDEX IF EXISTS idx_recurring_one_per_month;
      CREATE UNIQUE INDEX idx_recurring_one_per_month
        ON transactions (recurring_id, recurring_month)
        WHERE recurring_id IS NOT NULL AND deleted_at IS NULL;
      CREATE TRIGGER IF NOT EXISTS trg_transactions_recurring_reservation_insert
      BEFORE INSERT ON transactions
      WHEN NEW.recurring_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM transactions self
          WHERE self.id = NEW.id
            AND self.recurring_id = NEW.recurring_id
            AND self.recurring_month = NEW.recurring_month
        )
        AND EXISTS (
        SELECT 1 FROM transactions existing
        WHERE existing.id <> NEW.id
          AND existing.recurring_id = NEW.recurring_id
          AND existing.recurring_month = NEW.recurring_month
      )
      BEGIN
        SELECT RAISE(ABORT, 'mes recurrente ya reservado');
      END;
      CREATE TRIGGER IF NOT EXISTS trg_transactions_recurring_reservation_update
      BEFORE UPDATE OF recurring_id, recurring_month, deleted_at ON transactions
      WHEN NEW.recurring_id IS NOT NULL
        AND (
          NEW.recurring_id IS NOT OLD.recurring_id
          OR NEW.recurring_month IS NOT OLD.recurring_month
          OR (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL)
        )
        AND EXISTS (
          SELECT 1 FROM transactions existing
          WHERE existing.id <> NEW.id
            AND existing.recurring_id = NEW.recurring_id
            AND existing.recurring_month = NEW.recurring_month
        )
      BEGIN
        SELECT RAISE(ABORT, 'mes recurrente ya reservado');
      END;
    `,
  },
  {
    version: 6,
    name: 'repair-recurring-idempotent-upsert-trigger',
    sql: `
      DROP TRIGGER IF EXISTS trg_transactions_recurring_reservation_insert;
      DROP TRIGGER IF EXISTS trg_transactions_recurring_reservation_update;
      CREATE TRIGGER trg_transactions_recurring_reservation_insert
      BEFORE INSERT ON transactions
      WHEN NEW.recurring_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM transactions self
          WHERE self.id = NEW.id
            AND self.recurring_id = NEW.recurring_id
            AND self.recurring_month = NEW.recurring_month
        )
        AND EXISTS (
        SELECT 1 FROM transactions existing
        WHERE existing.id <> NEW.id
          AND existing.recurring_id = NEW.recurring_id
          AND existing.recurring_month = NEW.recurring_month
      )
      BEGIN
        SELECT RAISE(ABORT, 'mes recurrente ya reservado');
      END;
      CREATE TRIGGER trg_transactions_recurring_reservation_update
      BEFORE UPDATE OF recurring_id, recurring_month, deleted_at ON transactions
      WHEN NEW.recurring_id IS NOT NULL
        AND (
          NEW.recurring_id IS NOT OLD.recurring_id
          OR NEW.recurring_month IS NOT OLD.recurring_month
          OR (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL)
        )
        AND EXISTS (
          SELECT 1 FROM transactions existing
          WHERE existing.id <> NEW.id
            AND existing.recurring_id = NEW.recurring_id
            AND existing.recurring_month = NEW.recurring_month
        )
      BEGIN
        SELECT RAISE(ABORT, 'mes recurrente ya reservado');
      END;
    `,
  },
  {
    version: 7,
    name: 'allow-idempotent-upsert-with-legacy-recurring-pair',
    sql: `
      DROP TRIGGER IF EXISTS trg_transactions_recurring_reservation_insert;
      CREATE TRIGGER trg_transactions_recurring_reservation_insert
      BEFORE INSERT ON transactions
      WHEN NEW.recurring_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM transactions self
          WHERE self.id = NEW.id
            AND self.recurring_id = NEW.recurring_id
            AND self.recurring_month = NEW.recurring_month
        )
        AND EXISTS (
          SELECT 1 FROM transactions existing
          WHERE existing.id <> NEW.id
            AND existing.recurring_id = NEW.recurring_id
            AND existing.recurring_month = NEW.recurring_month
        )
      BEGIN
        SELECT RAISE(ABORT, 'mes recurrente ya reservado');
      END;
    `,
  },
];

