import type { ValidationIssue } from './types';

export type BackupErrorCode =
  | 'CORRUPT_FILE'
  | 'WRONG_PASSWORD_OR_TAMPERED'
  | 'UNKNOWN_FORMAT'
  | 'FUTURE_FORMAT_VERSION'
  | 'FUTURE_SCHEMA_VERSION'
  | 'UNSUPPORTED_ALGORITHM'
  | 'SNAPSHOT_INVALID'
  | 'MIGRATION_FAILED'
  | 'EMPTY_PASSWORD'
  | 'INVALID_ARGUMENT'
  | 'CRYPTO_FAILURE'
  | 'RESTORE_CONFLICT';

const MESSAGES: Record<BackupErrorCode, string> = {
  CORRUPT_FILE: 'El archivo de respaldo está dañado o incompleto. No se modificó ningún dato.',
  WRONG_PASSWORD_OR_TAMPERED:
    'No se pudo abrir el respaldo: la contraseña es incorrecta o el archivo fue alterado. No se modificó ningún dato.',
  UNKNOWN_FORMAT: 'Este archivo no es un respaldo de Cuadre. No se modificó ningún dato.',
  FUTURE_FORMAT_VERSION:
    'Este respaldo usa un formato más nuevo que el de esta versión de Cuadre. Actualiza la app para restaurarlo. No se modificó ningún dato.',
  FUTURE_SCHEMA_VERSION:
    'Este respaldo fue creado con una versión más nueva de Cuadre. Actualiza la app para restaurarlo. No se modificó ningún dato.',
  UNSUPPORTED_ALGORITHM:
    'El respaldo usa un método de cifrado que este dispositivo no soporta. No se modificó ningún dato.',
  SNAPSHOT_INVALID:
    'El respaldo contiene datos inconsistentes y fue rechazado por completo. No se modificó ningún dato.',
  MIGRATION_FAILED:
    'No se pudo actualizar el respaldo a la versión actual de los datos. No se modificó ningún dato.',
  EMPTY_PASSWORD: 'La contraseña no puede estar vacía.',
  INVALID_ARGUMENT: 'Argumento inválido para la operación de respaldo.',
  CRYPTO_FAILURE: 'Falló la operación de cifrado del dispositivo. No se modificó ningún dato.',
  RESTORE_CONFLICT:
    'Los datos del respaldo y los actuales no se pueden combinar de forma segura. No se modificó ningún dato.',
};

export interface BackupErrorDetails {
  /** Versión encontrada y soportada (solo números, sin contenido del usuario). */
  found?: number;
  supported?: number;
  /** Problemas de validación: solo posiciones y campos, nunca valores. */
  issues?: ValidationIssue[];
}

/** Error tipado del módulo. El mensaje nunca incluye datos financieros ni contraseñas. */
export class BackupError extends Error {
  readonly code: BackupErrorCode;
  readonly details: BackupErrorDetails;

  constructor(code: BackupErrorCode, details: BackupErrorDetails = {}) {
    super(MESSAGES[code]);
    this.name = 'BackupError';
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, BackupError.prototype);
  }
}

export function isBackupError(error: unknown): error is BackupError {
  return error instanceof BackupError;
}
