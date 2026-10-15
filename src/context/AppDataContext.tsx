import * as Crypto from 'expo-crypto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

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
  const [activeLedgerId, setActiveLedgerId] = useState('personal');
  const [activeMonth, setActiveMonth] = useState(localAccountingDate().slice(0, 7));

  const refresh = useCallback(async () => {
    try {
      const db = await getDatabase();
      const [nextLedgers, nextCategories, nextTransactions] = await Promise.all([
        listLedgers(db),
        listCategories(db, activeLedgerId),
        listTransactions(db, activeLedgerId, activeMonth),
      ]);
      setLedgers(nextLedgers);
      setCategories(nextCategories);
      setTransactions(nextTransactions);
      setError(undefined);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo abrir la base de datos');
    } finally {
      setLoading(false);
    }
  }, [activeLedgerId, activeMonth]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const db = await getDatabase();
        await seedInitialData(db);
        if (active) await refresh();
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'No se pudo inicializar Cuadre');
          setLoading(false);
        }
      }
    })();
    return () => { active = false; };
  }, [refresh]);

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
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await upsertTransaction(db, item);
    await refresh();
  }, [refresh, transactions]);

  const deleteTransaction = useCallback(async (id: string) => {
    await setTransactionDeleted(await getDatabase(), id, true);
    await refresh();
  }, [refresh]);

  const restoreTransaction = useCallback(async (id: string) => {
    await setTransactionDeleted(await getDatabase(), id, false);
    await refresh();
  }, [refresh]);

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
    await setCategoryArchived(await getDatabase(), id, archived);
    await refresh();
  }, [refresh]);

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
