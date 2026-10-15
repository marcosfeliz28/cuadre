import type { SQLiteDatabase } from 'expo-sqlite';

let writeQueue: Promise<void> = Promise.resolve();

export function serializeDatabaseWrite<T>(task: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(() => task(), () => task());
  writeQueue = result.then(() => undefined, () => undefined);
  return result;
}

export function withSerializedTransaction(
  db: SQLiteDatabase,
  task: () => Promise<void>,
): Promise<void> {
  return serializeDatabaseWrite(() => db.withTransactionAsync(task));
}
