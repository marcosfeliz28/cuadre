import { normalizeConcept } from './text';
import type { CandidateRow, HashFn, HashedRow } from './types';

function conceptForHash(description: string): string {
  return normalizeConcept(description).replace(/\|/g, ' ');
}

function baseParts(row: CandidateRow): string[] {
  return [
    row.date ?? '',
    conceptForHash(row.description),
    String(row.amountMinor),
    row.currency,
    row.isRefund ? '1' : '0',
  ];
}

/**
 * Cadena exacta que se hashea para rowHash:
 * `fecha|concepto normalizado|amountMinor|moneda|isRefund(0/1)|ocurrencia` (ocurrencia desde 1).
 * Es parte del contrato: cambiarla invalida los rowHash ya guardados.
 */
export function buildRowHashInput(row: CandidateRow, occurrence: number): string {
  return [...baseParts(row), String(occurrence)].join('|');
}

/**
 * rowHash de cada candidato. La ocurrencia cuenta, en orden de fila, las filas idénticas
 * (misma fecha, concepto normalizado, monto, moneda y isRefund) dentro del archivo, de modo que
 * dos cuadres que se solapan generan los mismos hashes y las repeticiones legítimas no colisionan.
 * Se cuentan todos los candidatos, estén o no sugeridos como total, para que el hash no dependa
 * de lo que el usuario excluya.
 */
export function computeRowHashes(candidates: readonly CandidateRow[], hash: HashFn): HashedRow[] {
  const seen = new Map<string, number>();
  return [...candidates]
    .sort((a, b) => a.rowIndex - b.rowIndex)
    .map((row) => {
      const key = baseParts(row).join('|');
      const occurrence = (seen.get(key) ?? 0) + 1;
      seen.set(key, occurrence);
      return { ...row, rowHash: hash(buildRowHashInput(row, occurrence)) };
    });
}

/** Forma canónica del contenido: una línea por candidato en orden de fila. Sin nombre de archivo. */
export function canonicalContent(candidates: readonly CandidateRow[]): string {
  const lines = [...candidates]
    .sort((a, b) => a.rowIndex - b.rowIndex)
    .map((row) => baseParts(row).join('|'));
  return ['cuadre-import-content-v1', ...lines].join('\n');
}

/**
 * Huella semántica de las filas normalizadas (NO es el contentHash del archivo: ese es el SHA-256 de los
 * bytes originales que pasa la app como `fileContentHash`). Depende del mapeo y de dateOrder.
 */
export function computeContentHash(candidates: readonly CandidateRow[], hash: HashFn): string {
  return hash(canonicalContent(candidates));
}
