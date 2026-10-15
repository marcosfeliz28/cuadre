import { assertAccountingDate } from '../src/domain/date';
import { createCipheriv, createDecipheriv, pbkdf2, randomBytes } from 'node:crypto';

import { LATEST_SCHEMA_VERSION } from '../src/data/migrations';
import { convertToBaseMinor } from '../src/domain/money';
import type { Category, ImportBatch, ImportRow, Ledger, RecurringRule, Transaction } from '../src/domain/types';
import {
  BackupError,
  DEFAULT_PBKDF2_ITERATIONS,
  SNAPSHOT_MIGRATIONS,
  SNAPSHOT_SCHEMA_VERSION,
  applyRestorePlan,
  assertValidSnapshot,
  createBackup,
  migrateSnapshot,
  peekBackupHeader,
  planRestore,
  previewSnapshot,
  readBackup,
  validateSnapshot,
  type CryptoPort,
  type Snapshot,
  type SnapshotMigration,
} from '../src/domain/backup';

// ---------------------------------------------------------------------------
// Puerto de cifrado de PRUEBA con el `crypto` de Node (nunca dentro del módulo).
// ---------------------------------------------------------------------------
function makePort(overrides: Partial<CryptoPort> = {}): CryptoPort {
  return {
    kdfName: 'PBKDF2-HMAC-SHA256',
    cipherName: 'AES-256-GCM',
    randomBytes: async (length) => new Uint8Array(randomBytes(length)),
    deriveKey: ({ password, salt, iterations, keyLength }) =>
      new Promise((resolve, reject) => {
        pbkdf2(Buffer.from(password, 'utf8'), salt, iterations, keyLength, 'sha256', (error, key) =>
          error ? reject(error) : resolve(new Uint8Array(key)),
        );
      }),
    encrypt: async ({ key, iv, aad, plaintext }) => {
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      cipher.setAAD(aad);
      const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      return new Uint8Array(Buffer.concat([body, cipher.getAuthTag()]));
    },
    decrypt: async ({ key, iv, aad, ciphertext }) => {
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAAD(aad);
      decipher.setAuthTag(Buffer.from(ciphertext.slice(ciphertext.length - 16)));
      const body = Buffer.from(ciphertext.slice(0, ciphertext.length - 16));
      return new Uint8Array(Buffer.concat([decipher.update(body), decipher.final()]));
    },
    toBase64: (bytes) => Buffer.from(bytes).toString('base64'),
    fromBase64: (text) => new Uint8Array(Buffer.from(text, 'base64')),
    ...overrides,
  };
}

const port = makePort();
const FAST = { kdfIterations: 1000 };
const NOW = '2026-10-15T12:00:00.000Z';
const T0 = '2026-10-01T10:00:00.000Z';
const T1 = '2026-10-02T10:00:00.000Z';
const T2 = '2026-10-03T10:00:00.000Z';

// ---------------------------------------------------------------------------
// Constructores de datos
// ---------------------------------------------------------------------------
const ledger = (id: string, name: string): Ledger => ({ id, name, createdAt: T0 });

function category(id: string, ledgerId: string, flow: 'expense' | 'income', name: string): Category {
  return { id, ledgerId, flow, kind: 'variable', name, icon: 'x', color: '#000000', keywords: ['a', 'b'], isArchived: false };
}

function tx(id: string, over: Partial<Transaction> = {}): Transaction {
  return {
    id,
    ledgerId: 'personal',
    flow: 'expense',
    date: '2026-10-01',
    currency: 'DOP',
    amountMinor: 10000,
    fxRateMicros: 1_000_000,
    amountBaseMinor: 10000,
    categoryId: 'p-food',
    description: 'Supermercado Nacional',
    source: 'manual',
    isRefund: false,
    createdAt: T0,
    updatedAt: T0,
    ...over,
  };
}

function baseSnapshot(over: Partial<Snapshot> = {}): Snapshot {
  return {
    schemaVersion: 7,
    ledgers: [ledger('personal', 'Personal'), ledger('business', 'Negocio')],
    categories: [
      category('p-food', 'personal', 'expense', 'Comida'),
      category('p-salary', 'personal', 'income', 'Salario'),
      category('b-sales', 'business', 'income', 'Ventas'),
      category('b-supplies', 'business', 'expense', 'Proveedores'),
    ],
    transactions: [],
    importBatches: [],
    importRows: [],
    recurringRules: [],
    budgets: [],
    settings: { baseCurrency: 'DOP', locale: 'es-DO' },
    ...over,
  };
}

const businessTx = (id: string, over: Partial<Transaction> = {}): Transaction =>
  tx(id, { ledgerId: 'business', flow: 'income', categoryId: 'b-sales', ...over });

function batch(id: string, contentHash: string, ledgerId = 'personal'): ImportBatch {
  return { id, ledgerId, contentHash, fileName: 'estado.xlsx', totalBaseMinor: 0, rowCount: 1, createdAt: T0 };
}

function importRow(id: string, batchId: string, rowIndex: number, rowHash: string): ImportRow {
  return {
    id, batchId, ledgerId: 'personal', rowIndex, rowHash, description: 'fila', currency: 'DOP',
    amountMinor: 500, isRefund: false, status: 'included',
  };
}

function rule(id: string, categoryId = 'p-food', amountMinor = 250000): RecurringRule {
  return {
    id, ledgerId: 'personal', flow: 'expense', categoryId, currency: 'DOP', amountMinor,
    dayOfMonth: 5, startDate: '2026-01-05', isActive: true,
  };
}

async function failure(promise: Promise<unknown>): Promise<BackupError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(BackupError);
    return error as BackupError;
  }
  throw new Error('Se esperaba un rechazo');
}

function thrown(fn: () => unknown): BackupError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(BackupError);
    return error as BackupError;
  }
  throw new Error('Se esperaba una excepción');
}

function tamperEnvelope(fileText: string, change: (envelope: any) => void): string {
  const envelope = JSON.parse(fileText);
  change(envelope);
  return JSON.stringify(envelope);
}

