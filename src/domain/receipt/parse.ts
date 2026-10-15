import { classifyLabel, extractRateBp, normalizeLabel } from './labels';
import { extractTrailingAmount, hasJunkNumber, parseStrictAmount } from './numbers';
import type {
  ParseOptions,
  ParsedReceipt,
  ReceiptCurrency,
  ReceiptLine,
  ReceiptWarning,
} from './types';

const CUR_SYMBOL_END = /(?:RD\$|US\$|USD|DOP|\$)$/i;

function detectCurrency(text: string): { detected: ReceiptCurrency | null; conflict: boolean } {
  const dop = /RD\s?\$|\bDOP\b|\bpesos?\b/i.test(text);
  const usd = /US\s?\$|\bUSD\b|\bd[oó]lares?\b|\bdollars?\b/i.test(text);
  if (dop && usd) return { detected: null, conflict: true };
  if (usd) return { detected: 'USD', conflict: false };
  if (dop) return { detected: 'DOP', conflict: false };
  return { detected: null, conflict: false };
}

function splitQuantity(
  head: string,
  amountMinor: number,
  lineId: string,
  warnings: ReceiptWarning[],
): { description: string; quantity?: number; unitMinor?: number } {
  const trailing = /^(.*?)\s*(\d+(?:[.,]\d+)?)\s*[xX*@]\s*(\S+)$/.exec(head);
  if (trailing && trailing[2] && trailing[3]) {
    const unit = parseStrictAmount(trailing[3].replace(CUR_SYMBOL_END, '').replace(/^(?:RD\$|US\$|\$)/i, ''));
    if (unit) {
      const quantity = Number(trailing[2].replace(',', '.'));
      const description = (trailing[1] ?? '').trim() || head;
      if (Number.isInteger(quantity) && quantity * unit.minor !== amountMinor) {
        warnings.push({
          code: 'unitPriceMismatch',
          lineId,
          message: 'Cantidad por precio unitario no coincide con el importe de la línea.',
        });
      }
      return { description, quantity, unitMinor: unit.minor };
    }
  }
  const leadingX = /^(\d+(?:[.,]\d+)?)\s*[xX*]\s*(\S.*)$/.exec(head);
  if (leadingX && leadingX[1] && leadingX[2]) {
    return { description: leadingX[2].trim(), quantity: Number(leadingX[1].replace(',', '.')) };
  }
  const leadingPlain = /^(\d{1,3})\s+(?=\p{L})(.+)$/u.exec(head);
  if (leadingPlain && leadingPlain[1] && leadingPlain[2]) {
    return { description: leadingPlain[2].trim(), quantity: Number(leadingPlain[1]) };
  }
  return { description: head };
}

function isGarbage(text: string): boolean {
  if (text.length < 4) return false;
  const odd = text.replace(/[\p{L}\p{N}\s.,:\-$%/()]/gu, '');
  return odd.length / text.length > 0.3;
}

