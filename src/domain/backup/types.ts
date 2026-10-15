import type {
  Budget,
  Category,
  ImportBatch,
  ImportRow,
  Ledger,
  RecurringRule,
  Transaction,
} from '../types';

/**
 * Versión del esquema de datos que describe una Snapshot. Debe coincidir con
 * LATEST_SCHEMA_VERSION de src/data/migrations.ts (una prueba lo verifica; este
 * módulo no importa de src/data para mantenerse puro).
 */
export const SNAPSHOT_SCHEMA_VERSION = 3;

/** Identificador y versión del sobre (formato del archivo, no del esquema de datos). */
export const BACKUP_FORMAT = 'cuadre-backup';
export const BACKUP_FORMAT_VERSION = 1;

/**
 * Ajustes que viajan en el respaldo. Se excluyen a propósito: lockEnabled
 * (depende del dispositivo), aiConsent (el consentimiento no debe transferirse
 * en silencio a otro dispositivo), lastBackupAt y schemaVersion (los gestiona la app).
 */
export interface BackupSettings {
  baseCurrency?: 'DOP';
  locale?: 'es-DO';
}

export const BACKUP_SETTING_KEYS = ['baseCurrency', 'locale'] as const;

/** Contenido en claro del respaldo: todas las tablas de datos del usuario. */
export interface Snapshot {
  schemaVersion: number;
  ledgers: Ledger[];
  categories: Category[];
  transactions: Transaction[];
  importBatches: ImportBatch[];
  importRows: ImportRow[];
  recurringRules: RecurringRule[];
  budgets: Budget[];
  settings: BackupSettings;
}

export interface BackupEnvelope {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  /** Versión del esquema de la Snapshot cifrada (legible sin contraseña; autenticada por AAD). */
  schemaVersion: number;
  kdf: { name: string; iterations: number; salt: string };
  cipher: { name: string; iv: string };
  /** base64( ciphertext || etiqueta GCM de 16 bytes ) */
  data: string;
  createdAt: string;
}

/** Cabecera legible sin contraseña. NO está autenticada hasta que se descifra con éxito. */
export interface BackupHeader {
  formatVersion: number;
  schemaVersion: number;
  createdAt: string;
}

export interface DeriveKeyParams {
  /** Contraseña ya normalizada (Unicode NFC). El puerto la codifica en UTF-8. */
  password: string;
  salt: Uint8Array;
  iterations: number;
  /** Siempre 32 (AES-256). */
  keyLength: number;
}

export interface CipherParams {
  key: Uint8Array;
  iv: Uint8Array;
  /** Datos adicionales autenticados (cabecera del sobre). */
  aad: Uint8Array;
}

/**
 * Contrato del cifrado inyectado. El módulo nunca implementa primitivas.
 * Ver README.md para el contrato exacto.
 */
export interface CryptoPort {
  /** Nombre del KDF que implementa el puerto, p. ej. 'PBKDF2-HMAC-SHA256'. Se guarda en el sobre. */
  readonly kdfName: string;
  /** Nombre del cifrado, debe ser 'AES-256-GCM'. Se guarda en el sobre. */
  readonly cipherName: string;
  /** Iteraciones por defecto sugeridas por el puerto (opcional). */
  readonly defaultIterations?: number;
  randomBytes(length: number): Promise<Uint8Array>;
  deriveKey(params: DeriveKeyParams): Promise<Uint8Array>;
  /** Devuelve ciphertext concatenado con la etiqueta GCM de 16 bytes. */
  encrypt(params: CipherParams & { plaintext: Uint8Array }): Promise<Uint8Array>;
  /** Recibe ciphertext || etiqueta. Debe lanzar si la autenticación falla. */
  decrypt(params: CipherParams & { ciphertext: Uint8Array }): Promise<Uint8Array>;
  toBase64(bytes: Uint8Array): string;
  fromBase64(text: string): Uint8Array;
}