/** Fabrica un archivo válido con contenido arbitrario (para versiones antiguas o datos inválidos). */
async function forgeBackup(
  plain: unknown,
  opts: { headerSchema: number; password?: string; plaintextOverride?: string } = { headerSchema: 7 },
): Promise<string> {
  const password = opts.password ?? 'clave-segura-1';
  const iterations = 1000;
  const salt = new Uint8Array(randomBytes(16));
  const iv = new Uint8Array(randomBytes(12));
  const header = {
    format: 'cuadre-backup',
    formatVersion: 1,
    schemaVersion: opts.headerSchema,
    kdf: { name: 'PBKDF2-HMAC-SHA256', iterations, salt: port.toBase64(salt) },
    cipher: { name: 'AES-256-GCM', iv: port.toBase64(iv) },
    createdAt: NOW,
  };
  const aad = new TextEncoder().encode(
    JSON.stringify([
      header.format, header.formatVersion, header.schemaVersion, header.kdf.name, iterations,
      header.kdf.salt, header.cipher.name, header.cipher.iv, header.createdAt,
    ]),
  );
  const key = await port.deriveKey({ password, salt, iterations, keyLength: 32 });
  const text = opts.plaintextOverride ?? JSON.stringify(plain);
  const sealed = await port.encrypt({ key, iv, aad, plaintext: new TextEncoder().encode(text) });
  return JSON.stringify({ ...header, data: port.toBase64(sealed) });
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

const PASSWORD = 'clave-segura-1';

function sampleSnapshot(): Snapshot {
  return baseSnapshot({
    transactions: [
      tx('t1', { amountMinor: 150000, amountBaseMinor: 150000, date: '2026-09-30' }),
      // 25.50 USD x 59.123456 = 1507.648128 -> 150765 centavos (mitad hacia arriba)
      tx('t2', { currency: 'USD', amountMinor: 2550, fxRateMicros: 59_123_456, amountBaseMinor: 150765, date: '2026-10-05' }),
      businessTx('t3', { currency: 'USD', amountMinor: 100000, fxRateMicros: 60_000_000, amountBaseMinor: 6_000_000, date: '2026-10-10' }),
      tx('t4', { deletedAt: T1, updatedAt: T1, date: '2026-08-01' }),
    ],
    importBatches: [batch('b1', 'hash-1')],
    importRows: [importRow('r1', 'b1', 0, 'rh-1')],
    recurringRules: [rule('rule1')],
    budgets: [{ id: 'bud1', ledgerId: 'personal', categoryId: 'p-food', monthlyLimitBaseMinor: 5_000_000 }],
  });
}

// ===========================================================================
describe('puerto de prueba y constantes', () => {
  test('PBKDF2-HMAC-SHA256 del puerto de prueba coincide con el vector conocido (c=1, 32 bytes)', async () => {
    const key = await port.deriveKey({ password: 'password', salt: new TextEncoder().encode('salt'), iterations: 1, keyLength: 32 });
    expect(Buffer.from(key).toString('hex')).toBe('120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b');
  });

  test('la versión de snapshot coincide con el esquema SQL actual', () => {
    expect(SNAPSHOT_SCHEMA_VERSION).toBe(LATEST_SCHEMA_VERSION);
    expect(SNAPSHOT_SCHEMA_VERSION).toBe(7);
  });

  test('iteraciones por defecto recomendadas: 600000', () => {
    expect(DEFAULT_PBKDF2_ITERATIONS).toBe(600_000);
  });
});

describe('createBackup / readBackup', () => {
  test('ida y vuelta con igualdad exacta al centavo', async () => {
    const original = sampleSnapshot();
    const file = await createBackup(original, PASSWORD, port, NOW, FAST);
    const result = await readBackup(file, PASSWORD, port);
    expect(result.snapshot).toEqual(original);
    const byId = new Map(result.snapshot.transactions.map((t) => [t.id, t]));
    expect(byId.get('t1')?.amountBaseMinor).toBe(150000);
    expect(byId.get('t2')?.amountBaseMinor).toBe(150765);
    expect(byId.get('t3')?.amountBaseMinor).toBe(6_000_000);
    expect(result.createdAt).toBe(NOW);
    expect(result.originalSchemaVersion).toBe(7);
  });

  test('el sobre tiene los campos esperados y el formato versionado', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const envelope = JSON.parse(file);
    expect(envelope.format).toBe('cuadre-backup');
    expect(envelope.formatVersion).toBe(1);
    expect(envelope.schemaVersion).toBe(7);
    expect(envelope.kdf.name).toBe('PBKDF2-HMAC-SHA256');
    expect(envelope.kdf.iterations).toBe(1000);
    expect(Buffer.from(envelope.kdf.salt, 'base64')).toHaveLength(16);
    expect(envelope.cipher.name).toBe('AES-256-GCM');
    expect(Buffer.from(envelope.cipher.iv, 'base64')).toHaveLength(12);
    expect(envelope.createdAt).toBe(NOW);
    expect(typeof envelope.data).toBe('string');
  });

  test('la cabecera es legible sin contraseña', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    expect(peekBackupHeader(file)).toEqual({ formatVersion: 1, schemaVersion: 7, createdAt: NOW });
  });

  test('el archivo no contiene datos del usuario en claro', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    expect(file).not.toContain('Supermercado');
    expect(file).not.toContain('Comida');
    expect(file).not.toContain('150765');
    expect(file).not.toContain(PASSWORD);
  });

  test('dos respaldos iguales difieren (sal e IV aleatorios)', async () => {
    const a = JSON.parse(await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST));
    const b = JSON.parse(await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST));
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
    expect(a.cipher.iv).not.toBe(b.cipher.iv);
    expect(a.data).not.toBe(b.data);
  });

  test('usa 600000 iteraciones por defecto y las lee del archivo', async () => {
    const original = baseSnapshot();
    const file = await createBackup(original, PASSWORD, port, NOW);
    expect(JSON.parse(file).kdf.iterations).toBe(600_000);
    expect((await readBackup(file, PASSWORD, port)).snapshot).toEqual(original);
  });

  test('el puerto puede sugerir sus propias iteraciones', async () => {
    const custom = makePort({ defaultIterations: 2000 });
    const file = await createBackup(baseSnapshot(), PASSWORD, custom, NOW);
    expect(JSON.parse(file).kdf.iterations).toBe(2000);
  });

  test('contraseña incorrecta', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const error = await failure(readBackup(file, 'otra-clave', port));
    expect(error.code).toBe('WRONG_PASSWORD_OR_TAMPERED');
    expect(error.message).toContain('contraseña');
    expect(error.message).not.toContain('otra-clave');
  });

  test('ciphertext alterado se detecta con el mismo error que la contraseña incorrecta', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const tampered = tamperEnvelope(file, (e) => {
      const bytes = Buffer.from(e.data, 'base64');
      bytes[0] = (bytes[0] ?? 0) ^ 0x01;
      e.data = bytes.toString('base64');
    });
    const wrong = await failure(readBackup(file, 'otra-clave', port));
    const altered = await failure(readBackup(tampered, PASSWORD, port));
    expect(altered.code).toBe('WRONG_PASSWORD_OR_TAMPERED');
    expect(altered.message).toBe(wrong.message);
  });

  test('etiqueta GCM alterada (último byte)', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const tampered = tamperEnvelope(file, (e) => {
      const bytes = Buffer.from(e.data, 'base64');
      const last = bytes.length - 1;
      bytes[last] = (bytes[last] ?? 0) ^ 0xff;
      e.data = bytes.toString('base64');
    });
    expect((await failure(readBackup(tampered, PASSWORD, port))).code).toBe('WRONG_PASSWORD_OR_TAMPERED');
  });

  test('IV alterado', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const tampered = tamperEnvelope(file, (e) => {
      const iv = Buffer.from(e.cipher.iv, 'base64');
      iv[0] = (iv[0] ?? 0) ^ 0x01;
      e.cipher.iv = iv.toString('base64');
    });
    expect((await failure(readBackup(tampered, PASSWORD, port))).code).toBe('WRONG_PASSWORD_OR_TAMPERED');
  });

  test('la cabecera está autenticada: cambiar createdAt, iteraciones o schemaVersion invalida el archivo', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const changes: Array<(e: any) => void> = [
      (e) => { e.createdAt = '2026-10-16T12:00:00.000Z'; },
      (e) => { e.kdf.iterations = 1001; },
      (e) => { e.schemaVersion = 2; },
    ];
    for (const change of changes) {
      const error = await failure(readBackup(tamperEnvelope(file, change), PASSWORD, port));
      expect(error.code).toBe('WRONG_PASSWORD_OR_TAMPERED');
    }
  });

  test('archivo truncado en varios puntos', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    for (const length of [0, 1, 10, Math.floor(file.length / 2), file.length - 1]) {
      const error = await failure(readBackup(file.slice(0, length), PASSWORD, port));
      expect(error.code).toBe('CORRUPT_FILE');
      expect(error.message).toContain('dañado');
    }
  });

  test('texto que no es JSON', async () => {
    expect((await failure(readBackup('esto no es un respaldo', PASSWORD, port))).code).toBe('CORRUPT_FILE');
    expect((await failure(readBackup('<html></html>', PASSWORD, port))).code).toBe('CORRUPT_FILE');
  });

  test('JSON válido que no es un respaldo de Cuadre', async () => {
    for (const text of ['{"hola":1}', '[]', '42', 'null', '"texto"', '{"format":"otra-app","formatVersion":1}']) {
      expect((await failure(readBackup(text, PASSWORD, port))).code).toBe('UNKNOWN_FORMAT');
    }
  });

  test('formatVersion futura se rechaza con mensaje claro, incluso sin contraseña', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const future = tamperEnvelope(file, (e) => { e.formatVersion = 2; });
    expect(thrown(() => peekBackupHeader(future)).code).toBe('FUTURE_FORMAT_VERSION');
    const error = await failure(readBackup(future, PASSWORD, port));
    expect(error.code).toBe('FUTURE_FORMAT_VERSION');
    expect(error.details).toEqual({ found: 2, supported: 1 });
    expect(error.message).toContain('más nuevo');
  });

  test('schemaVersion futura (cabecera) se rechaza con mensaje claro', async () => {
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const future = tamperEnvelope(file, (e) => { e.schemaVersion = 8; });
    const error = await failure(readBackup(future, PASSWORD, port));
    expect(error.code).toBe('FUTURE_SCHEMA_VERSION');
    expect(error.details).toEqual({ found: 8, supported: 7 });
    expect(error.message).toContain('más nueva');
  });

  test('un respaldo v2 se migra a la versión actual al leerlo', async () => {
    const v2 = { ...baseSnapshot({ transactions: [tx('t1')] }), schemaVersion: 2 };
    const result = await readBackup(await forgeBackup(v2, { headerSchema: 2 }), PASSWORD, port);
    expect(result.originalSchemaVersion).toBe(2);
    expect(result.snapshot.schemaVersion).toBe(7);
    expect(result.snapshot.transactions).toEqual([tx('t1')]);
  });

  test('un respaldo v1 (sin tablas de importación, reglas, presupuestos ni ajustes) se migra', async () => {
    const v1 = {
      schemaVersion: 1,
      ledgers: [ledger('personal', 'Personal')],
      categories: [category('p-food', 'personal', 'expense', 'Comida')],
      transactions: [tx('t1', { amountMinor: 999, amountBaseMinor: 999 })],
    };
    const result = await readBackup(await forgeBackup(v1, { headerSchema: 1 }), PASSWORD, port);
    expect(result.originalSchemaVersion).toBe(1);
    expect(result.snapshot.schemaVersion).toBe(7);
    expect(result.snapshot.importBatches).toEqual([]);
    expect(result.snapshot.importRows).toEqual([]);
    expect(result.snapshot.recurringRules).toEqual([]);
    expect(result.snapshot.budgets).toEqual([]);
    expect(result.snapshot.settings).toEqual({});
    expect(result.snapshot.transactions[0]?.amountMinor).toBe(999);
  });

  test('cabecera y contenido con versiones distintas se tratan como archivo dañado', async () => {
    const file = await forgeBackup(baseSnapshot(), { headerSchema: 2 });
    expect((await failure(readBackup(file, PASSWORD, port))).code).toBe('CORRUPT_FILE');
  });

  test('datos inválidos dentro de un cifrado válido se rechazan enteros', async () => {
    const bad = baseSnapshot({ transactions: [tx('t1', { amountBaseMinor: 9999 })] });
    const error = await failure(readBackup(await forgeBackup(bad, { headerSchema: 7 }), PASSWORD, port));
    expect(error.code).toBe('SNAPSHOT_INVALID');
    expect(error.details.issues?.[0]?.code).toBe('AMOUNT_BASE_MISMATCH');
  });

  test('contenido descifrado que no es JSON es archivo dañado', async () => {
    const file = await forgeBackup(null, { headerSchema: 3, plaintextOverride: '{"schemaVersion":3,' });
    expect((await failure(readBackup(file, PASSWORD, port))).code).toBe('CORRUPT_FILE');
  });

  test('contraseña vacía en crear y en leer', async () => {
    expect((await failure(createBackup(baseSnapshot(), '', port, NOW, FAST))).code).toBe('EMPTY_PASSWORD');
    const file = await createBackup(baseSnapshot(), PASSWORD, port, NOW, FAST);
    expect((await failure(readBackup(file, '', port))).code).toBe('EMPTY_PASSWORD');
  });

  test('la contraseña se normaliza a Unicode NFC (teclados distintos)', async () => {
    const decomposed = 'café-seguro';
    const composed = 'café-seguro';
    const file = await createBackup(baseSnapshot(), decomposed, port, NOW, FAST);
    expect((await readBackup(file, composed, port)).snapshot).toEqual(baseSnapshot());
  });

  test('algoritmo distinto al del puerto', async () => {
    const file = await createBackup(baseSnapshot(), PASSWORD, port, NOW, FAST);
    const other = makePort({ kdfName: 'ARGON2ID' });
    expect((await failure(readBackup(file, PASSWORD, other))).code).toBe('UNSUPPORTED_ALGORITHM');
    const badCipher = makePort({ cipherName: 'AES-128-CBC' });
    expect((await failure(createBackup(baseSnapshot(), PASSWORD, badCipher, NOW, FAST))).code).toBe('UNSUPPORTED_ALGORITHM');
  });

  test('createBackup rechaza una snapshot inválida sin invocar el cifrado', async () => {
    const randomSpy = jest.fn(async (n: number) => new Uint8Array(randomBytes(n)));
    const spied = makePort({ randomBytes: randomSpy });
    const bad = baseSnapshot({ transactions: [tx('t1', { amountMinor: -5, amountBaseMinor: 0 })] });
    expect((await failure(createBackup(bad, PASSWORD, spied, NOW, FAST))).code).toBe('SNAPSHOT_INVALID');
    expect(randomSpy).not.toHaveBeenCalled();
  });

  test('argumentos inválidos: fecha de creación e iteraciones', async () => {
    expect((await failure(createBackup(baseSnapshot(), PASSWORD, port, 'ayer'))).code).toBe('INVALID_ARGUMENT');
    expect((await failure(createBackup(baseSnapshot(), PASSWORD, port, NOW, { kdfIterations: 10 }))).code).toBe('INVALID_ARGUMENT');
    expect((await failure(createBackup(baseSnapshot(), PASSWORD, port, NOW, { kdfIterations: 1500.5 }))).code).toBe('INVALID_ARGUMENT');
  });

  test('un fallo del puerto no filtra su mensaje', async () => {
    const leaky = makePort({
      deriveKey: async () => { throw new Error('clave-segura-1 monto 99999 Supermercado'); },
    });
    const error = await failure(createBackup(sampleSnapshot(), PASSWORD, leaky, NOW, FAST));
    expect(error.code).toBe('CRYPTO_FAILURE');
    expect(error.message).not.toMatch(/clave-segura|99999|Supermercado/);
    const file = await createBackup(sampleSnapshot(), PASSWORD, port, NOW, FAST);
    const readError = await failure(readBackup(file, PASSWORD, leaky));
    expect(readError.code).toBe('CRYPTO_FAILURE');
    expect(readError.message).not.toMatch(/clave-segura|99999|Supermercado/);
  });

  test('las incidencias de validación no contienen valores del usuario', async () => {
    const bad = baseSnapshot({ transactions: [tx('t1', { amountBaseMinor: 1, description: 'Secreto-Financiero-777' })] });
    const error = await failure(createBackup(bad, PASSWORD, port, NOW, FAST));
    expect(JSON.stringify(error.details)).not.toContain('Secreto-Financiero-777');
    expect(error.message).not.toContain('Secreto-Financiero-777');
  });

  test('sobre mal formado: campos faltantes, base64 inválido, IV corto, iteraciones absurdas, fecha inválida', async () => {
    const file = await createBackup(baseSnapshot(), PASSWORD, port, NOW, FAST);
    const breakers: Array<(e: any) => void> = [
      (e) => { delete e.kdf; },
      (e) => { e.data = '!!!no-base64!!!'; },
      (e) => { e.cipher.iv = Buffer.from('corto').toString('base64'); },
      (e) => { e.kdf.iterations = 99_999_999; },
      (e) => { e.kdf.iterations = 0; },
      (e) => { e.createdAt = 'ayer'; },
      (e) => { e.formatVersion = 'uno'; },
      (e) => { e.data = Buffer.alloc(8).toString('base64'); },
    ];
    for (const breaker of breakers) {
      const error = await failure(readBackup(tamperEnvelope(file, breaker), PASSWORD, port));
      expect(error.code).toBe('CORRUPT_FILE');
    }
  });

  test('un BOM al inicio del archivo se tolera', async () => {
    const file = await createBackup(baseSnapshot(), PASSWORD, port, NOW, FAST);
    expect((await readBackup('﻿' + file, PASSWORD, port)).snapshot).toEqual(baseSnapshot());
  });

  test('snapshot vacío (sin libros) hace ida y vuelta', async () => {
    const empty: Snapshot = {
      schemaVersion: 7, ledgers: [], categories: [], transactions: [], importBatches: [],
      importRows: [], recurringRules: [], budgets: [], settings: {},
    };
    const file = await createBackup(empty, PASSWORD, port, NOW, FAST);
    expect((await readBackup(file, PASSWORD, port)).snapshot).toEqual(empty);
  });

  test('snapshot grande: 5000 movimientos conservan la suma exacta en centavos', async () => {
    const transactions: Transaction[] = [];
    for (let i = 0; i < 5000; i += 1) {
      const amount = 100 + i;
      transactions.push(tx(`big-${i}`, { amountMinor: amount, amountBaseMinor: amount, description: `mov ${i}` }));
    }
    const original = baseSnapshot({ transactions });
    const file = await createBackup(original, PASSWORD, port, NOW, FAST);
    const { snapshot } = await readBackup(file, PASSWORD, port);
    expect(snapshot.transactions).toHaveLength(5000);
    // suma calculada a mano: 5000*100 + (0+1+...+4999) = 500000 + 12497500
    const total = snapshot.transactions.reduce((sum, t) => sum + t.amountBaseMinor, 0);
    expect(total).toBe(12_997_500);
    expect(snapshot).toEqual(original);
  });
});

