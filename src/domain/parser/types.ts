import type { Category, Currency, Flow } from '../types';

/** Razón por la que se eligió el flujo. */
export type FlowReason = 'verbo' | 'pestaña activa';

export type ParseWarningCode =
  | 'amount_doubtful'
  | 'amount_invalid'
  | 'amount_negative'
  | 'amount_zero'
  | 'category_ambiguous'
  | 'currency_ambiguous'
  | 'date_invalid'
  | 'empty_input'
  | 'future_date'
  | 'multiple_amounts'
  | 'no_amount'
  | 'separator_ambiguous';

export interface ParseWarning {
  code: ParseWarningCode;
  /** Mensaje genérico en español para la tarjeta de confirmación (nunca incluye montos ni descripciones). */
  message: string;
}

export type ParserCategory = Pick<Category, 'id' | 'name' | 'flow' | 'kind' | 'keywords'>;

export interface ParserContext {
  /** Fecha contable de hoy, YYYY-MM-DD. El parser nunca lee el reloj del sistema. */
  today: string;
  activeFlow: Flow;
  categories: ParserCategory[];
}

export interface CategoryCandidate {
  categoryId: string;
  name: string;
  score: number;
  matchedKeyword: string;
}

export interface ParsedItem {
  flow: Flow;
  flowReason: FlowReason;
  amountMinor: number;
  currency: Currency;
  /** YYYY-MM-DD */
  date: string;
  isRefund: boolean;
  /** Descripción limpia (sin verbo, monto, fecha ni moneda). Puede ser ''. */
  description: string;
  /** Segmento original de la frase que produjo este movimiento. */
  segment: string;
  /** Ordenados por puntaje descendente. Solo categorías del flujo del movimiento. */
  categoryCandidates: CategoryCandidate[];
  /** Texto sugerido para crear una categoría (solo si no hubo coincidencias). La interfaz debe pedir confirmación. */
  unmatchedConcept: string | null;
  warnings: ParseWarning[];
}

export interface ParseResult {
  items: ParsedItem[];
  /** Advertencias globales (sin monto, entrada vacía, monto inválido o en cero). */
  warnings: ParseWarning[];
}