export interface CreateBackupOptions {
  /** Solo para pruebas; mínimo 1000. */
  kdfIterations?: number;
}

export interface ReadBackupResult {
  /** Snapshot migrada a la versión actual y validada. */
  snapshot: Snapshot;
  createdAt: string;
  /** Versión de esquema con que se creó el archivo (antes de migrar). */
  originalSchemaVersion: number;
}

// ---------- Plan de restauración ----------

export type RestoreMode = 'replace' | 'merge';

export interface TablePlan<T extends { id: string }> {
  /** Filas nuevas a insertar. */
  insert: T[];
  /** Filas existentes (mismo id) que se reemplazan por este contenido. */
  update: T[];
  /** Ids de filas actuales que se conservan sin cambio. */
  keep: string[];
  /** Ids de filas actuales que se eliminan (solo en 'replace'). */
  delete: string[];
}

export interface TableCounts {
  insert: number;
  update: number;
  keep: number;
  delete: number;
}

export interface TransactionStats {
  /** Movimientos entrantes que coincidieron por id con uno actual. */
  matchedById: number;
  /** Coincidencias por rowHash (id distinto), sin duplicar. */
  matchedByRowHash: number;
  /** Coincidencias por regla recurrente + mes (id distinto). */
  matchedByRecurringKey: number;
  /** Conflictos donde ganó el entrante (updatedAt más reciente). */
  conflictsWonByIncoming: number;
  /** Conflictos donde se conservó el actual. */
  conflictsWonByCurrent: number;
  /** Tombstones (deletedAt) del respaldo que se aplican o insertan. */
  tombstonesApplied: number;
  /** Tombstones actuales que se conservaron frente al entrante. */
  tombstonesKept: number;
}

export interface LedgerStats {
  ledgerId: string;
  transactions: TableCounts;
}

export interface RestoreStats {
  tables: {
    ledgers: TableCounts;
    categories: TableCounts;
    transactions: TableCounts;
    importBatches: TableCounts;
    importRows: TableCounts;
    recurringRules: TableCounts;
    budgets: TableCounts;
  };
  transactionDetail: TransactionStats;
  byLedger: LedgerStats[];
  /** Categorías entrantes equivalentes (libro+flujo+nombre) que se redirigieron a una existente. */
  remappedCategories: number;
  remappedBatches: number;
  remappedRecurringRules: number;
}

export interface RestorePlan {
  mode: RestoreMode;
  ledgers: TablePlan<Ledger>;
  categories: TablePlan<Category>;
  transactions: TablePlan<Transaction>;
  importBatches: TablePlan<ImportBatch>;
  importRows: TablePlan<ImportRow>;
  recurringRules: TablePlan<RecurringRule>;
  budgets: TablePlan<Budget>;
  /** Claves de ajustes a escribir (solo las incluidas). */
  settings: { set: BackupSettings };
  stats: RestoreStats;
}

export interface ValidationIssue {
  /** Código estable, p. ej. 'AMOUNT_BASE_MISMATCH'. */
  code: string;
  table: string;
  /** Posición en el arreglo de la tabla (nunca el contenido). */
  index?: number;
  field?: string;
  message: string;
}

export interface ValidationReport {
  ok: boolean;
  issues: ValidationIssue[];
  /** true si se cortó la lista por exceso de problemas. */
  truncated: boolean;
}

export interface LedgerPreview {
  ledgerId: string;
  name: string;
  transactions: number;
  deletedTransactions: number;
  categories: number;
  importBatches: number;
  importRows: number;
  recurringRules: number;
  budgets: number;
  /** Rango de fechas de movimientos no borrados; null si no hay. */
  dateRange: { from: string; to: string } | null;
}

export interface SnapshotPreview {
  schemaVersion: number;
  ledgers: LedgerPreview[];
  totals: { transactions: number; deletedTransactions: number; importBatches: number; importRows: number };
  dateRange: { from: string; to: string } | null;
}