function parseLine(raw: string, index: number, warnings: ReceiptWarning[]): ReceiptLine | null {
  const text = raw.trim();
  if (!text || !/[\p{L}\p{N}]/u.test(text)) return null;
  const id = `l${index + 1}`;

  const canGroup = (headTokens: string[]): boolean => {
    const head = headTokens.join(' ');
    if (CUR_SYMBOL_END.test(head)) return true;
    const cls = classifyLabel(normalizeLabel(head));
    return cls !== null && (cls.role === 'total' || cls.role === 'subtotal' || cls.role === 'discount');
  };
  const ext = extractTrailingAmount(text, canGroup);
  const amount = ext.amount;

  if (amount) {
    const cls = classifyLabel(normalizeLabel(ext.head));
    if (amount.bare && !ext.currencyMark && !cls) {
      // Entero pelado sin moneda ni etiqueta financiera: mesa, factura, referencia...
      return { id, role: 'unknown', raw, description: text };
    }
    if (amount.corrected) {
      warnings.push({
        code: 'ocrCorrected',
        lineId: id,
        original: amount.original,
        corrected: amount.normalized,
        message: 'Cifra corregida por confusión típica de OCR; revísala.',
      });
    }
    const base: ReceiptLine = { id, role: 'item', raw, description: ext.head, amountMinor: amount.minor };
    if (cls) {
      if (cls.role === 'unknown') {
        base.role = 'unknown';
        if (cls.note) base.reason = cls.note;
        if (cls.note === 'suggestedTip') {
          warnings.push({
            code: 'suggestedTipIgnored',
            lineId: id,
            message: 'Propina sugerida/voluntaria: se conserva pero no se suma al total.',
          });
        }
        return base;
      }
      base.role = cls.role;
      if (cls.totalKind) base.totalKind = cls.totalKind;
      if (cls.included) {
        base.included = true;
        warnings.push({
          code: 'includedNotSummed',
          lineId: id,
          message: 'Línea marcada como incluida: se conserva pero no se suma.',
        });
      }
      const rate = extractRateBp(ext.head);
      if (rate !== undefined) base.rateBp = rate;
      return base;
    }
    if (amount.negative) {
      base.role = 'discount';
      return base;
    }
    if (!ext.head) {
      base.role = 'unknown';
      return base;
    }
    const parts = splitQuantity(ext.head, amount.minor, id, warnings);
    base.description = parts.description;
    if (parts.quantity !== undefined) base.quantity = parts.quantity;
    if (parts.unitMinor !== undefined) base.unitMinor = parts.unitMinor;
    return base;
  }

  const clsNoAmount = classifyLabel(normalizeLabel(text));
  if (clsNoAmount && clsNoAmount.role !== 'unknown') {
    return { id, role: 'unreadable', raw, description: '', reason: 'labelWithoutAmount' };
  }
  if (ext.junk || hasJunkNumber(text)) {
    return { id, role: 'unreadable', raw, description: '', reason: 'garbledNumber' };
  }
  if (isGarbage(text)) {
    return { id, role: 'unreadable', raw, description: '', reason: 'garbage' };
  }
  return { id, role: 'unknown', raw, description: text };
}

/**
 * Posición/aritmética: si hay un "total" genérico seguido de otro total y no existe línea de subtotal,
 * el primero es en realidad el subtotal (p. ej. TOTAL / ITBIS / PROPINA / TOTAL A PAGAR).
 */
function inferRoles(lines: ReceiptLine[], warnings: ReceiptWarning[]): void {
  if (lines.some((l) => l.role === 'subtotal')) return;
  const totalIdx = lines.map((l, i) => (l.role === 'total' ? i : -1)).filter((i) => i >= 0);
  if (totalIdx.length < 2) return;
  const last = totalIdx[totalIdx.length - 1];
  for (const i of totalIdx) {
    const line = lines[i];
    if (!line || i === last || line.totalKind !== 'generic') continue;
    line.role = 'subtotal';
    delete line.totalKind;
    warnings.push({
      code: 'roleInferred',
      lineId: line.id,
      message: 'Un "total" seguido de otro total se interpretó como subtotal; puedes cambiar su rol.',
    });
  }
}

export function parseReceipt(text: string, opts: ParseOptions = {}): ParsedReceipt {
  const warnings: ReceiptWarning[] = [];
  const lines: ReceiptLine[] = [];
  text.split(/\r?\n/).forEach((rawLine, index) => {
    const line = parseLine(rawLine, index, warnings);
    if (line) lines.push(line);
  });
  inferRoles(lines, warnings);
  const { detected, conflict } = detectCurrency(text);
  if (conflict) {
    warnings.push({
      code: 'currencyConflict',
      message: 'El texto menciona pesos y dólares; confirma la moneda del recibo.',
    });
  }
  return {
    lines,
    currency: detected ?? opts.defaultCurrency ?? 'DOP',
    currencyDetected: detected,
    warnings,
  };
}
