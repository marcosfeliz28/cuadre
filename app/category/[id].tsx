import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppData } from '@/src/context/AppDataContext';
import { canWriteLedger } from '@/src/domain/entitlements';
import { formatMoney } from '@/src/domain/money';
import type { Transaction } from '@/src/domain/types';
import { TransactionModal } from '@/src/features/transactions/TransactionModal';
import { t } from '@/src/i18n';

export default function CategoryRoute(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { categories, transactions, activeLedgerId, deleteTransaction, restoreTransaction } = useAppData();
  const category = categories.find((item) => item.id === id);
  const items = useMemo(() => transactions.filter((item) => item.categoryId === id), [id, transactions]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Transaction>();
  const mayWrite = canWriteLedger(activeLedgerId);

  if (!category) return <View style={styles.empty}><Text style={styles.emptyTitle}>{t('category.missing')}</Text></View>;

  const requestDelete = (item: Transaction) => {
    Alert.alert(t('category.deleteTitle'), t('category.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.remove'), style: 'destructive', onPress: async () => {
        try {
          await deleteTransaction(item.id);
          Alert.alert(t('category.deleted'), t('category.undoQuestion'), [
            { text: t('common.close') },
            { text: t('category.undo'), onPress: async () => {
              try { await restoreTransaction(item.id); }
              catch { Alert.alert(t('error.title'), t('settings.retry')); }
            } },
          ]);
        } catch {
          Alert.alert(t('error.title'), t('settings.retry'));
        }
      } },
    ]);
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: `${category.icon} ${category.name}` }} />
      <ScrollView contentContainerStyle={styles.content}>
        {items.length === 0 ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>{t('category.empty')}</Text><Text style={styles.emptyCopy}>{t('category.emptyHelp')}</Text></View> : items.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.cardMain}>
              <Text style={styles.amount}>{item.isRefund ? '− ' : ''}{formatMoney(item.amountMinor, item.currency)}</Text>
              {item.currency === 'USD' && <Text style={styles.base}>{t('category.equivalent', { amount: formatMoney(item.amountBaseMinor) })}</Text>}
              <Text style={styles.description}>{item.description || t('category.noDescription')}</Text>
              <Text style={styles.date}>{item.date}{item.isRefund ? ` · ${t('category.refund')}` : ''}</Text>
            </View>
            {mayWrite && <View style={styles.actions}>
              <Pressable accessibilityLabel={t('common.edit')} onPress={() => { setEditing(item); setModalVisible(true); }}><Ionicons name="create-outline" size={23} color="#2563EB" /></Pressable>
              <Pressable accessibilityLabel={t('common.remove')} onPress={() => requestDelete(item)}><Ionicons name="trash-outline" size={22} color="#DC2626" /></Pressable>
            </View>}
          </View>
        ))}
      </ScrollView>
      {mayWrite && <Pressable style={styles.fab} onPress={() => { setEditing(undefined); setModalVisible(true); }}><Ionicons name="add" size={28} color="#FFF" /></Pressable>}
      <TransactionModal
        visible={modalVisible}
        flow={category.flow}
        initial={editing}
        lockedCategoryId={editing ? undefined : category.id}
        onClose={() => { setModalVisible(false); setEditing(undefined); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1F5F9' }, content: { padding: 16, paddingBottom: 90 },
  card: { backgroundColor: '#FFF', borderRadius: 16, padding: 15, marginBottom: 10, flexDirection: 'row' }, cardMain: { flex: 1 },
  amount: { fontSize: 18, fontWeight: '900', color: '#0F172A' }, base: { color: '#0F766E', marginTop: 3, fontWeight: '700' },
  description: { color: '#334155', marginTop: 8 }, date: { color: '#94A3B8', fontSize: 12, marginTop: 5 },
  actions: { flexDirection: 'row', gap: 16, alignItems: 'center', paddingLeft: 12 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' }, emptyCard: { padding: 28, alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#334155' }, emptyCopy: { marginTop: 7, color: '#64748B' },
  fab: { position: 'absolute', right: 20, bottom: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: '#0F766E', alignItems: 'center', justifyContent: 'center', elevation: 4 },
});