describe('validateSnapshot', () => {
  test('una snapshot correcta es válida', () => {
    expect(validateSnapshot(sampleSnapshot())).toEqual({ ok: true, issues: [], truncated: false });
  });

  const codesFor = (snapshot: unknown): string[] => validateSnapshot(snapshot).issues.map((i) => i.code);

  test('montos negativos, decimales, NaN, Infinity, no seguros, fuera de rango y texto', () => {
    const bad: unknown[] = [-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53, 9_000_000_000_001, '100'];
    for (const value of bad) {
      const snapshot = baseSnapshot({ transactions: [tx('t1', { amountMinor: value as number })] });
      const report = validateSnapshot(snapshot);
      expect(report.ok).toBe(false);
      expect(report.issues.some((i) => i.field === 'amountMinor')).toBe(true);
    }
  });

  test('el máximo permitido y cero son válidos', () => {
    const max = 9_000_000_000_000;
    const snapshot = baseSnapshot({
      transactions: [tx('t1', { amountMinor: max, amountBaseMinor: max }), tx('t2', { amountMinor: 0, amountBaseMinor: 0 })],
    });
    expect(validateSnapshot(snapshot).ok).toBe(true);
  });

  test('amountBaseMinor incoherente con la conversión', () => {
    const snapshot = baseSnapshot({
      transactions: [tx('t1', { currency: 'USD', amountMinor: 2550, fxRateMicros: 59_123_456, amountBaseMinor: 150764 })],
    });
    expect(codesFor(snapshot)).toEqual(['AMOUNT_BASE_MISMATCH']);
  });

  test('redondeo mitad hacia arriba calculado a mano: 1@0.5=1, 3@0.5=2, 1@0.499999=0', () => {
    const ok = baseSnapshot({
      transactions: [
        tx('a', { currency: 'USD', amountMinor: 1, fxRateMicros: 500_000, amountBaseMinor: 1 }),
        tx('b', { currency: 'USD', amountMinor: 3, fxRateMicros: 500_000, amountBaseMinor: 2 }),
        tx('c', { currency: 'USD', amountMinor: 1, fxRateMicros: 499_999, amountBaseMinor: 0 }),
      ],
    });
    expect(validateSnapshot(ok).ok).toBe(true);
    expect(convertToBaseMinor(3, 500_000)).toBe(2);
    const wrong = baseSnapshot({ transactions: [tx('c', { currency: 'USD', amountMinor: 1, fxRateMicros: 499_999, amountBaseMinor: 1 })] });
    expect(codesFor(wrong)).toEqual(['AMOUNT_BASE_MISMATCH']);
  });

  test('tasa cero o negativa', () => {
    for (const fx of [0, -1_000_000]) {
      const snapshot = baseSnapshot({ transactions: [tx('t1', { fxRateMicros: fx })] });
      expect(validateSnapshot(snapshot).ok).toBe(false);
    }
  });

  test('referencias huérfanas: categoría, libro y lote', () => {
    expect(codesFor(baseSnapshot({ transactions: [tx('t1', { categoryId: 'no-existe' })] }))).toContain('ORPHAN_CATEGORY');
    expect(codesFor(baseSnapshot({ transactions: [tx('t1', { ledgerId: 'fantasma' })] }))).toContain('ORPHAN_LEDGER');
    expect(codesFor(baseSnapshot({ importRows: [importRow('r1', 'sin-lote', 0, 'h')] }))).toContain('ORPHAN_BATCH');
    expect(codesFor(baseSnapshot({ budgets: [{ id: 'x', ledgerId: 'personal', categoryId: 'zzz', monthlyLimitBaseMinor: 1 }] }))).toContain('ORPHAN_CATEGORY');
    expect(codesFor(baseSnapshot({ recurringRules: [rule('r', 'zzz')] }))).toContain('ORPHAN_CATEGORY');
    expect(codesFor(baseSnapshot({ categories: [category('c', 'fantasma', 'expense', 'X')] }))).toContain('ORPHAN_LEDGER');
  });

  test('Personal y Negocio no se mezclan: categoría de otro libro, flujo distinto, lote de otro libro', () => {
    expect(codesFor(baseSnapshot({ transactions: [tx('t1', { categoryId: 'b-supplies' })] }))).toContain('LEDGER_MIXED');
    expect(codesFor(baseSnapshot({ transactions: [tx('t1', { flow: 'income' })] }))).toContain('FLOW_MISMATCH');
    const mixed = baseSnapshot({
      importBatches: [batch('b1', 'h', 'business')],
      importRows: [importRow('r1', 'b1', 0, 'h')], // la fila dice personal, el lote es de negocio
    });
    expect(codesFor(mixed)).toContain('LEDGER_MIXED');
  });

  test('ids repetidos en cada tabla', () => {
    expect(codesFor(baseSnapshot({ transactions: [tx('t1'), tx('t1')] }))).toContain('DUPLICATE_ID');
    expect(codesFor(baseSnapshot({ ledgers: [ledger('personal', 'A'), ledger('personal', 'B')] }))).toContain('DUPLICATE_ID');
    expect(codesFor(baseSnapshot({ categories: [category('p-food', 'personal', 'expense', 'A'), category('p-food', 'personal', 'expense', 'B')] }))).toContain('DUPLICATE_ID');
  });

  test('fechas inválidas', () => {
    const invalid = ['2026-02-30', '2026-13-01', '2026-00-10', '2026-1-1', '26-01-01', '2026-10-15T00:00:00Z', '2027-02-29', ''];
    for (const date of invalid) {
      expect(validateSnapshot(baseSnapshot({ transactions: [tx('t1', { date })] })).ok).toBe(false);
    }
  });

  test('fechas válidas incluyendo año bisiesto y fin de mes', () => {
    for (const date of ['2028-02-29', '2026-12-31', '2026-04-30', '2000-02-29']) {
      expect(validateSnapshot(baseSnapshot({ transactions: [tx('t1', { date })] })).ok).toBe(true);
    }
    expect(validateSnapshot(baseSnapshot({ transactions: [tx('t1', { date: '1900-02-29' })] })).ok).toBe(false);
  });

  test('marcas de tiempo inválidas', () => {
    for (const updatedAt of ['2026-10-01', '2026-10-01 10:00:00', 'hoy', '2026-10-01T25:00:00Z']) {
      expect(validateSnapshot(baseSnapshot({ transactions: [tx('t1', { updatedAt })] })).ok).toBe(false);
    }
  });

  test('estructura: no objeto, tabla ausente, campo desconocido, campo faltante, versión de esquema', () => {
    expect(codesFor(null)).toEqual(['NOT_OBJECT']);
    expect(codesFor([])).toEqual(['NOT_OBJECT']);
    const { transactions: _removed, ...withoutTransactions } = baseSnapshot();
    expect(codesFor(withoutTransactions)).toContain('MISSING_TABLE');
    expect(codesFor({ ...baseSnapshot(), extra: 1 })).toContain('UNKNOWN_FIELD');
    expect(codesFor(baseSnapshot({ transactions: [{ ...tx('t1'), extra: 'x' } as Transaction] }))).toContain('UNKNOWN_FIELD');
    const { description: _d, ...missing } = tx('t1');
    expect(codesFor(baseSnapshot({ transactions: [missing as Transaction] }))).toContain('MISSING_FIELD');
    expect(codesFor({ ...baseSnapshot(), schemaVersion: 2 })).toContain('SCHEMA_VERSION');
  });

  test('ajustes: solo claves permitidas con valores válidos', () => {
    expect(validateSnapshot(baseSnapshot({ settings: {} })).ok).toBe(true);
    expect(codesFor({ ...baseSnapshot(), settings: { lockEnabled: true } })).toContain('UNKNOWN_FIELD');
    expect(codesFor({ ...baseSnapshot(), settings: { baseCurrency: 'USD' } })).toContain('INVALID_FIELD');
  });

  test('claves únicas que impondría SQLite: categoría, lote, presupuesto y recurrente por mes', () => {
    const dupCategory = baseSnapshot({ categories: [category('c1', 'personal', 'expense', 'Comida'), category('c2', 'personal', 'expense', 'Comida')] });
    expect(codesFor(dupCategory)).toContain('DUPLICATE_KEY');
    const dupBatch = baseSnapshot({ importBatches: [batch('b1', 'same'), batch('b2', 'same')] });
    expect(codesFor(dupBatch)).toContain('DUPLICATE_KEY');
    const dupBudget = baseSnapshot({
      budgets: [
        { id: 'x1', ledgerId: 'personal', categoryId: 'p-food', monthlyLimitBaseMinor: 1 },
        { id: 'x2', ledgerId: 'personal', categoryId: 'p-food', monthlyLimitBaseMinor: 2 },
      ],
    });
    expect(codesFor(dupBudget)).toContain('DUPLICATE_KEY');
    const recurring = baseSnapshot({
      transactions: [
        tx('t1', { recurringId: 'r', recurringMonth: '2026-10' }),
        tx('t2', { recurringId: 'r', recurringMonth: '2026-10' }),
      ],
    });
    expect(codesFor(recurring)).toContain('DUPLICATE_RECURRING');
    const withTombstone = baseSnapshot({
      transactions: [
        tx('t1', { recurringId: 'r', recurringMonth: '2026-10', deletedAt: T1 }),
        tx('t2', { recurringId: 'r', recurringMonth: '2026-10' }),
      ],
    });
    // Estado legado válido: SQLite conserva una fila viva y un borrado con la misma regla/mes (el índice solo cubre vivas).
    expect(codesFor(withTombstone)).not.toContain('DUPLICATE_RECURRING');
    expect(validateSnapshot(withTombstone).ok).toBe(true);
  });

  test('importBatch con rango de fechas invertido', () => {
    const inverted = baseSnapshot({ importBatches: [{ ...batch('b1', 'h'), dateFrom: '2026-10-10', dateTo: '2026-10-01' }] });
    expect(codesFor(inverted)).toContain('DATE_RANGE');
  });

  test('la posición informada es la del arreglo original aunque haya filas previas inválidas', () => {
    const snapshot = baseSnapshot({ transactions: [tx('t1', { date: 'mal' }), tx('t2'), tx('t3', { categoryId: 'zzz' })] });
    const orphan = validateSnapshot(snapshot).issues.find((i) => i.code === 'ORPHAN_CATEGORY');
    expect(orphan?.index).toBe(2);
  });

  test('con demasiados problemas la lista se corta y se marca', () => {
    const many = Array.from({ length: 100 }, (_, i) => tx(`t${i}`, { amountMinor: -1 }));
    const report = validateSnapshot(baseSnapshot({ transactions: many }));
    expect(report.issues).toHaveLength(50);
    expect(report.truncated).toBe(true);
  });

  test('assertValidSnapshot lanza SNAPSHOT_INVALID y un archivo inválido se rechaza entero', () => {
    const mixed = baseSnapshot({ transactions: [tx('ok'), tx('bad', { categoryId: 'zzz' })] });
    const error = thrown(() => assertValidSnapshot(mixed));
    expect(error.code).toBe('SNAPSHOT_INVALID');
    expect(error.message).toContain('rechazado por completo');
    expect(() => assertValidSnapshot(sampleSnapshot())).not.toThrow();
  });
});

