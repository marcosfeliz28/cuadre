import * as Crypto from 'expo-crypto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { localAccountingDate } from '@/src/domain/date';
import { convertToBaseMinor, DOP_RATE_MICROS } from '@/src/domain/money';
import type { Category, Currency, Flow, Ledger, Transaction } from '@/src/domain/types';
import { getDatabase } from '@/src/data/database';
import {
  createCategory,
  listCategories,
  listLedgers,
  listTransactions,
  setCategoryArchived,
  setTransactionDeleted,
  upsertTransaction,
} from '@/src/data/repository';
import { seedInitialData } from '@/src/data/seed';
import { RefreshSelectionGuard } from '@/src/context/refreshSelection';

export interface TransactionDraft {
  id?: string;
  ledgerId: string;
  flow: Flow;
  date: string;
  currency: Currency;
  amountMinor: number;
  fxRateMicros: number;
  categoryId: string;
  description: string;
  isRefund: boolean;
}

interface AppDataValue {
  loading: boolean;
  error?: string;
  ledgers: Ledger[];
  categories: Category[];
  transactions: Transaction[];
  activeLedgerId: string;
  activeMonth: string;
  setActiveLedgerId: (value: string) => void;
  setActiveMonth: (value: string) => void;
  saveTransaction: (draft: TransactionDraft) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  restoreTransaction: (id: string) => Promise<void>;
  addCategory: (draft: Pick<Category, 'flow' | 'kind' | 'name' | 'icon' | 'color' | 'keywords'>) => Promise<void>;
  archiveCategory: (id: string, archived: boolean) => Promise<void>;
  refresh: () => Promise<void>;
}

const AppDataContext = createContext<AppDataValue | undefined>(undefined);

export function AppDataProvider({ children }: React.PropsWithChildren): React.JSX.Element {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const initialMonth = localAccountingDate().slice(0, 7);
  const [activeLedgerId, setActiveLedgerIdState] = useState('personal');
  const [activeMonth, setActiveMonthState] = useState(initialMonth);
  const [initialized, setInitialized] = useState(false);
  const selection = useRef(new RefreshSelectionGuard({ ledgerId: 'personal', month: initialMonth }));

  const setActiveLedgerId = useCallback((value: string) => {
    selection.current.setLedger(value);
    setActiveLedgerIdState(value);
  }, []);

  const setActiveMonth = useCallback((value: string) => {
    selection.current.setMonth(value);
    setActiveMonthState(value);
  }, []);

  const refresh = useCallback(async () => {
    const requested = selection.current.begin();
    setLoading(true);
    try {
      const db = await getDatabase();
      const [nextLedgers, nextCategories, nextTransactions] = await Promise.all([
        listLedgers(db),
        listCategories(db, requested.ledgerId),
        listTransactions(db, requested.ledgerId, requested.month),
      ]);
      if (selection.current.isCurrent(requested)) {
        setLedgers(nextLedgers);
        setCategories(nextCategories);
        setTransactions(nextTransactions);
        setError(undefined);
      }
    } catch (caught) {
      if (selection.current.isCurrent(requested)) {
        setError(caught instanceof Error ? caught.message : 'No se pudo abrir la base de datos');
      }
    } finally {
      if (selection.current.isCurrent(requested)) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const db = await getDatabase();
        await seedInitialData(db);
        if (active) setInitialized(true);
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'No se pudo inicializar Cuadre');
          setLoading(false);
        }
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (initialized) void refresh();
  }, [activeLedgerId, activeMonth, initialized, refresh]);

  const saveTransaction = useCallback(async (draft: TransactionDraft) => {
    const db = await getDatabase();
    const existing = draft.id ? transactions.find((item) => item.id === draft.id) : undefined;
    const now = new Date().toISOString();
    const rate = draft.currency === 'DOP' ? DOP_RATE_MICROS : draft.fxRateMicros;
    const item: Transaction = {
      id: draft.id ?? Crypto.randomUUID(),
      ledgerId: draft.ledgerId,
      flow: draft.flow,
      date: draft.date,
      currency: draft.currency,
      amountMinor: draft.amountMinor,
      fxRateMicros: rate,
      amountBaseMinor: convertToBaseMinor(draft.amountMinor, rate),
      categoryId: draft.categoryId,
      description: draft.description,
      source: existing?.source ?? 'manual',
      isRefund: draft.isRefund,
      batchId: existing?.batchId,
      recurringId: existing?.recurringId,
      recurringMonth: existing?.recurringMonth,
      rowHash: existing?.rowHash,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      deletedAt: existing?.deletedAt,
    };
    await upsertTransaction(db, item);
    await refresh();
  }, [refresh, transactions]);

  const deleteTransaction = useCallback(async (id: string) => {
    await setTransactionDeleted(await getDatabase(), activeLedgerId, id, true);
    await refresh();
  }, [activeLedgerId, refresh]);

  const restoreTransaction = useCallback(async (id: string) => {
    await setTransactionDeleted(await getDatabase(), activeLedgerId, id, false);
    await refresh();
  }, [activeLedgerId, refresh]);

  const addCategory = useCallback(async (
    draft: Pick<Category, 'flow' | 'kind' | 'name' | 'icon' | 'color' | 'keywords'>,
  ) => {
    await createCategory(await getDatabase(), {
      ...draft,
      id: Crypto.randomUUID(),
      ledgerId: activeLedgerId,
      isArchived: false,
    });
    await refresh();
  }, [activeLedgerId, refresh]);

  const archiveCategory = useCallback(async (id: string, archived: boolean) => {
    await setCategoryArchived(await getDatabase(), activeLedgerId, id, archived);
    await refresh();
  }, [activeLedgerId, refresh]);

  const value = useMemo<AppDataValue>(() => ({
    loading, error, ledgers, categories, transactions, activeLedgerId, activeMonth,
    setActiveLedgerId, setActiveMonth, saveTransaction, deleteTransaction,
    restoreTransaction, addCategory, archiveCategory, refresh,
  }), [
    loading, error, ledgers, categories, transactions, activeLedgerId, activeMonth,
    saveTransaction, deleteTransaction, restoreTransaction, addCategory, archiveCategory, refresh,
  ]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataValue {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData debe usarse dentro de AppDataProvider');
  return value;
}
