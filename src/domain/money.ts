import type { Currency, Transaction } from './types';

export const RATE_SCALE = 1_000_000;
export const DOP_RATE_MICROS = RATE_SCALE;
export const MAX_RATE_MICROS = 1_000 * RATE_SCALE;
export const MAX_SAFE_MINOR = 9_000_000_000_000;

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(`${label} debe ser un entero seguro`);
}

export function assertMoneyMinor(value: number): void {
  assertSafeInteger(value, 'amountMinor');
  if (value < 0 || value > MAX_SAFE_MINOR) throw new Error('amountMinor fuera de rango');
}

export function parseAmountToMinor(input: string): number {
  let cleaned = input.trim();
  cleaned = cleaned.replace(/^(?:RD\$|US\$|USD|DOP|\$)\s*/i, '');
  cleaned = cleaned.replace(/\s*(?:USD|DOP)$/i, '');
  if (!cleaned || !/^[0-9., ]+$/.test(cleaned)) throw new Error('Monto inválido');

  let integerDigits: string;
  let decimalPart = '';
  const plain = /^\d+$/;
  const simpleDecimal = /^(\d+)[.,](\d{1,2})$/;
  const usGrouped = /^(\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/;
  const euGrouped = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/;
  const spaceGrouped = /^(\d{1,3}(?: \d{3})+)(?:[.,](\d{1,2}))?$/;
  const decimalMatch = cleaned.match(simpleDecimal);
  const groupedMatch = cleaned.match(usGrouped) ?? cleaned.match(euGrouped) ?? cleaned.match(spaceGrouped);

  if (plain.test(cleaned)) {
    integerDigits = cleaned;
  } else if (decimalMatch) {
    integerDigits = decimalMatch[1] ?? '';
    decimalPart = decimalMatch[2] ?? '';
  } else if (groupedMatch) {
    integerDigits = (groupedMatch[1] ?? '').replace(/[,. ]/g, '');
    decimalPart = groupedMatch[2] ?? '';
  } else {
    throw new Error('Formato de monto inválido');
  }

  if (!integerDigits) throw new Error('Monto inválido');
  const whole = BigInt(integerDigits);
  const cents = BigInt((decimalPart + '00').slice(0, 2));
  const result = whole * 100n + cents;
  if (result > BigInt(MAX_SAFE_MINOR)) throw new Error('Monto fuera de rango');
  return Number(result);
}

export function convertToBaseMinor(amountMinor: number, fxRateMicros: number): number {
  assertMoneyMinor(amountMinor);
  assertSafeInteger(fxRateMicros, 'fxRateMicros');
  if (fxRateMicros <= 0) throw new Error('La tasa debe ser mayor que cero');
  if (fxRateMicros > MAX_RATE_MICROS) throw new Error('Tasa fuera de rango');
  const numerator = BigInt(amountMinor) * BigInt(fxRateMicros);
  const rounded = (numerator + BigInt(RATE_SCALE / 2)) / BigInt(RATE_SCALE);
  if (rounded > BigInt(MAX_SAFE_MINOR)) throw new Error('Conversión fuera de rango');
  return Number(rounded);
}

export function rateToMicros(rate: string): number {
  const match = rate.trim().match(/^(\d+)(?:[.,](\d{1,6}))?$/);
  if (!match) throw new Error('Formato de tasa inválido');
  const whole = BigInt(match[1] ?? '0');
  const fraction = BigInt((match[2] ?? '').padEnd(6, '0'));
  const micros = whole * BigInt(RATE_SCALE) + fraction;
  if (micros <= 0n) throw new Error('La tasa debe ser mayor que cero');
  if (micros > BigInt(MAX_RATE_MICROS)) throw new Error('Tasa fuera de rango');
  return Number(micros);
}

export function formatRateMicros(fxRateMicros: number): string {
  assertSafeInteger(fxRateMicros, 'fxRateMicros');
  if (fxRateMicros <= 0) throw new Error('La tasa debe ser mayor que cero');
  if (fxRateMicros > MAX_RATE_MICROS) throw new Error('Tasa fuera de rango');
  const whole = Math.floor(fxRateMicros / RATE_SCALE);
  const fraction = String(fxRateMicros % RATE_SCALE).padStart(6, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : String(whole);
}

export function signedBaseAmount(transaction: Pick<Transaction, 'amountBaseMinor' | 'isRefund'>): number {
  return transaction.isRefund ? -transaction.amountBaseMinor : transaction.amountBaseMinor;
}

export function formatMoney(amountMinor: number, currency: Currency = 'DOP'): string {
  assertSafeInteger(amountMinor, 'Monto');
  return new Intl.NumberFormat('es-DO', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amountMinor / 100);
}

/**
 * Convierte parte entera + fracción (solo dígitos ASCII) a centavos con aritmética entera (BigInt).
 * Redondeo mitad hacia arriba sobre el tercer decimal; `extra` indica más de 2 decimales reales.
 * Devuelve null si el resultado supera MAX_SAFE_MINOR.
 */
export function decimalDigitsToMinor(
  intDigits: string,
  fracDigits: string,
): { minor: number; extra: boolean } | null {
  if (!/^\d*$/.test(intDigits) || !/^\d*$/.test(fracDigits)) throw new Error('Dígitos inválidos');
  const frac = fracDigits.replace(/0+$/, '');
  const whole = BigInt(intDigits === '' ? '0' : intDigits);
  const cents = BigInt((frac + '00').slice(0, 2));
  let total = whole * 100n + cents;
  if (frac.length > 2 && frac.charCodeAt(2) - 48 >= 5) total += 1n;
  if (total > BigInt(MAX_SAFE_MINOR)) return null;
  return { minor: Number(total), extra: frac.length > 2 };
}

/** Porcentaje entero de un monto en centavos, redondeo mitad hacia arriba, aritmética entera. */
export function percentOfMinor(baseMinor: number, percent: number): number {
  assertSafeInteger(baseMinor, 'baseMinor');
  if (Math.abs(baseMinor) > MAX_SAFE_MINOR) throw new Error('baseMinor fuera de rango');
  assertSafeInteger(percent, 'percent');
  if (percent < 0) throw new Error('percent no puede ser negativo');
  // Base con signo posible (p. ej. subtotal tras un descuento mayor): división hacia abajo (floor).
  const numerator = BigInt(baseMinor) * BigInt(percent) + 50n;
  let result = numerator / 100n;
  if (numerator < 0n && numerator % 100n !== 0n) result -= 1n;
  return Number(result);
}

/** Razón parte/base en puntos básicos (10 000 = 100 %), mitad hacia arriba, aritmética entera. */
export function ratioBasisPoints(partMinor: number, baseMinor: number): number {
  assertMoneyMinor(partMinor);
  assertMoneyMinor(baseMinor);
  if (baseMinor === 0) throw new Error('La base no puede ser cero');
  return Number((BigInt(partMinor) * 10_000n + BigInt(Math.floor(baseMinor / 2))) / BigInt(baseMinor));
}

