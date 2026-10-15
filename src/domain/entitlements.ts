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

// Los builds de desarrollo y el perfil interno de EAS permiten probar Pro.
// El perfil de producción fija explícitamente esta variable en false.
export const DEVELOPMENT_UNLOCK_PRO = (typeof __DEV__ !== 'undefined' && __DEV__)
  || process.env.EXPO_PUBLIC_INTERNAL_PREVIEW === 'true';

export function isFeatureEnabled(feature: Feature, plan: Plan = 'FREE'): boolean {
  return DEVELOPMENT_UNLOCK_PRO || can(plan, feature);
}

export function canReadLedger(): boolean {
  // La caducidad de Pro nunca oculta el historial que ya pertenece al usuario.
  return true;
}

export function canWriteLedger(ledgerId: string, plan: Plan = 'FREE'): boolean {
  return ledgerId !== 'business' || isFeatureEnabled('businessLedger', plan);
}