describe('previewSnapshot', () => {
  test('conteos por libro y rango de fechas, sin mezclar libros', () => {
    const preview = previewSnapshot(sampleSnapshot());
    expect(preview.schemaVersion).toBe(7);
    const personal = preview.ledgers.find((l) => l.ledgerId === 'personal');
    const business = preview.ledgers.find((l) => l.ledgerId === 'business');
    expect(personal).toMatchObject({
      name: 'Personal', transactions: 2, deletedTransactions: 1, categories: 2,
      importBatches: 1, importRows: 1, recurringRules: 1, budgets: 1,
      dateRange: { from: '2026-09-30', to: '2026-10-05' },
    });
    expect(business).toMatchObject({
      name: 'Negocio', transactions: 1, deletedTransactions: 0, categories: 2,
      importBatches: 0, importRows: 0, recurringRules: 0, budgets: 0,
      dateRange: { from: '2026-10-10', to: '2026-10-10' },
    });
    expect(preview.totals).toEqual({ transactions: 3, deletedTransactions: 1, importBatches: 1, importRows: 1 });
    expect(preview.dateRange).toEqual({ from: '2026-09-30', to: '2026-10-10' });
  });

  test('los movimientos borrados no entran al rango de fechas', () => {
    const snapshot = baseSnapshot({ transactions: [tx('a', { date: '2020-01-01', deletedAt: T1 }), tx('b', { date: '2026-10-01' })] });
    expect(previewSnapshot(snapshot).dateRange).toEqual({ from: '2026-10-01', to: '2026-10-01' });
  });

  test('libro sin movimientos y snapshot vacío', () => {
    const preview = previewSnapshot(baseSnapshot());
    expect(preview.ledgers.every((l) => l.dateRange === null && l.transactions === 0)).toBe(true);
    expect(preview.dateRange).toBeNull();
    const empty = previewSnapshot({ ...baseSnapshot(), ledgers: [], categories: [] });
    expect(empty.ledgers).toEqual([]);
    expect(empty.totals.transactions).toBe(0);
  });
});

