import { BackupError, isBackupError } from './errors';
import { migrateSnapshot } from './migrate';
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  SNAPSHOT_SCHEMA_VERSION,
  type BackupEnvelope,
  type BackupHeader,
  type CreateBackupOptions,
  type CryptoPort,
  type ReadBackupResult,
  type Snapshot,
} from './types';
import { assertValidSnapshot, isValidTimestamp } from './validate';

/**
 * Iteraciones recomendadas de PBKDF2-HMAC-SHA256 (OWASP Password Storage Cheat Sheet:
 * 600 000 para HMAC-SHA256). El puerto puede sugerir otro valor con `defaultIterations`;
 * el valor usado queda escrito en el sobre, así que subirlo en el futuro no rompe
 * respaldos antiguos.
 */
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;
/** Tope al leer, para que un archivo hostil no bloquee el teléfono con un costo absurdo. */
export const MAX_KDF_ITERATIONS = 10_000_000;
export const MIN_KDF_ITERATIONS = 1_000;
export const CIPHER_NAME = 'AES-256-GCM';
export const SALT_BYTES = 16;
export const IV_BYTES = 12;
export const KEY_BYTES = 32;
export const TAG_BYTES = 16;

const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function isBase64(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && BASE64_PATTERN.test(value);
}

function base64ByteLength(value: string): number {
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  return (value.length / 4) * 3 - padding;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizePassword(password: unknown): string {
  if (typeof password !== 'string' || password.length === 0) throw new BackupError('EMPTY_PASSWORD');
  return password.normalize('NFC');
}

/** Cabecera autenticada (AAD): cualquier cambio en el sobre invalida la etiqueta GCM. */
function buildAad(envelope: Omit<BackupEnvelope, 'data'>): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify([
      envelope.format,
      envelope.formatVersion,
      envelope.schemaVersion,
      envelope.kdf.name,
      envelope.kdf.iterations,
      envelope.kdf.salt,
      envelope.cipher.name,
      envelope.cipher.iv,
      envelope.createdAt,
    ]),
  );
}

function parseEnvelope(fileText: unknown): BackupEnvelope {
  if (typeof fileText !== 'string') throw new BackupError('CORRUPT_FILE');
  let parsed: unknown;
  try {
    parsed = JSON.parse(fileText.charCodeAt(0) === 0xfeff ? fileText.slice(1) : fileText);
  } catch {
    throw new BackupError('CORRUPT_FILE');
  }
  if (!isRecord(parsed) || parsed.format !== BACKUP_FORMAT) throw new BackupError('UNKNOWN_FORMAT');

  const { formatVersion, schemaVersion } = parsed;
  if (typeof formatVersion !== 'number' || !Number.isInteger(formatVersion) || formatVersion < 1) {
    throw new BackupError('CORRUPT_FILE');
  }
  if (formatVersion > BACKUP_FORMAT_VERSION) {
    throw new BackupError('FUTURE_FORMAT_VERSION', { found: formatVersion, supported: BACKUP_FORMAT_VERSION });
  }
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new BackupError('CORRUPT_FILE');
  }
  if (schemaVersion > SNAPSHOT_SCHEMA_VERSION) {
    throw new BackupError('FUTURE_SCHEMA_VERSION', { found: schemaVersion, supported: SNAPSHOT_SCHEMA_VERSION });
  }

  const { kdf, cipher, data, createdAt } = parsed;
  if (!isRecord(kdf) || !isRecord(cipher)) throw new BackupError('CORRUPT_FILE');
  if (typeof kdf.name !== 'string' || typeof cipher.name !== 'string') throw new BackupError('CORRUPT_FILE');
  if (
    typeof kdf.iterations !== 'number' ||
    !Number.isInteger(kdf.iterations) ||
    kdf.iterations < 1 ||
    kdf.iterations > MAX_KDF_ITERATIONS
  ) {
    throw new BackupError('CORRUPT_FILE');
  }
  if (!isBase64(kdf.salt) || base64ByteLength(kdf.salt) < SALT_BYTES) throw new BackupError('CORRUPT_FILE');
  if (!isBase64(cipher.iv) || base64ByteLength(cipher.iv) !== IV_BYTES) throw new BackupError('CORRUPT_FILE');
  if (!isBase64(data) || base64ByteLength(data) <= TAG_BYTES) throw new BackupError('CORRUPT_FILE');
  if (!isValidTimestamp(createdAt)) throw new BackupError('CORRUPT_FILE');

  return {
    format: BACKUP_FORMAT,
    formatVersion,
    schemaVersion,
    kdf: { name: kdf.name, iterations: kdf.iterations, salt: kdf.salt },
    cipher: { name: cipher.name, iv: cipher.iv },
    data,
    createdAt,
  };
}

/**
 * Lee solo la cabecera legible (sin contraseña) para mostrar mensajes claros:
 * formato desconocido, formato o esquema futuro, archivo dañado. No está autenticada
 * hasta que readBackup descifra con éxito.
 */
