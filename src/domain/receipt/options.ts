import { assertMoneyMinor } from '../money';
import { computeComponents } from './sums';
import type { ReceiptCurrency, ReceiptInput, ReceiptLine } from './types';

export type SelectionInput = ReadonlyArray<string> | ReadonlySet<string>;

export interface OptionWarning {
  code:
    | 'noTotal'
    | 'totalMismatch'
    | 'omitsTaxesAndTip'
    | 'partialSelection'
    | 'noItemsSelected'
    | 'negativeResult';
  message: string;
  /** Centavos relevantes (diferencia, monto omitido...). */
  amountMinor?: number;
}

export interface TotalOnlyOption {
  kind: 'totalOnly';
  available: boolean;
  /** Null si el recibo no trae total: no se inventa. */
  amountMinor: number | null;
  warnings: OptionWarning[];
}

export interface ItemsWithChargesOption {
  kind: 'itemsWithCharges';
  available: boolean;
  amountMinor: number | null;
  components: { itemsMinor: number; taxMinor: number; tipMinor: number; discountMinor: number };
  /** Comparación con el total declarado: null si no hay total. */
  matchesTotal: boolean | null;
  differenceMinor: number | null;
  warnings: OptionWarning[];
}

export interface SelectedItemsOption {
  kind: 'selectedItems';
  available: boolean;
  amountMinor: number | null;
  selectedIds: string[];
  omittedMinor: number;
  warnings: OptionWarning[];
}

export interface RegistrationOptions {
  currency: ReceiptCurrency;
  totalOnly: TotalOnlyOption;
  itemsWithCharges: ItemsWithChargesOption;
  selectedItems: SelectedItemsOption;
}

export interface RegistrationConfig {
  /** Tolerancia para comparar la opción 2 con el total (por defecto 2 centavos). */
  toleranceMinor?: number;
}

function toSet(selection: SelectionInput | undefined): ReadonlySet<string> | undefined {
  if (selection === undefined) return undefined;
  return selection instanceof Set ? selection : new Set(selection);
}

function itemsWithAmount(lines: ReadonlyArray<ReceiptLine>): Array<ReceiptLine & { amountMinor: number }> {
  return lines.filter(
    (l): l is ReceiptLine & { amountMinor: number } => l.role === 'item' && typeof l.amountMinor === 'number',
  );
}

/**
 * Las tres opciones de registro, en centavos enteros. Función pura: se recalcula llamándola de nuevo
 * con las líneas editadas o con otra selección. `selection` (ids de ítems) solo afecta la opción 3;
 * si se omite, se consideran seleccionados todos los ítems.
 */
export function registrationOptions(
  input: ReceiptInput,
  selection?: SelectionInput,
  config: RegistrationConfig = {},
): RegistrationOptions {
  const tol = config.toleranceMinor ?? 2;
  const c = computeComponents(input.lines);

  const totalWarnings: OptionWarning[] = [];
  if (c.totalMinor === null) {
    totalWarnings.push({ code: 'noTotal', message: 'El recibo no trae un total legible; escríbelo a mano o usa otra opción.' });
  }
  const totalOnly: TotalOnlyOption = {
    kind: 'totalOnly',
    available: c.totalMinor !== null,
    amountMinor: c.totalMinor,
    warnings: totalWarnings,
  };

  const items = itemsWithAmount(input.lines);
  const option2Warnings: OptionWarning[] = [];
  const raw = c.itemsMinor + c.taxMinor + c.tipMinor - c.discountMinor;
  let amount2: number | null = raw;
  if (raw < 0) {
    amount2 = null;
    option2Warnings.push({ code: 'negativeResult', message: 'El descuento supera a ítems, impuesto y propina; revisa los importes.', amountMinor: -raw });
  } else {
    assertMoneyMinor(raw);
  }
  let matchesTotal: boolean | null = null;
  let differenceMinor: number | null = null;
  if (c.totalMinor === null) {
    option2Warnings.push({ code: 'noTotal', message: 'No hay total para comprobar la suma.' });
  } else if (amount2 !== null) {
    differenceMinor = c.totalMinor - amount2;
    matchesTotal = Math.abs(differenceMinor) <= tol;
    if (!matchesTotal) {
      option2Warnings.push({
        code: 'totalMismatch',
        message: 'ítems + impuesto + propina − descuento no coincide con el total del recibo.',
        amountMinor: Math.abs(differenceMinor),
      });
    }
  }
  const itemsWithCharges: ItemsWithChargesOption = {
    kind: 'itemsWithCharges',
    available: amount2 !== null && amount2 > 0 && items.length > 0,
    amountMinor: amount2,
    components: { itemsMinor: c.itemsMinor, taxMinor: c.taxMinor, tipMinor: c.tipMinor, discountMinor: c.discountMinor },
    matchesTotal,
    differenceMinor,
    warnings: option2Warnings,
  };

  const chosen = toSet(selection);
  const selected = items.filter((l) => chosen === undefined || chosen.has(l.id));
  const selectedSum = selected.reduce((sum, l) => sum + l.amountMinor, 0);
  const omitted = c.taxMinor + c.tipMinor;
  const option3Warnings: OptionWarning[] = [
    {
      code: 'omitsTaxesAndTip',
      message: 'Esta opción omite impuestos y propina: el monto registrado será menor que lo pagado.',
      amountMinor: omitted,
    },
  ];
  if (selected.length === 0) {
    option3Warnings.push({ code: 'noItemsSelected', message: 'No hay ítems seleccionados.' });
  } else if (selected.length < items.length) {
    option3Warnings.push({
      code: 'partialSelection',
      message: 'Solo se suman los ítems seleccionados.',
      amountMinor: c.itemsMinor - selectedSum,
    });
  }
  const selectedItems: SelectedItemsOption = {
    kind: 'selectedItems',
    available: selected.length > 0,
    amountMinor: selected.length > 0 ? selectedSum : null,
    selectedIds: selected.map((l) => l.id),
    omittedMinor: omitted,
    warnings: option3Warnings,
  };

  return {
    currency: input.currency ?? 'DOP',
    totalOnly,
    itemsWithCharges,
    selectedItems,
  };
}