describe('migrateSnapshot', () => {
  // EJEMPLO SINTÉTICO: no es una migración real del producto. Simula un cambio de forma
  // hipotético en v2 (el campo `memo` de movimientos pasó a llamarse `description` en v3).
  const EJEMPLO_SINTETICO_V2_A_V3: SnapshotMigration = {
    from: 2,
    to: 3,
    name: 'EJEMPLO-SINTETICO-memo-a-description',
    migrate: (snapshot) => ({
      ...snapshot,
      transactions: (snapshot.transactions as Array<Record<string, unknown>>).map(({ memo, ...rest }) => ({
        ...rest,
        description: memo,
      })),
    }),
  };

  function syntheticV2(): Record<string, unknown> {
    const { description: _description, ...rest } = tx('t1');
    return { ...baseSnapshot(), schemaVersion: 2, transactions: [{ ...rest, memo: 'nota antigua' }] };
  }

  test('registro sintético v2→v3 transforma los datos y no muta la entrada', () => {
    const input = deepFreeze(syntheticV2());
    const result = migrateSnapshot(input, [EJEMPLO_SINTETICO_V2_A_V3], 3);
    expect(result.schemaVersion).toBe(3);
    expect(result.transactions[0]?.description).toBe('nota antigua');
    expect((result.transactions[0] as unknown as Record<string, unknown>).memo).toBeUndefined();
    expect(input.schemaVersion).toBe(2);
  });

  test('el resultado migrado pasa la validación completa', () => {
    const result = migrateSnapshot(syntheticV2(), [EJEMPLO_SINTETICO_V2_A_V3], 3);
    // La validación exige la versión actual; los datos migrados deben ser válidos salvo ese número.
    expect(validateSnapshot({ ...result, schemaVersion: 7 }).ok).toBe(true);
  });

  test('una snapshot ya actual se devuelve como copia igual e independiente', () => {
    const original = sampleSnapshot();
    const result = migrateSnapshot(original);
    expect(result).toEqual(original);
    expect(result).not.toBe(original);
    expect(result.transactions[0]).not.toBe(original.transactions[0]);
  });

  test('versión futura se rechaza con FUTURE_SCHEMA_VERSION', () => {
    const error = thrown(() => migrateSnapshot({ ...baseSnapshot(), schemaVersion: 8 }));
    expect(error.code).toBe('FUTURE_SCHEMA_VERSION');
    expect(error.details).toEqual({ found: 8, supported: 7 });
  });

  test('versión ausente o inválida', () => {
    for (const bad of [{}, { schemaVersion: '3' }, { schemaVersion: 2.5 }, { schemaVersion: 0 }, null, [], 'x']) {
      expect(thrown(() => migrateSnapshot(bad)).code).toBe('SNAPSHOT_INVALID');
    }
  });

  test('registro con un escalón faltante o migración que falla', () => {
    expect(thrown(() => migrateSnapshot(syntheticV2(), [])).code).toBe('MIGRATION_FAILED');
    const exploding: SnapshotMigration = {
      from: 2, to: 3, name: 'EJEMPLO-SINTETICO-falla',
      migrate: () => { throw new Error('Supermercado 150765'); },
    };
    const error = thrown(() => migrateSnapshot(syntheticV2(), [exploding], 3));
    expect(error.code).toBe('MIGRATION_FAILED');
    expect(error.message).not.toContain('150765');
  });

  test('el registro real encadena v1→…→v7 sin saltos', () => {
    expect(SNAPSHOT_MIGRATIONS.map((m) => [m.from, m.to])).toEqual([[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]]);
    const v1 = {
      schemaVersion: 1,
      ledgers: [ledger('personal', 'Personal')],
      categories: [category('p-food', 'personal', 'expense', 'Comida')],
      transactions: [],
    };
    const result = migrateSnapshot(v1);
    expect(result.schemaVersion).toBe(7);
    expect(validateSnapshot(result).ok).toBe(true);
  });
});

