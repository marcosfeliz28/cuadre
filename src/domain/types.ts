export type Flow = 'expense' | 'income';
export type CategoryKind = 'fixed' | 'variable';
export type Currency = 'DOP' | 'USD';
export type TransactionSource = 'manual' | 'voice' | 'text' | 'excel' | 'image';
export type Plan = 'FREE' | 'PRO';

export interface Ledger {
  id: string;
  name: string;
  createdAt: string;
}

export interface Category {
  id: string;
  ledgerId: string;
  flow: Flow;
  kind: CategoryKind;
  name: string;
  icon: string;
  color: string;
  keywords: string[];
  isArchived: boolean;
}

export interface Transaction {
  id: string;
  ledgerId: string;
  flow: Flow;
  date: string;
  currency: Currency;
  amountMinor: number;
  fxRateMicros: number;
  amountBaseMinor: number;
  categoryId: string;
  description: string;
  source: TransactionSource;
  isRefund: boolean;
  batchId?: string;
  recurringId?: string;
  recurringMonth?: string;
  rowHash?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface CategoryTotal {
  categoryId: string;
  amountBaseMinor: number;
  transactionCount: number;
}

export interface MonthlySummary {
  incomeBaseMinor: number;
  fixedExpenseBaseMinor: number;
  variableExpenseBaseMinor: number;
  netBaseMinor: number;
}

export interface CurrencyFlowSummary {
  currency: Currency;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

export interface ImportBatch {
  id: string; ledgerId: string; contentHash: string; fileName: string;
  dateFrom?: string; dateTo?: string; totalBaseMinor: number; rowCount: number;
  createdAt: string; revertedAt?: string;
}

export interface ImportRow {
  id: string; batchId: string; ledgerId: string; rowIndex: number; rowHash: string;
  date?: string; description: string; currency: Currency; amountMinor: number;
  isRefund: boolean; status: 'pending' | 'included' | 'excluded' | 'reverted';
}

export interface RecurringRule {
  id: string; ledgerId: string; flow: Flow; categoryId: string; currency: Currency;
  amountMinor: number; dayOfMonth: number; startDate: string; endDate?: string; isActive: boolean;
}

export interface Budget {
  id: string; ledgerId: string; categoryId: string; monthlyLimitBaseMinor: number;
}

export interface AppSettings {
  baseCurrency: 'DOP';
  locale: 'es-DO';
  lockEnabled: boolean;
  aiConsent: boolean;
  lastBackupAt?: string;
  schemaVersion: number;
}

