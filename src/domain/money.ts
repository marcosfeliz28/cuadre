import type { Currency, Transaction } from './types';

export const RATE_SCALE = 1_000_000;
export const DOP_RATE_MICROS = RATE_SCALE;
export const MAX_SAFE_MINOR = 9_000_000_000_000;

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(`${label} debe ser un entero seguro`);
}

export function assertMoneyMinor(value: number): void {
  assertSafeInteger(value, 'amountMinor');
  if (value < 0 || value > MAX_SAFE_MINOR) throw new Error('amountMinor fuera de rango');
}

export function parseAmountToMinor(input: string): number {
  const cleaned = input.trim().replace(/(?:RD\$|US\$|USD|DOP|\$|\s)/gi, '');
  if (!cleaned || !/[0-9]/.test(cleaned)) throw new Error('Monto inválido');

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  const separatorIndex = Math.max(lastComma, lastDot);
  let integerPart = cleaned;
  let decimalPart = '';

  if (separatorIndex >= 0) {
    const suffix = cleaned.slice(separatorIndex + 1).replace(/\D/g, '');
    const hasExplicitDecimals = suffix.length > 0 && suffix.length <= 2;
    if (hasExplicitDecimals) {
      integerPart = cleaned.slice(0, separatorIndex);
      decimalPart = suffix;
    }
  }

  const integerDigits = integerPart.replace(/\D/g, '');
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
  const numerator = BigInt(amountMinor) * BigInt(fxRateMicros);
  const rounded = (numerator + BigInt(RATE_SCALE / 2)) / BigInt(RATE_SCALE);
  if (rounded > BigInt(MAX_SAFE_MINOR)) throw new Error('Conversión fuera de rango');
  return Number(rounded);
}

export function rateToMicros(rate: string): number {
  const minor = parseAmountToMinor(rate);
  const micros = BigInt(minor) * 10_000n;
  if (micros > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Tasa fuera de rango');
  return Number(micros);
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

