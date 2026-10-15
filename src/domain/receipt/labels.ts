import type { ReceiptRole } from './types';

export interface LabelClass {
  role: ReceiptRole;
  totalKind?: 'paid' | 'generic';
  included?: boolean;
  /** Nota para líneas 'unknown' reconocidas (pago, propina sugerida). */
  note?: 'payment' | 'suggestedTip';
}

const TOTAL_PAID =
  /^(total (a )?(pagar|pagado|cobrar|cobrado|general|neto|final|factura|debitado|transferido)|(monto|importe) (a pagar|total|pagado|transferido|debitado|enviado)|monto|a pagar|grand total|amount due|total due|balance due|amount paid|total paid|total amount)$/;
const TOTAL_GENERIC = /^total$/;
const SUBTOTAL = /^sub ?total( (bruto|neto|general|parcial|gravado))?$/;
const DISCOUNT = /^(descuento|desc|dscto|dto|discount|rebaja|cupon|coupon)( \w+){0,3}$/;
const TAX = /^(total )?(itbis|impuestos?|tax|vat|iva|imp)( (general|de venta|sobre ventas|total))?$/;
const TIP =
  /^((total )?(propina|tip|gratuity|servicio|serv|service)( (legal|de ley|ley|charge|cargo))*|cargo por servicio|ley|ley de propina|propina ley)$/;
const SUGGESTED = /^(propina|tip|gratuity|servicio) (sugerida|voluntaria|opcional|suggested|optional)$|^(suggested|optional) (tip|gratuity)$/;
const PAYMENT =
  /^(efectivo|cash|cambio|vuelto|devuelta|change|tarjeta( de (credito|debito))?|card|visa|mastercard|master card|amex|credito|debito|recibido|monto recibido|su pago|pago|pago (en|con) (efectivo|tarjeta)|tendered|cash tendered|puntos acumulados)$/;

const INCLUDED_WORDS = /\b(incluid[oa]s?|incl|inc)\b/g;
const CURRENCY_WORDS = /\b(rd|us|usd|dop|pesos|dolares|dollars)\b/g;

/** Minúsculas, sin acentos, sin porcentajes ni cifras sueltas ni monedas. Solo para clasificar. */
export function normalizeLabel(head: string): string {
  return head
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\(?\s*\d+(?:[.,]\d+)?\s*%\s*\)?/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b\d+\b/g, ' ')
    .replace(CURRENCY_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Clasifica por la etiqueta COMPLETA (no por contener la palabra): "Total Energies" o "Balance Bar"
 * no coinciden con ninguna etiqueta de total y quedan como ítems.
 */
export function classifyLabel(normalized: string): LabelClass | null {
  if (!normalized) return null;
  const included = /\b(incluid[oa]s?|incl|inc)\b/.test(normalized);
  const n = normalized.replace(INCLUDED_WORDS, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return null;
  if (SUGGESTED.test(n)) return { role: 'unknown', note: 'suggestedTip' };
  if (TOTAL_PAID.test(n)) return { role: 'total', totalKind: 'paid' };
  if (TOTAL_GENERIC.test(n)) return { role: 'total', totalKind: 'generic' };
  if (SUBTOTAL.test(n)) return { role: 'subtotal' };
  if (DISCOUNT.test(n)) return { role: 'discount' };
  if (TAX.test(n)) return included ? { role: 'tax', included: true } : { role: 'tax' };
  if (TIP.test(n)) return included ? { role: 'tip', included: true } : { role: 'tip' };
  if (PAYMENT.test(n)) return { role: 'unknown', note: 'payment' };
  return null;
}

export function extractRateBp(head: string): number | undefined {
  const match = /(\d{1,3}(?:[.,]\d{1,2})?)\s*%/.exec(head);
  if (!match || !match[1]) return undefined;
  const text = match[1].replace(',', '.');
  const [whole = '0', frac = ''] = text.split('.');
  return Number(whole) * 100 + Number((frac + '00').slice(0, 2));
}
