import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DonutChart } from '@/src/components/DonutChart';
import { ErrorState } from '@/src/components/ErrorState';
import { useAppData } from '@/src/context/AppDataContext';
import { monthlySummary, monthlySummaryByCurrency, totalsByCategory } from '@/src/domain/aggregates';
import { isFeatureEnabled } from '@/src/domain/entitlements';
import { formatMoney } from '@/src/domain/money';
import type { Category, Flow } from '@/src/domain/types';
import { TransactionModal } from '@/src/features/transactions/TransactionModal';
import { t } from '@/src/i18n';

type ViewMode = 'expense' | 'income' | 'balance';

function moveMonth(month: string, delta: number): string {
  const [yearText, monthText] = month.split('-');
  const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(month: string): string {
  const [year = 2000, value = 1] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-DO', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, value - 1, 1)));
}

export function HomeScreen(): React.JSX.Element {
  const {
    loading, error, ledgers, categories, transactions, activeLedgerId, activeMonth,
    setActiveLedgerId, setActiveMonth,
  } = useAppData();
  const [view, setView] = useState<ViewMode>('expense');
  const [modalVisible, setModalVisible] = useState(false);

  const totals = useMemo(
    () => new Map(totalsByCategory(transactions, activeLedgerId, activeMonth).map((item) => [item.categoryId, item])),
    [activeLedgerId, activeMonth, transactions],
  );
  const summary = useMemo(
    () => monthlySummary(transactions, categories, activeLedgerId, activeMonth),
    [transactions, categories, activeLedgerId, activeMonth],
  );
  const currencySummaries = useMemo(
    () => monthlySummaryByCurrency(transactions, activeLedgerId, activeMonth),
    [transactions, activeLedgerId, activeMonth],
  );
  const activeFlow: Flow = view === 'income' ? 'income' : 'expense';
  const flowCategories = categories.filter(
    (item) => item.flow === activeFlow && (!item.isArchived || totals.has(item.id)),
  );
  const selectedTotal = view === 'expense'
    ? summary.fixedExpenseBaseMinor + summary.variableExpenseBaseMinor
    : view === 'income' ? summary.incomeBaseMinor : 0;

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0F766E" /><Text style={styles.loading}>{t('home.loading')}</Text></View>;
  if (error) return <ErrorState message={error} />;

  const categorySection = (title: string, items: Category[]) => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {items.map((category) => {
        const categoryTotal = totals.get(category.id);
        const amount = categoryTotal?.amountBaseMinor ?? 0;
        const percentage = selectedTotal > 0 ? Math.max(0, amount) / selectedTotal : 0;
        return (
          <Pressable key={category.id} style={styles.card} onPress={() => router.push(`/category/${category.id}`)}>
            <View style={[styles.categoryIcon, { backgroundColor: `${category.color}18` }]}><Text style={styles.categoryEmoji}>{category.icon}</Text></View>
            <View style={styles.cardBody}>
              <View style={styles.cardRow}><Text style={styles.cardTitle}>{category.name}</Text><Text style={styles.cardAmount}>{formatMoney(amount)}</Text></View>
              <View style={styles.cardRow}><Text style={styles.movements}>{t('home.movements', { count: categoryTotal?.transactionCount ?? 0 })}</Text><Text style={styles.movements}>{Math.round(percentage * 100)}%</Text></View>
              <View style={styles.progress}><View style={[styles.progressFill, { width: `${Math.min(percentage * 100, 100)}%`, backgroundColor: category.color }]} /></View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topbar}>
          <View><Text style={styles.brand}>Cuadre</Text><Text style={styles.subtitle}>{t('home.tagline')}</Text></View>
          <Pressable accessibilityLabel={t('nav.settings')} style={styles.iconButton} onPress={() => router.push('/settings')}><Ionicons name="settings-outline" size={22} color="#334155" /></Pressable>
        </View>
        <View style={styles.ledgerSwitch}>
          {ledgers.map((ledger) => (
            <Pressable key={ledger.id} disabled={ledger.id === 'business' && !isFeatureEnabled('businessLedger')} style={[styles.ledgerButton, activeLedgerId === ledger.id && styles.ledgerActive]} onPress={() => setActiveLedgerId(ledger.id)}>
              <Text style={activeLedgerId === ledger.id ? styles.ledgerTextActive : styles.ledgerText}>{ledger.name}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.monthRow}>
          <Pressable style={styles.monthArrow} onPress={() => setActiveMonth(moveMonth(activeMonth, -1))}><Ionicons name="chevron-back" size={20} /></Pressable>
          <Text style={styles.month}>{monthLabel(activeMonth)}</Text>
          <Pressable style={styles.monthArrow} onPress={() => setActiveMonth(moveMonth(activeMonth, 1))}><Ionicons name="chevron-forward" size={20} /></Pressable>
        </View>
        <View style={styles.tabs}>
          {([['expense', t('home.expenses')], ['income', t('home.income')], ['balance', t('home.balance')]] as const).map(([key, label]) => (
            <Pressable key={key} style={[styles.tab, view === key && styles.tabActive]} onPress={() => setView(key)}><Text style={view === key ? styles.tabTextActive : styles.tabText}>{label}</Text></Pressable>
          ))}
        </View>

        {view !== 'balance' ? <>
          <View style={styles.chartCard}>
            <DonutChart
              total={Math.max(0, selectedTotal)}
              slices={flowCategories.map((category) => ({ color: category.color, value: Math.max(0, totals.get(category.id)?.amountBaseMinor ?? 0) }))}
            />
            <View style={styles.chartCopy}><Text style={styles.chartTitle}>{view === 'expense' ? t('home.expenseDistribution') : t('home.incomeDistribution')}</Text><Text style={styles.chartHelp}>{t('home.dopHelp')}</Text></View>
          </View>
          {categorySection(view === 'expense' ? t('home.fixedExpenses') : t('home.fixedIncome'), flowCategories.filter((item) => item.kind === 'fixed'))}
          {categorySection(view === 'expense' ? t('home.variableExpenses') : t('home.variableIncome'), flowCategories.filter((item) => item.kind === 'variable'))}
        </> : <View style={styles.balanceCard}>
          {currencySummaries.map((item) => <View key={item.currency} style={styles.currencyBlock}>
            <Text style={styles.currencyTitle}>{item.currency}</Text>
            <BalanceLine label={t('home.income')} value={item.incomeMinor} currency={item.currency} color="#059669" />
            <BalanceLine label={t('home.expenses')} value={item.expenseMinor} currency={item.currency} color="#EA580C" />
            <BalanceLine label={t('home.net')} value={item.netMinor} currency={item.currency} color={item.netMinor >= 0 ? '#0F766E' : '#DC2626'} />
          </View>)}
          <Text style={styles.consolidatedTitle}>{t('home.consolidated')}</Text>
          <BalanceLine label={t('home.income')} value={summary.incomeBaseMinor} color="#059669" />
          <BalanceLine label={t('home.fixedCosts')} value={summary.fixedExpenseBaseMinor} color="#4F46E5" />
          <BalanceLine label={t('home.variableCosts')} value={summary.variableExpenseBaseMinor} color="#EA580C" />
          <View style={styles.divider} />
          <BalanceLine label={t('home.netFlow')} value={summary.netBaseMinor} color={summary.netBaseMinor >= 0 ? '#0F766E' : '#DC2626'} strong />
          <Text style={styles.balanceNote}>{t('home.ledgerOnly', { name: ledgers.find((item) => item.id === activeLedgerId)?.name ?? '' })}</Text>
        </View>}
      </ScrollView>
      {view !== 'balance' && <Pressable style={styles.fab} onPress={() => setModalVisible(true)}><Ionicons name="add" size={28} color="#FFF" /><Text style={styles.fabText}>{t('home.movement')}</Text></Pressable>}
      <TransactionModal visible={modalVisible} flow={view === 'income' ? 'income' : 'expense'} onClose={() => setModalVisible(false)} />
    </View>
  );
}

function BalanceLine({ label, value, color, strong = false, currency = 'DOP' }: { label: string; value: number; color: string; strong?: boolean; currency?: 'DOP' | 'USD' }) {
  return <View style={styles.balanceLine}><Text style={[styles.balanceLabel, strong && styles.strong]}>{label}</Text><Text style={[styles.balanceValue, { color }, strong && styles.strong]}>{formatMoney(value, currency)}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1F5F9' }, content: { padding: 18, paddingBottom: 110 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' }, loading: { marginTop: 12, color: '#475569' },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontSize: 30, fontWeight: '900', color: '#0F172A' }, subtitle: { color: '#64748B' },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  ledgerSwitch: { flexDirection: 'row', marginTop: 18, backgroundColor: '#E2E8F0', padding: 4, borderRadius: 14 },
  ledgerButton: { flex: 1, padding: 10, alignItems: 'center', borderRadius: 11 }, ledgerActive: { backgroundColor: '#FFF' },
  ledgerText: { color: '#64748B', fontWeight: '700' }, ledgerTextActive: { color: '#0F766E', fontWeight: '900' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 16 }, monthArrow: { padding: 8 },
  month: { width: 180, textAlign: 'center', textTransform: 'capitalize', fontWeight: '800', color: '#334155', fontSize: 16 },
  tabs: { flexDirection: 'row', gap: 6, marginBottom: 16 }, tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12, backgroundColor: '#E2E8F0' },
  tabActive: { backgroundColor: '#0F766E' }, tabText: { color: '#475569', fontWeight: '700' }, tabTextActive: { color: '#FFF', fontWeight: '900' },
  chartCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  chartCopy: { flex: 1 }, chartTitle: { fontWeight: '800', fontSize: 17, color: '#0F172A' }, chartHelp: { marginTop: 7, color: '#64748B', lineHeight: 18 },
  section: { marginTop: 20 }, sectionTitle: { fontSize: 17, fontWeight: '900', color: '#334155', marginBottom: 9 },
  card: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 16, padding: 13, marginBottom: 9, alignItems: 'center' },
  categoryIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 12 }, categoryEmoji: { fontSize: 23 },
  cardBody: { flex: 1 }, cardRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 }, cardTitle: { color: '#1E293B', fontWeight: '800', flex: 1 },
  cardAmount: { color: '#0F172A', fontWeight: '900' }, movements: { color: '#94A3B8', fontSize: 12, marginTop: 5 },
  progress: { height: 5, backgroundColor: '#E2E8F0', borderRadius: 3, marginTop: 8, overflow: 'hidden' }, progressFill: { height: 5, borderRadius: 3 },
  balanceCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 20 }, balanceLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11 },
  currencyBlock: { borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingBottom: 8, marginBottom: 10 }, currencyTitle: { fontWeight: '900', color: '#334155' }, consolidatedTitle: { fontWeight: '900', color: '#0F172A', fontSize: 16, marginTop: 4 },
  balanceLabel: { color: '#475569', fontSize: 16 }, balanceValue: { fontWeight: '800', fontSize: 16 }, strong: { fontWeight: '900', fontSize: 18 },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 6 }, balanceNote: { marginTop: 16, color: '#64748B', fontSize: 12 },
  fab: { position: 'absolute', right: 20, bottom: 24, backgroundColor: '#0F766E', borderRadius: 28, paddingHorizontal: 17, height: 56, flexDirection: 'row', gap: 7, alignItems: 'center', elevation: 4 },
  fabText: { color: '#FFF', fontWeight: '900' },
});

