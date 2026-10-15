import { readAppSettings, writeAppSettings } from '../src/data/futureRepositories';

describe('ajustes y versión del esquema', () => {
  test('lee la versión aplicada desde schema_migrations y no desde settings', async () => {
    const db = {
      getFirstAsync: jest.fn(async (sql: string) => {
        if (sql.includes('MAX(version)')) return { version: 7 };
        if (sql.includes('FROM settings')) return undefined;
        return undefined;
      }),
    };

    const settings = await readAppSettings(db as never);
    expect(settings.schemaVersion).toBe(7);
    expect(db.getFirstAsync).toHaveBeenCalledWith(expect.stringContaining('schema_migrations'));
  });

  test('no escribe una versión paralela en settings', async () => {
    const db = {
      withTransactionAsync: jest.fn(async (task: () => Promise<void>) => task()),
      runAsync: jest.fn().mockResolvedValue({ changes: 1 }),
    };

    await writeAppSettings(db as never, {
      baseCurrency: 'DOP', locale: 'es-DO', lockEnabled: false,
      aiConsent: false, schemaVersion: 7,
    });

    const keys = db.runAsync.mock.calls.map((call) => call[1]);
    expect(keys).not.toContain('schemaVersion');
  });
});
