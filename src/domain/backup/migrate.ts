import { BackupError } from './errors';
import { SNAPSHOT_SCHEMA_VERSION, type Snapshot } from './types';

/**
 * Una migración de snapshot lleva los datos de la versión `from` a `to` (= from + 1).
 * Debe ser pura: no muta la entrada y devuelve un objeto nuevo.
 */
export interface SnapshotMigration {
  from: number;
  to: number;
  name: string;
  migrate(snapshot: Record<string, unknown>): Record<string, unknown>;
}

/**
 * Registro real de migraciones de snapshot, alineado con src/data/migrations.ts:
 * - v1 solo tenía ledgers, categories y transactions; v2 añadió importBatches,
 *   importRows, recurringRules, budgets y settings.
 * - v3 solo añadió índices (no cambia la forma de los datos).
 * - v4 a v7 solo cambian índices y triggers de la base (reserva del mes recurrente, upsert idempotente):
 *   los datos del respaldo no cambian y NINGUNA migración descarta filas ni tombstones.
 * Cuando el esquema SQL cambie la forma de los datos, añade aquí la migración
 * vN→vN+1 y sube SNAPSHOT_SCHEMA_VERSION.
 */
export const SNAPSHOT_MIGRATIONS: readonly SnapshotMigration[] = [
  {
    from: 1,
    to: 2,
    name: 'v1-a-v2-tablas-de-importacion-recurrentes-presupuestos-ajustes',
    migrate: (snapshot) => ({
      ...snapshot,
      importBatches: snapshot.importBatches ?? [],
      importRows: snapshot.importRows ?? [],
      recurringRules: snapshot.recurringRules ?? [],
      budgets: snapshot.budgets ?? [],
      settings: snapshot.settings ?? {},
      schemaVersion: 2,
    }),
  },
  {
    from: 2,
    to: 3,
    name: 'v2-a-v3-solo-indices',
    migrate: (snapshot) => ({ ...snapshot, schemaVersion: 3 }),
  },
  {
    from: 3,
    to: 4,
    name: 'v3-a-v4-reserva-de-mes-recurrente-sin-perdida-de-historial',
    // Nunca se descartan filas: un borrado lógico y una fila viva con la misma regla/mes son un estado
    // legado válido que la base de datos conserva (el índice único solo cubre filas vivas).
    migrate: (snapshot) => ({ ...snapshot, schemaVersion: 4 }),
  },
  {
    // v5 solo repara el índice parcial en la base de datos y reserva el mes por trigger (incluye borrados);
    // la forma de los datos del respaldo no cambia.
    from: 4,
    to: 5,
    name: 'v4-a-v5-reparacion-indice-recurrente-sin-cambio-de-datos',
    migrate: (snapshot) => ({ ...snapshot, schemaVersion: 5 }),
  },
  {
    // v6 repara el trigger de upsert idempotente en la base de datos; los datos del respaldo no cambian.
    from: 5,
    to: 6,
    name: 'v5-a-v6-reparacion-trigger-upsert-sin-cambio-de-datos',
    migrate: (snapshot) => ({ ...snapshot, schemaVersion: 6 }),
  },
  {
    // v7 permite el upsert idempotente con una pareja recurrente legada; los datos no cambian.
    from: 6,
    to: 7,
    name: 'v6-a-v7-upsert-idempotente-pareja-legada-sin-cambio-de-datos',
    migrate: (snapshot) => ({ ...snapshot, schemaVersion: 7 }),
  },
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Lleva una snapshot de cualquier versión anterior a `target`.
 * - Versión mayor que `target`: FUTURE_SCHEMA_VERSION (única que se rechaza por versión).
 * - Versión inválida o ausente: SNAPSHOT_INVALID.
 * - Falta un escalón en el registro o una migración lanza: MIGRATION_FAILED.
 * No valida el contenido; usa validateSnapshot/assertValidSnapshot después.
 * No muta la entrada.
 */
export function migrateSnapshot(
  snapshot: unknown,
  registry: readonly SnapshotMigration[] = SNAPSHOT_MIGRATIONS,
  target: number = SNAPSHOT_SCHEMA_VERSION,
): Snapshot {
  if (!isPlainObject(snapshot)) throw new BackupError('SNAPSHOT_INVALID');
  const version = snapshot.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new BackupError('SNAPSHOT_INVALID');
  }
  if (version > target) {
    throw new BackupError('FUTURE_SCHEMA_VERSION', { found: version, supported: target });
  }
  let current: Record<string, unknown> = snapshot;
  let currentVersion = version;
  while (currentVersion < target) {
    const step = registry.find((item) => item.from === currentVersion);
    if (!step || step.to !== currentVersion + 1) throw new BackupError('MIGRATION_FAILED');
    try {
      const next = step.migrate(current);
      if (!isPlainObject(next)) throw new Error('migración inválida');
      current = { ...next, schemaVersion: step.to };
    } catch {
      throw new BackupError('MIGRATION_FAILED');
    }
    currentVersion = step.to;
  }
  // Copia independiente: el llamador nunca comparte referencias con la entrada.
  return JSON.parse(JSON.stringify(current)) as Snapshot;
}