describe('planRestore: reemplazar', () => {
  test('inserta, actualiza y elimina; aplicar el plan deja exactamente el respaldo', () => {
    const current = baseSnapshot({
      transactions: [tx('a', { amountMinor: 10000 }), tx('b', { amountMinor: 20000, amountBaseMinor: 20000 })],
    });
    const incoming = baseSnapshot({
      transactions: [
        tx('b', { amountMinor: 25000, amountBaseMinor: 25000, updatedAt: T1 }),
        tx('c', { amountMinor: 30000, amountBaseMinor: 30000 }),
      ],
    });
    const plan = planRestore(current, incoming, 'replace');
    expect(plan.mode).toBe('replace');
    expect(plan.transactions.insert.map((t) => t.id)).toEqual(['c']);
    expect(plan.transactions.update.map((t) => t.id)).toEqual(['b']);
    expect(plan.transactions.update[0]?.amountMinor).toBe(25000);
    expect(plan.transactions.delete).toEqual(['a']);
    expect(plan.transactions.keep).toEqual([]);
    expect(plan.stats.tables.transactions).toEqual({ insert: 1, update: 1, keep: 0, delete: 1 });
    expect(plan.stats.byLedger.find((l) => l.ledgerId === 'personal')?.transactions).toEqual({ insert: 1, update: 1, keep: 0, delete: 1 });
    expect(applyRestorePlan(current, plan)).toEqual(incoming);
  });

  test('respaldo idéntico: todo se conserva', () => {
    const snapshot = sampleSnapshot();
    const plan = planRestore(snapshot, snapshot, 'replace');
    expect(plan.transactions.keep).toHaveLength(4);
    expect(plan.transactions.insert).toEqual([]);
    expect(plan.transactions.update).toEqual([]);
    expect(plan.transactions.delete).toEqual([]);
  });

  test('reemplazar elimina libros, categorías y tablas auxiliares ausentes del respaldo', () => {
    const current = sampleSnapshot();
    const incoming = baseSnapshot({ ledgers: [ledger('personal', 'Personal')], categories: [category('p-food', 'personal', 'expense', 'Comida')] });
    const plan = planRestore(current, incoming, 'replace');
    expect(plan.ledgers.delete).toEqual(['business']);
    expect(plan.categories.delete.sort()).toEqual(['b-sales', 'b-supplies', 'p-salary']);
    expect(plan.importBatches.delete).toEqual(['b1']);
    expect(plan.importRows.delete).toEqual(['r1']);
    expect(plan.recurringRules.delete).toEqual(['rule1']);
    expect(plan.budgets.delete).toEqual(['bud1']);
    expect(applyRestorePlan(current, plan)).toEqual(incoming);
  });

  test('reemplazar sobre base vacía inserta todo, incluidos los tombstones', () => {
    const empty = baseSnapshot({ ledgers: [], categories: [] });
    const plan = planRestore(empty, sampleSnapshot(), 'replace');
    expect(plan.stats.tables.transactions).toEqual({ insert: 4, update: 0, keep: 0, delete: 0 });
    expect(plan.stats.transactionDetail.tombstonesApplied).toBe(1);
    expect(applyRestorePlan(empty, plan)).toEqual(sampleSnapshot());
  });

  test('los ajustes del respaldo se escriben al reemplazar', () => {
    const current = baseSnapshot({ settings: {} });
    const plan = planRestore(current, baseSnapshot({ settings: { baseCurrency: 'DOP', locale: 'es-DO' } }), 'replace');
    expect(plan.settings.set).toEqual({ baseCurrency: 'DOP', locale: 'es-DO' });
  });
});

