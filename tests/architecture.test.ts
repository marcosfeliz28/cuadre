import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { can, canReadLedger } from '../src/domain/entitlements';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from '../src/data/migrations';

describe('arquitectura', () => {
  test('esquema actual es v7', () => expect(LATEST_SCHEMA_VERSION).toBe(7));
  test('migraciones están ordenadas', () => expect(MIGRATIONS.map((item) => item.version)).toEqual([1, 2, 3, 4, 5, 6, 7]));
  test('crea libros', () => expect(MIGRATIONS[0]?.sql).toContain('CREATE TABLE IF NOT EXISTS ledgers'));
  test('crea transacciones con checks monetarios', () => expect(MIGRATIONS[0]?.sql).toContain('amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0)'));
  test('crea ImportRow', () => expect(MIGRATIONS[1]?.sql).toContain('CREATE TABLE IF NOT EXISTS import_rows'));
  test('protege recurrentes por mes incluso borrados', () => {
    expect(MIGRATIONS[3]?.sql).toContain('idx_recurring_one_per_month');
    expect(MIGRATIONS[3]?.sql).toContain('trg_transactions_recurring_reservation_insert');
  });
  test('el historial de cualquier libro siempre se puede leer', () => expect(canReadLedger()).toBe(true));
  test('free incluye respaldo', () => expect(can('FREE', 'backup')).toBe(true));
  test('free no incluye negocio', () => expect(can('FREE', 'businessLedger')).toBe(false));
  test('free no incluye OCR', () => expect(can('FREE', 'receiptOcr')).toBe(false));
  test('pro incluye negocio', () => expect(can('PRO', 'businessLedger')).toBe(true));
  test('pro incluye importación', () => expect(can('PRO', 'spreadsheetImport')).toBe(true));
  test('pro incluye IA futura', () => expect(can('PRO', 'cloudAi')).toBe(true));
  test('el formulario delega el formateo monetario a money.ts', () => {
    const source = readFileSync(join(process.cwd(), 'src/features/transactions/TransactionModal.tsx'), 'utf8');
    expect(source).toContain('formatMinorForInput(initial.amountMinor)');
    expect(source).not.toContain('.toFixed(');
  });
});

