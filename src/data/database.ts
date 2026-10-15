import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './migrations';
import { withSerializedTransaction } from './writeQueue';

const DATABASE_NAME = 'cuadre.db';
const DATABASE_KEY_NAME = 'cuadre.database.key.v1';

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;

interface DatabaseKey {
  value: string;
  mustPersist: boolean;
}

async function databaseKey(): Promise<DatabaseKey> {
  const existing = await SecureStore.getItemAsync(DATABASE_KEY_NAME);
  if (existing) {
    if (!/^[0-9a-f]{64}$/.test(existing)) {
      throw new Error('La clave local de Cuadre tiene un formato inválido. No se modificó la base de datos.');
    }
    return { value: existing, mustPersist: false };
  }
  const bytes = await Crypto.getRandomBytesAsync(32);
  const generated = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
  return { value: generated, mustPersist: true };
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
  const row = await db.getFirstAsync<{ version: number | null }>(
    'SELECT MAX(version) AS version FROM schema_migrations',
  );
  const current = row?.version ?? 0;
  if (current > LATEST_SCHEMA_VERSION) {
    throw new Error(`La base usa el esquema ${current}, superior al compatible ${LATEST_SCHEMA_VERSION}`);
  }
  for (const migration of MIGRATIONS.filter((item) => item.version > current)) {
    // SQLCipher keys are connection-local. Keep migrations on the already-keyed
    // connection instead of opening Expo SQLite's separate exclusive connection.
    await withSerializedTransaction(db, async () => {
      await db.execAsync(migration.sql);
      await db.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        migration.version,
        migration.name,
        new Date().toISOString(),
      );
    });
  }
}

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  const key = await databaseKey();
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  let keyValidated = false;
  try {
    await db.execAsync(`PRAGMA key = '${key.value}';`);
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version;');
    if (!cipher?.cipher_version) {
      throw new Error('SQLCipher no está disponible. Usa un build nativo compatible de Cuadre.');
    }
    await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    // This query validates the key for an existing database. A wrong generated key
    // fails here, before SecureStore can replace the missing original key.
    await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM sqlite_master;');
    keyValidated = true;
    if (key.mustPersist) {
      await SecureStore.setItemAsync(DATABASE_KEY_NAME, key.value, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    }
    await migrate(db);
    return db;
  } catch (error) {
    await db.closeAsync();
    if (key.mustPersist && !keyValidated) {
      throw new Error('Existe una base de Cuadre, pero falta su clave local. No se sobrescribió ni modificó; restaura la clave o reinicia los datos de forma explícita.');
    }
    throw error;
  }
}

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  databasePromise ??= openDatabase().catch((error) => {
    databasePromise = undefined;
    throw error;
  });
  return databasePromise;
}