describe('planRestore: fusionar', () => {
  test('mismo id: no se duplica y se conserva', () => {
    const current = baseSnapshot({ transactions: [tx('a'), tx('b')] });
    const incoming = baseSnapshot({ transactions: [tx('a'), tx('b'), tx('c')] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.insert.map((t) => t.id)).toEqual(['c']);
    expect(plan.transactions.keep.sort()).toEqual(['a', 'b']);
    expect(plan.transactions.update).toEqual([]);
    expect(plan.stats.transactionDetail.matchedById).toBe(2);
    expect(applyRestorePlan(current, plan).transactions).toHaveLength(3);
  });

  test('mismo rowHash con id distinto no se duplica', () => {
    const current = baseSnapshot({ transactions: [tx('x', { rowHash: 'H1' })] });
    const incoming = baseSnapshot({ transactions: [tx('y', { rowHash: 'H1' })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.insert).toEqual([]);
    expect(plan.transactions.keep).toEqual(['x']);
    expect(plan.stats.transactionDetail.matchedByRowHash).toBe(1);
    expect(applyRestorePlan(current, plan).transactions.map((t) => t.id)).toEqual(['x']);
  });

  test('rowHash repetido: el emparejamiento es uno a uno (1 actual + 2 entrantes = 1 nuevo)', () => {
    const current = baseSnapshot({ transactions: [tx('x', { rowHash: 'H1' })] });
    const incoming = baseSnapshot({ transactions: [tx('y', { rowHash: 'H1' }), tx('z', { rowHash: 'H1' })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.insert.map((t) => t.id)).toEqual(['z']);
    expect(plan.stats.transactionDetail.matchedByRowHash).toBe(1);
  });

  test('la misma regla recurrente y mes con id distinto se empareja', () => {
    const current = baseSnapshot({ transactions: [tx('x', { recurringId: 'r1', recurringMonth: '2026-10' })], recurringRules: [rule('r1')] });
    const incoming = baseSnapshot({ transactions: [tx('y', { recurringId: 'r1', recurringMonth: '2026-10' })], recurringRules: [rule('r1')] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.insert).toEqual([]);
    expect(plan.stats.transactionDetail.matchedByRecurringKey).toBe(1);
  });

  test('conflicto: gana el updatedAt más reciente (entrante)', () => {
    const current = baseSnapshot({ transactions: [tx('a', { amountMinor: 10000, updatedAt: T1 })] });
    const incoming = baseSnapshot({ transactions: [tx('a', { amountMinor: 12000, amountBaseMinor: 12000, updatedAt: T2 })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.update).toHaveLength(1);
    expect(plan.transactions.update[0]?.amountMinor).toBe(12000);
    expect(plan.transactions.update[0]?.amountBaseMinor).toBe(12000);
    expect(plan.stats.transactionDetail.conflictsWonByIncoming).toBe(1);
    expect(plan.stats.transactionDetail.conflictsWonByCurrent).toBe(0);
  });

  test('conflicto: gana el actual si es más reciente', () => {
    const current = baseSnapshot({ transactions: [tx('a', { amountMinor: 10000, updatedAt: T2 })] });
    const incoming = baseSnapshot({ transactions: [tx('a', { amountMinor: 12000, amountBaseMinor: 12000, updatedAt: T1 })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.update).toEqual([]);
    expect(plan.transactions.keep).toEqual(['a']);
    expect(plan.stats.transactionDetail.conflictsWonByCurrent).toBe(1);
    expect(applyRestorePlan(current, plan).transactions[0]?.amountMinor).toBe(10000);
  });

  test('conflicto con zonas horarias distintas se compara por instante, no por texto', () => {
    // 10:00 en -04:00 equivale a 14:00Z, que es posterior a 12:00Z aunque el texto "10:00" < "12:00"
    const current = baseSnapshot({ transactions: [tx('a', { updatedAt: '2026-10-03T12:00:00.000Z' })] });
    const incoming = baseSnapshot({ transactions: [tx('a', { amountMinor: 777, amountBaseMinor: 777, updatedAt: '2026-10-03T10:00:00.000-04:00' })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.update[0]?.amountMinor).toBe(777);
  });

  test('empate de updatedAt con contenido distinto conserva el actual', () => {
    const current = baseSnapshot({ transactions: [tx('a', { amountMinor: 10000, updatedAt: T1 })] });
    const incoming = baseSnapshot({ transactions: [tx('a', { amountMinor: 12000, amountBaseMinor: 12000, updatedAt: T1 })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.update).toEqual([]);
    expect(plan.stats.transactionDetail.conflictsWonByCurrent).toBe(1);
  });

  test('tombstone entrante más reciente borra el movimiento actual', () => {
    const current = baseSnapshot({ transactions: [tx('a', { updatedAt: T1 })] });
    const incoming = baseSnapshot({ transactions: [tx('a', { updatedAt: T2, deletedAt: T2 })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.update[0]?.deletedAt).toBe(T2);
    expect(plan.stats.transactionDetail.tombstonesApplied).toBe(1);
    expect(applyRestorePlan(current, plan).transactions[0]?.deletedAt).toBe(T2);
  });

  test('tombstone actual más reciente no se resucita con un respaldo viejo', () => {
    const current = baseSnapshot({ transactions: [tx('a', { updatedAt: T2, deletedAt: T2 })] });
    const incoming = baseSnapshot({ transactions: [tx('a', { updatedAt: T1 })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.update).toEqual([]);
    expect(plan.stats.transactionDetail.tombstonesKept).toBe(1);
    expect(applyRestorePlan(current, plan).transactions[0]?.deletedAt).toBe(T2);
  });

  test('empate de updatedAt: el borrado gana', () => {
    const current = baseSnapshot({ transactions: [tx('a', { updatedAt: T1 })] });
    const incoming = baseSnapshot({ transactions: [tx('a', { updatedAt: T1, deletedAt: T1 })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.update[0]?.deletedAt).toBe(T1);
  });

  test('tombstone de un movimiento desconocido se inserta como tombstone', () => {
    const current = baseSnapshot();
    const incoming = baseSnapshot({ transactions: [tx('gone', { updatedAt: T1, deletedAt: T1 })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.insert[0]?.deletedAt).toBe(T1);
    expect(plan.stats.transactionDetail.tombstonesApplied).toBe(1);
  });

  test('un tombstone actual empareja por rowHash y no se duplica el movimiento', () => {
    const current = baseSnapshot({ transactions: [tx('x', { rowHash: 'H9', updatedAt: T2, deletedAt: T2 })] });
    const incoming = baseSnapshot({ transactions: [tx('y', { rowHash: 'H9', updatedAt: T1 })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.insert).toEqual([]);
    expect(plan.stats.transactionDetail.tombstonesKept).toBe(1);
  });

  test('aislamiento de libros: mismo rowHash en Personal y Negocio no se empareja', () => {
    const current = baseSnapshot({ transactions: [tx('p1', { rowHash: 'SAME' })] });
    const incoming = baseSnapshot({ transactions: [businessTx('b1', { rowHash: 'SAME' })] });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.transactions.insert.map((t) => t.id)).toEqual(['b1']);
    expect(plan.stats.transactionDetail.matchedByRowHash).toBe(0);
    const merged = applyRestorePlan(current, plan);
    expect(merged.transactions.find((t) => t.id === 'b1')?.ledgerId).toBe('business');
    expect(merged.transactions.find((t) => t.id === 'p1')?.ledgerId).toBe('personal');
  });

  test('aislamiento de libros: el mismo id en libros distintos es un conflicto, no una mezcla', () => {
    const current = baseSnapshot({ transactions: [tx('dup')] });
    const incoming = baseSnapshot({ transactions: [businessTx('dup')] });
    expect(thrown(() => planRestore(current, incoming, 'merge')).code).toBe('RESTORE_CONFLICT');
  });

  test('aislamiento de libros: categoría con el mismo id pero otro libro es conflicto', () => {
    const current = baseSnapshot();
    const incoming = baseSnapshot({
      categories: [category('p-food', 'business', 'expense', 'Comida'), category('b-sales', 'business', 'income', 'Ventas')],
    });
    expect(thrown(() => planRestore(current, incoming, 'merge')).code).toBe('RESTORE_CONFLICT');
  });

  test('estadísticas por libro', () => {
    const current = baseSnapshot({ transactions: [tx('p1'), businessTx('b1')] });
    const incoming = baseSnapshot({ transactions: [tx('p1'), tx('p2'), tx('p3'), businessTx('b2')] });
    const plan = planRestore(current, incoming, 'merge');
    const byLedger = new Map(plan.stats.byLedger.map((l) => [l.ledgerId, l.transactions]));
    expect(byLedger.get('personal')).toEqual({ insert: 2, update: 0, keep: 1, delete: 0 });
    expect(byLedger.get('business')).toEqual({ insert: 1, update: 0, keep: 1, delete: 0 });
  });

  test('categoría equivalente (libro, flujo, nombre) con otro id se redirige sin duplicar', () => {
    const current = baseSnapshot({ transactions: [] });
    const incoming = baseSnapshot({
      categories: [
        category('in-food', 'personal', 'expense', 'Comida'),
        category('p-salary', 'personal', 'income', 'Salario'),
        category('b-sales', 'business', 'income', 'Ventas'),
        category('b-supplies', 'business', 'expense', 'Proveedores'),
        category('in-gym', 'personal', 'expense', 'Gimnasio'),
      ],
      transactions: [tx('n1', { categoryId: 'in-food' }), tx('n2', { categoryId: 'in-gym' })],
    });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.categories.insert.map((c) => c.id)).toEqual(['in-gym']);
    expect(plan.stats.remappedCategories).toBe(1);
    const n1 = plan.transactions.insert.find((t) => t.id === 'n1');
    expect(n1?.categoryId).toBe('p-food');
    expect(plan.transactions.insert.find((t) => t.id === 'n2')?.categoryId).toBe('in-gym');
    expect(validateSnapshot(applyRestorePlan(current, plan)).ok).toBe(true);
  });

  test('lote de importación equivalente (mismo contentHash): filas y movimientos se redirigen', () => {
    const current = baseSnapshot({
      importBatches: [batch('cur-batch', 'HASH-X')],
      importRows: [importRow('cur-row', 'cur-batch', 0, 'rh')],
    });
    const incoming = baseSnapshot({
      importBatches: [batch('inc-batch', 'HASH-X')],
      importRows: [importRow('inc-row', 'inc-batch', 0, 'rh')],
      transactions: [tx('t1', { batchId: 'inc-batch' })],
    });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.importBatches.insert).toEqual([]);
    expect(plan.importRows.insert).toEqual([]);
    expect(plan.stats.remappedBatches).toBe(1);
    expect(plan.transactions.insert[0]?.batchId).toBe('cur-batch');
  });

  test('lote nuevo con filas: se insertan lote y filas', () => {
    const incoming = baseSnapshot({
      importBatches: [batch('nb', 'NEW')],
      importRows: [importRow('nr1', 'nb', 0, 'h0'), importRow('nr2', 'nb', 1, 'h1')],
    });
    const plan = planRestore(baseSnapshot(), incoming, 'merge');
    expect(plan.importBatches.insert.map((b) => b.id)).toEqual(['nb']);
    expect(plan.importRows.insert.map((r) => r.id)).toEqual(['nr1', 'nr2']);
  });

  test('reglas recurrentes idénticas con otro id no se duplican y los movimientos se redirigen', () => {
    const current = baseSnapshot({ recurringRules: [rule('cur-rule')] });
    const incoming = baseSnapshot({
      recurringRules: [rule('inc-rule')],
      transactions: [tx('t1', { recurringId: 'inc-rule', recurringMonth: '2026-10' })],
    });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.recurringRules.insert).toEqual([]);
    expect(plan.stats.remappedRecurringRules).toBe(1);
    expect(plan.transactions.insert[0]?.recurringId).toBe('cur-rule');
  });

  test('presupuestos: gana el actual por (libro, categoría); se insertan los nuevos', () => {
    const current = baseSnapshot({ budgets: [{ id: 'cur-b', ledgerId: 'personal', categoryId: 'p-food', monthlyLimitBaseMinor: 100000 }] });
    const incoming = baseSnapshot({
      budgets: [
        { id: 'inc-b', ledgerId: 'personal', categoryId: 'p-food', monthlyLimitBaseMinor: 999999 },
        { id: 'inc-b2', ledgerId: 'business', categoryId: 'b-supplies', monthlyLimitBaseMinor: 500000 },
      ],
    });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.budgets.insert.map((b) => b.id)).toEqual(['inc-b2']);
    expect(plan.budgets.keep).toEqual(['cur-b']);
  });

  test('ajustes: solo se completan las claves que faltan', () => {
    const current = baseSnapshot({ settings: { baseCurrency: 'DOP' } });
    const incoming = baseSnapshot({ settings: { baseCurrency: 'DOP', locale: 'es-DO' } });
    expect(planRestore(current, incoming, 'merge').settings.set).toEqual({ locale: 'es-DO' });
  });

  test('fusionar nunca elimina: todo lo actual se conserva', () => {
    const current = sampleSnapshot();
    const plan = planRestore(current, baseSnapshot(), 'merge');
    for (const table of [plan.ledgers, plan.categories, plan.transactions, plan.importBatches, plan.importRows, plan.recurringRules, plan.budgets]) {
      expect(table.delete).toEqual([]);
      expect(table.insert).toEqual([]);
      expect(table.update).toEqual([]);
    }
    expect(plan.transactions.keep).toHaveLength(4);
    expect(applyRestorePlan(current, plan)).toEqual(current);
  });

  test('fusionar sobre base vacía equivale al respaldo', () => {
    const empty = baseSnapshot({ ledgers: [], categories: [] });
    const incoming = sampleSnapshot();
    const plan = planRestore(empty, incoming, 'merge');
    expect(applyRestorePlan(empty, plan)).toEqual(incoming);
  });

  test('fusionar es idempotente: repetirla no cambia nada', () => {
    const current = baseSnapshot({ transactions: [tx('a', { rowHash: 'H1' })] });
    const incoming = baseSnapshot({
      transactions: [tx('b', { rowHash: 'H1' }), tx('c', { rowHash: 'H2', amountMinor: 5, amountBaseMinor: 5 }), tx('d', { updatedAt: T1, deletedAt: T1 })],
    });
    const first = applyRestorePlan(current, planRestore(current, incoming, 'merge'));
    const secondPlan = planRestore(first, incoming, 'merge');
    expect(secondPlan.transactions.insert).toEqual([]);
    expect(secondPlan.transactions.update).toEqual([]);
    expect(applyRestorePlan(first, secondPlan)).toEqual(first);
    expect(first.transactions.map((t) => t.id).sort()).toEqual(['a', 'c', 'd']);
  });

  test('el resultado de una fusión mixta es una snapshot válida', () => {
    const current = sampleSnapshot();
    const incoming = baseSnapshot({
      categories: [...baseSnapshot().categories, category('p-extra', 'personal', 'expense', 'Extra')],
      transactions: [tx('n1', { categoryId: 'p-extra', amountMinor: 4242, amountBaseMinor: 4242 }), businessTx('n2')],
    });
    const merged = applyRestorePlan(current, planRestore(current, incoming, 'merge'));
    expect(validateSnapshot(merged).ok).toBe(true);
    expect(merged.transactions).toHaveLength(6);
  });

  test('la función es pura: no muta las snapshots (congeladas) ni escribe nada', () => {
    const current = deepFreeze(sampleSnapshot());
    const incoming = deepFreeze(baseSnapshot({ transactions: [tx('zz', { rowHash: 'Q' })] }));
    const before = JSON.stringify([current, incoming]);
    planRestore(current, incoming, 'merge');
    planRestore(current, incoming, 'replace');
    expect(JSON.stringify([current, incoming])).toBe(before);
  });

  test('un respaldo inválido se rechaza entero antes de planificar', () => {
    const incoming = baseSnapshot({ transactions: [tx('ok'), tx('bad', { amountBaseMinor: 1 })] });
    for (const mode of ['merge', 'replace'] as const) {
      expect(thrown(() => planRestore(baseSnapshot(), incoming, mode)).code).toBe('SNAPSHOT_INVALID');
    }
    expect(thrown(() => planRestore({ ...baseSnapshot(), schemaVersion: 2 }, baseSnapshot(), 'merge')).code).toBe('SNAPSHOT_INVALID');
  });

  test('modo desconocido', () => {
    expect(thrown(() => planRestore(baseSnapshot(), baseSnapshot(), 'otro' as never)).code).toBe('INVALID_ARGUMENT');
  });

  test('fusión grande: 3000 actuales y 3000 entrantes con 1000 en común', () => {
    const make = (from: number, to: number): Transaction[] => {
      const list: Transaction[] = [];
      for (let i = from; i < to; i += 1) list.push(tx(`m-${i}`, { amountMinor: 100 + i, amountBaseMinor: 100 + i, rowHash: `rh-${i}` }));
      return list;
    };
    const current = baseSnapshot({ transactions: make(0, 3000) });
    const incoming = baseSnapshot({ transactions: make(2000, 5000) });
    const plan = planRestore(current, incoming, 'merge');
    expect(plan.stats.tables.transactions).toEqual({ insert: 2000, update: 0, keep: 3000, delete: 0 });
    const merged = applyRestorePlan(current, plan);
    expect(merged.transactions).toHaveLength(5000);
    // suma a mano: 5000*100 + (0+...+4999) = 12_997_500
    expect(merged.transactions.reduce((sum, t) => sum + t.amountBaseMinor, 0)).toBe(12_997_500);
  });
});


describe('esquemas v4–v7: sin pérdida de historial recurrente', () => {
  const codesFor = (snapshot: unknown): string[] => validateSnapshot(snapshot).issues.map((i) => i.code);
  const v3 = (transactions: unknown[]) => ({ ...baseSnapshot(), schemaVersion: 3, transactions });

  test('v3→v7 conserva la pareja legada viva+borrada con igualdad exacta de filas', () => {
    const live = tx('t-live', { recurringId: 'r', recurringMonth: '2026-10' });
    const dead = tx('t-dead', { recurringId: 'r', recurringMonth: '2026-10', deletedAt: T1 });
    const other = tx('t-otra');
    const input = deepFreeze(v3([dead, live, other]));
    const result = migrateSnapshot(input);
    expect(result.schemaVersion).toBe(7);
    expect(result.transactions).toEqual([dead, live, other]);
    expect(validateSnapshot(result).ok).toBe(true);
  });

  test('v3→v7 conserva varios borrados con la misma clave (ninguno vivo)', () => {
    const older = tx('t-old', { recurringId: 'r', recurringMonth: '2026-09', deletedAt: T1, updatedAt: '2026-09-02T10:00:00.000Z' });
    const newer = tx('t-new', { recurringId: 'r', recurringMonth: '2026-09', deletedAt: T1, updatedAt: '2026-09-05T10:00:00.000Z' });
    const result = migrateSnapshot(v3([older, newer]));
    expect(result.transactions).toEqual([older, newer]);
    expect(validateSnapshot(result).ok).toBe(true);
  });

  test('dos filas vivas con la misma regla y mes siguen siendo corrupción', () => {
    const a = tx('a', { recurringId: 'r', recurringMonth: '2026-10' });
    const b = tx('b', { recurringId: 'r', recurringMonth: '2026-10' });
    const result = migrateSnapshot(v3([a, b]));
    expect(result.transactions).toHaveLength(2);
    expect(codesFor(result)).toContain('DUPLICATE_RECURRING');
  });

  test('createBackup acepta y readBackup restituye idénticas una pareja legada', async () => {
    const live = tx('t-live', { recurringId: 'r', recurringMonth: '2026-10' });
    const dead = tx('t-dead', { recurringId: 'r', recurringMonth: '2026-10', deletedAt: T1 });
    const snapshot = baseSnapshot({ transactions: [live, dead] });
    const file = await createBackup(snapshot, PASSWORD, port, NOW, FAST);
    const back = await readBackup(file, PASSWORD, port);
    expect(back.snapshot.transactions).toEqual([live, dead]);
  });

  test('v3→v7 no muta la entrada', () => {
    const input = deepFreeze(v3([tx('t1'), tx('t2', { deletedAt: T1 })]));
    expect(migrateSnapshot(input).transactions.map((t: { id: string }) => t.id)).toEqual(['t1', 't2']);
  });

  test('regla sin mes, o mes sin regla, se rechaza', () => {
    expect(codesFor(baseSnapshot({ transactions: [tx('t1', { recurringId: 'r' })] }))).toContain('INVALID_FIELD');
    expect(codesFor(baseSnapshot({ transactions: [tx('t1', { recurringMonth: '2026-10' })] }))).toContain('INVALID_FIELD');
  });

  test('mes recurrente con formato o mes imposible se rechaza', () => {
    for (const month of ['2026-13', '2026-00', '26-10', '2026-1', 'octubre']) {
      expect(validateSnapshot(baseSnapshot({ transactions: [tx('t1', { recurringId: 'r', recurringMonth: month })] })).ok).toBe(false);
    }
  });
});


describe('invariantes de DOP y calendario alineado con el dominio (revisión FC5/FC6)', () => {
  const codesFor = (snapshot: unknown): string[] => validateSnapshot(snapshot).issues.map((i) => i.code);

  test('una fila DOP con tasa distinta de 1 se rechaza aunque la conversión sea consistente', () => {
    const bad = baseSnapshot({
      transactions: [tx('t1', { currency: 'DOP', amountMinor: 10_000, fxRateMicros: 60_000_000, amountBaseMinor: 600_000 })],
    });
    expect(codesFor(bad)).toContain('AMOUNT_BASE_MISMATCH');
  });

  test('una fila DOP con tasa 1 pero equivalente distinto del monto se rechaza', () => {
    const bad = baseSnapshot({ transactions: [tx('t1', { amountMinor: 10_000, amountBaseMinor: 9_999 })] });
    expect(codesFor(bad)).toContain('AMOUNT_BASE_MISMATCH');
  });

  test('un archivo correctamente cifrado con una fila DOP incoherente no se puede crear ni leer', async () => {
    const bad = baseSnapshot({
      transactions: [tx('t1', { currency: 'DOP', amountMinor: 10_000, fxRateMicros: 60_000_000, amountBaseMinor: 600_000 })],
    });
    await expect(createBackup(bad, PASSWORD, port, NOW, FAST)).rejects.toMatchObject({ code: 'SNAPSHOT_INVALID' });
    const error = await failure(readBackup(await forgeBackup(bad, { headerSchema: 7 }), PASSWORD, port));
    expect(error.code).toBe('SNAPSHOT_INVALID');
  });

  test('una fila USD con tasa y equivalente coherentes sigue siendo válida', () => {
    const ok = baseSnapshot({
      transactions: [tx('t1', { currency: 'USD', amountMinor: 1_000, fxRateMicros: 58_500_000, amountBaseMinor: 58_500 })],
    });
    expect(validateSnapshot(ok).ok).toBe(true);
  });

  test.each([
    ['0000-01-01', false], ['0001-01-01', true], ['1900-02-29', false], ['2000-02-29', true],
    ['2026-02-29', false], ['2026-04-31', false], ['2026-13-01', false], ['2024-02-29', true],
  ])('fecha de movimiento %s válida=%s (mismo criterio que assertAccountingDate)', (date, valid) => {
    const snapshot = baseSnapshot({ transactions: [tx('t1', { date })] });
    expect(validateSnapshot(snapshot).ok).toBe(valid);
    let accepted = true;
    try { assertAccountingDate(date); } catch { accepted = false; }
    expect(accepted).toBe(valid);
  });

  test('mes recurrente con año 0000 se rechaza', () => {
    const bad = baseSnapshot({ transactions: [tx('t1', { recurringId: 'r', recurringMonth: '0000-05' })] });
    expect(validateSnapshot(bad).ok).toBe(false);
  });
});