export function peekBackupHeader(fileText: string): BackupHeader {
  const envelope = parseEnvelope(fileText);
  return {
    formatVersion: envelope.formatVersion,
    schemaVersion: envelope.schemaVersion,
    createdAt: envelope.createdAt,
  };
}

function assertPort(port: CryptoPort): void {
  if (port.cipherName !== CIPHER_NAME || typeof port.kdfName !== 'string' || port.kdfName.length === 0) {
    throw new BackupError('UNSUPPORTED_ALGORITHM');
  }
}

async function guardedCrypto<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isBackupError(error)) throw error;
    // Nunca se propaga el mensaje original: podría contener datos.
    throw new BackupError('CRYPTO_FAILURE');
  }
}

/**
 * Crea el texto del archivo de respaldo (JSON). Valida la snapshot antes de cifrar:
 * un respaldo que no se pudiera restaurar sería una falsa seguridad.
 * `nowIso` se inyecta (ISO 8601 con zona) para mantener la función determinista.
 */
export async function createBackup(
  snapshot: Snapshot,
  password: string,
  port: CryptoPort,
  nowIso: string,
  options: CreateBackupOptions = {},
): Promise<string> {
  const normalized = normalizePassword(password);
  if (!isValidTimestamp(nowIso)) throw new BackupError('INVALID_ARGUMENT');
  assertPort(port);
  assertValidSnapshot(snapshot);

  const iterations = options.kdfIterations ?? port.defaultIterations ?? DEFAULT_PBKDF2_ITERATIONS;
  if (!Number.isInteger(iterations) || iterations < MIN_KDF_ITERATIONS || iterations > MAX_KDF_ITERATIONS) {
    throw new BackupError('INVALID_ARGUMENT');
  }

  const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
  const salt = await guardedCrypto(() => port.randomBytes(SALT_BYTES));
  const iv = await guardedCrypto(() => port.randomBytes(IV_BYTES));
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) throw new BackupError('CRYPTO_FAILURE');

  const header: Omit<BackupEnvelope, 'data'> = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: snapshot.schemaVersion,
    kdf: { name: port.kdfName, iterations, salt: port.toBase64(salt) },
    cipher: { name: port.cipherName, iv: port.toBase64(iv) },
    createdAt: nowIso,
  };

  const key = await guardedCrypto(() =>
    port.deriveKey({ password: normalized, salt, iterations, keyLength: KEY_BYTES }),
  );
  if (key.length !== KEY_BYTES) throw new BackupError('CRYPTO_FAILURE');
  try {
    const sealed = await guardedCrypto(() => port.encrypt({ key, iv, aad: buildAad(header), plaintext }));
    if (sealed.length < plaintext.length + TAG_BYTES) throw new BackupError('CRYPTO_FAILURE');
    const envelope: BackupEnvelope = { ...header, data: port.toBase64(sealed) };
    return JSON.stringify(envelope);
  } finally {
    key.fill(0);
  }
}

/**
 * Abre un respaldo: cabecera → algoritmos → descifrado autenticado → migración →
 * validación completa. Cualquier falla lanza BackupError y no devuelve datos parciales.
 * Contraseña incorrecta y datos alterados producen el MISMO error a propósito.
 */
export async function readBackup(
  fileText: string,
  password: string,
  port: CryptoPort,
): Promise<ReadBackupResult> {
  const normalized = normalizePassword(password);
  const envelope = parseEnvelope(fileText);
  assertPort(port);
  if (envelope.kdf.name !== port.kdfName || envelope.cipher.name !== port.cipherName) {
    throw new BackupError('UNSUPPORTED_ALGORITHM');
  }

  let salt: Uint8Array;
  let iv: Uint8Array;
  let sealed: Uint8Array;
  try {
    salt = port.fromBase64(envelope.kdf.salt);
    iv = port.fromBase64(envelope.cipher.iv);
    sealed = port.fromBase64(envelope.data);
  } catch {
    throw new BackupError('CORRUPT_FILE');
  }

  const { data: _data, ...header } = envelope;
  const aad = buildAad(header);

  const key = await guardedCrypto(() =>
    port.deriveKey({ password: normalized, salt, iterations: envelope.kdf.iterations, keyLength: KEY_BYTES }),
  );
  let plaintext: Uint8Array;
  try {
    plaintext = await port.decrypt({ key, iv, aad, ciphertext: sealed });
  } catch {
    throw new BackupError('WRONG_PASSWORD_OR_TAMPERED');
  } finally {
    key.fill(0);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plaintext));
  } catch {
    throw new BackupError('CORRUPT_FILE');
  }
  if (!isRecord(parsed) || parsed.schemaVersion !== envelope.schemaVersion) {
    throw new BackupError('CORRUPT_FILE');
  }

  const snapshot = migrateSnapshot(parsed);
  assertValidSnapshot(snapshot);
  return { snapshot, createdAt: envelope.createdAt, originalSchemaVersion: envelope.schemaVersion };
}
