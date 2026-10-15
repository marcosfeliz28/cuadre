// Tipos locales del módulo receipt/. Dinero siempre en centavos enteros no negativos.
export type ReceiptCurrency = 'DOP' | 'USD';

export type ReceiptRole =
  | 'item'
  | 'subtotal'
  | 'discount'
  | 'tax'
  | 'tip'
  | 'total'
  | 'unknown'
  | 'unreadable';

export interface ReceiptLine {
  /** Estable: "l" + número de línea (1-based) del texto original; "m#" para líneas añadidas a mano. */
  id: string;
  role: ReceiptRole;
  /** Texto original de la línea, sin modificar. */
  raw: string;
  /** Etiqueta/descripción editable (vacía en líneas ilegibles). */
  description: string;
  /** Importe en centavos (siempre >= 0; el signo se expresa con el rol). */
  amountMinor?: number;
  quantity?: number;
  unitMinor?: number;
  /** Porcentaje impreso en la etiqueta, en puntos básicos (18% = 1800). Informativo. */
  rateBp?: number;
  /** Solo role 'total': 'paid' = "total a pagar/pagado"; 'generic' = "total" a secas. */
  totalKind?: 'paid' | 'generic';
  /** ITBIS/propina "incluido": informativo, no se suma. */
  included?: boolean;
  /** Motivo (ilegibles) o nota (desconocidas con importe, p. ej. pagos). */
  reason?: string;
}

export type ReceiptWarningCode =
  | 'ocrCorrected'
  | 'currencyConflict'
  | 'roleInferred'
  | 'unitPriceMismatch'
  | 'suggestedTipIgnored'
  | 'includedNotSummed';

export interface ReceiptWarning {
  code: ReceiptWarningCode;
  lineId?: string;
  original?: string;
  corrected?: string;
  message: string;
}

export interface ParsedReceipt {
  lines: ReceiptLine[];
  /** Moneda resuelta (detectada o la predeterminada). */
  currency: ReceiptCurrency;
  /** Moneda detectada en el texto; null si no había marca clara. */
  currencyDetected: ReceiptCurrency | null;
  warnings: ReceiptWarning[];
}

export interface ParseOptions {
  defaultCurrency?: ReceiptCurrency;
}

/** Entrada de verify/options: basta con las líneas (posiblemente editadas). */
export interface ReceiptInput {
  lines: ReadonlyArray<ReceiptLine>;
  currency?: ReceiptCurrency;
}
