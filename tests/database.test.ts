const mockGetItemAsync = jest.fn();
const mockSetItemAsync = jest.fn();
const mockGetRandomBytesAsync = jest.fn();
const mockOpenDatabaseAsync = jest.fn();

jest.mock('expo-secure-store', () => ({
  getItemAsync: mockGetItemAsync,
  setItemAsync: mockSetItemAsync,
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
}));
jest.mock('expo-crypto', () => ({ getRandomBytesAsync: mockGetRandomBytesAsync }));
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: mockOpenDatabaseAsync }));

function fakeDatabase(getFirstAsync: jest.Mock) {
  return {
    execAsync: jest.fn().mockResolvedValue(undefined),
    getFirstAsync,
    runAsync: jest.fn().mockResolvedValue({ changes: 1 }),
    withTransactionAsync: jest.fn(),
    closeAsync: jest.fn().mockResolvedValue(undefined),
  };
}

describe('apertura segura de la base', () => {
  beforeEach(() => {
    jest.resetModules();
    mockGetItemAsync.mockReset();
    mockSetItemAsync.mockReset().mockResolvedValue(undefined);
    mockGetRandomBytesAsync.mockReset().mockResolvedValue(new Uint8Array(32).fill(10));
    mockOpenDatabaseAsync.mockReset();
  });

  test('no guarda una clave nueva si una base existente no abre con ella y permite reintentar', async () => {
    mockGetItemAsync.mockResolvedValue(null);
    const first = fakeDatabase(jest.fn(async (sql: string) => {
      if (sql.includes('cipher_version')) return { cipher_version: '4.6.1' };
      throw new Error('file is not a database');
    }));
    const second = fakeDatabase(jest.fn(async (sql: string) => {
      if (sql.includes('cipher_version')) return { cipher_version: '4.6.1' };
      throw new Error('file is not a database');
    }));
    mockOpenDatabaseAsync.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const { getDatabase } = require('../src/data/database') as typeof import('../src/data/database');

    await expect(getDatabase()).rejects.toThrow('falta su clave local');
    await expect(getDatabase()).rejects.toThrow('falta su clave local');
    expect(mockOpenDatabaseAsync).toHaveBeenCalledTimes(2);
    expect(mockSetItemAsync).not.toHaveBeenCalled();
    expect(first.closeAsync).toHaveBeenCalled();
  });

  test('rechaza una clave almacenada con formato inválido antes de abrir SQLite', async () => {
    mockGetItemAsync.mockResolvedValue('clave-invalida');
    const { getDatabase } = require('../src/data/database') as typeof import('../src/data/database');
    await expect(getDatabase()).rejects.toThrow('formato inválido');
    expect(mockOpenDatabaseAsync).not.toHaveBeenCalled();
  });

  test('persiste una clave nueva solo después de validar la base', async () => {
    mockGetItemAsync.mockResolvedValue(null);
    const db = fakeDatabase(jest.fn(async (sql: string) => {
      if (sql.includes('cipher_version')) return { cipher_version: '4.6.1' };
      if (sql.includes('sqlite_master')) return { count: 0 };
      if (sql.includes('MAX(version)')) return { version: 6 };
      return null;
    }));
    mockOpenDatabaseAsync.mockResolvedValue(db);
    const { getDatabase } = require('../src/data/database') as typeof import('../src/data/database');
    await expect(getDatabase()).resolves.toBe(db);
    expect(mockSetItemAsync).toHaveBeenCalledWith(
      'cuadre.database.key.v1',
      '0a'.repeat(32),
      { keychainAccessible: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY' },
    );
  });

  test('ejecuta migraciones en la misma conexión que recibió la clave', async () => {
    mockGetItemAsync.mockResolvedValue('0a'.repeat(32));
    const db = fakeDatabase(jest.fn(async (sql: string) => {
      if (sql.includes('cipher_version')) return { cipher_version: '4.6.1' };
      if (sql.includes('sqlite_master')) return { count: 0 };
      if (sql.includes('MAX(version)')) return { version: 0 };
      return null;
    }));
    db.withTransactionAsync.mockImplementation(async (task: () => Promise<void>) => task());
    mockOpenDatabaseAsync.mockResolvedValue(db);
    const { getDatabase } = require('../src/data/database') as typeof import('../src/data/database');

    await expect(getDatabase()).resolves.toBe(db);
    expect(db.withTransactionAsync).toHaveBeenCalledTimes(6);
    expect(db.execAsync).toHaveBeenCalledWith(expect.stringContaining('CREATE TABLE IF NOT EXISTS ledgers'));
  });
});
