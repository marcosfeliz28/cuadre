import type { Plan } from './types';

export type Feature =
  | 'personalLedger'
  | 'businessLedger'
  | 'manualEntry'
  | 'naturalEntry'
  | 'backup'
  | 'spreadsheetImport'
  | 'receiptOcr'
  | 'recurring'
  | 'budgets'
  | 'excelReports'
  | 'cloudAi';

const FREE_FEATURES = new Set<Feature>([
  'personalLedger',
  'manualEntry',
  'naturalEntry',
  'backup',
]);

export function can(plan: Plan, feature: Feature): boolean {
  return plan === 'PRO' || FREE_FEATURES.has(feature);
}

// Solo los builds de desarrollo desbloquean funciones Pro sin compras reales.
export const DEVELOPMENT_UNLOCK_PRO = typeof __DEV__ !== 'undefined' && __DEV__;

export function isFeatureEnabled(feature: Feature, plan: Plan = 'FREE'): boolean {
  return DEVELOPMENT_UNLOCK_PRO || can(plan, feature);
}

