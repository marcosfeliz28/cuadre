import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';

import {
  DOP_RATE_MICROS, formatMinorForInput, formatRateMicros, parseAmountToMinor, rateToMicros,
} from '@/src/domain/money';
import { assertAccountingDate, localAccountingDate } from '@/src/domain/date';
import type { Currency, Flow, Transaction } from '@/src/domain/types';
import { useAppData } from '@/src/context/AppDataContext';
import { t } from '@/src/i18n';

interface Props {
  visible: boolean;
  flow: Flow;
  initial?: Transaction;
  lockedCategoryId?: string;
  onClose: () => void;
}

export function TransactionModal({ visible, flow, initial, lockedCategoryId, onClose }: Props): React.JSX.Element {
  const { activeLedgerId, categories, saveTransaction } = useAppData();
  const available = useMemo(
    () => categories.filter((item) => item.flow === flow && !item.isArchived),
    [categories, flow],
  );
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('DOP');
  const [rate, setRate] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [isRefund, setIsRefund] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAmount(initial ? formatMinorForInput(initial.amountMinor) : '');
    setCurrency(initial?.currency ?? 'DOP');
    setRate(initial?.currency === 'USD' ? formatRateMicros(initial.fxRateMicros) : '');
    setDate(initial?.date ?? localAccountingDate());
    setCategoryId(lockedCategoryId ?? initial?.categoryId ?? available[0]?.id ?? '');
    setDescription(initial?.description ?? '');
    setIsRefund(initial?.isRefund ?? false);
  }, [available, initial, lockedCategoryId, visible]);

  const submit = async () => {
    try {
      setSaving(true);
      const amountMinor = parseAmountToMinor(amount);
      if (amountMinor === 0) throw new Error('El monto debe ser mayor que cero');
      assertAccountingDate(date);
      if (!categoryId) throw new Error('Selecciona una categoría');
      const fxRateMicros = currency === 'DOP' ? DOP_RATE_MICROS : rateToMicros(rate);
      await saveTransaction({
        id: initial?.id, ledgerId: activeLedgerId, flow, date, currency,
        amountMinor, fxRateMicros, categoryId, description, isRefund,
      });
      onClose();
    } catch (caught) {
      Alert.alert(t('transaction.review'), caught instanceof Error ? caught.message : t('transaction.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.title}>{initial ? t('transaction.edit') : flow === 'expense' ? t('transaction.newExpense') : t('transaction.newIncome')}</Text>
          <Pressable onPress={onClose}><Text style={styles.close}>{t('common.close')}</Text></Pressable>
        </View>
        <Text style={styles.label}>{t('transaction.amount')}</Text>
        <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
        <Text style={styles.label}>{t('transaction.currency')}</Text>
        <View style={styles.row}>
          {(['DOP', 'USD'] as Currency[]).map((item) => (
            <Pressable key={item} style={[styles.choice, currency === item && styles.choiceActive]} onPress={() => setCurrency(item)}>
              <Text style={currency === item ? styles.choiceTextActive : styles.choiceText}>{item}</Text>
            </Pressable>
          ))}
        </View>
        {currency === 'USD' && <>
          <Text style={styles.label}>{t('transaction.rate')}</Text>
          <TextInput style={styles.input} value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder={t('transaction.ratePlaceholder')} />
        </>}
        <Text style={styles.label}>{t('transaction.date')}</Text>
        <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder={t('transaction.datePlaceholder')} />
        <Text style={styles.label}>{t('transaction.category')}</Text>
        <View style={styles.wrapChoices}>
          {available.map((item) => (
            <Pressable
              key={item.id}
              disabled={Boolean(lockedCategoryId)}
              style={[styles.category, categoryId === item.id && { borderColor: item.color, backgroundColor: `${item.color}18` }]}
              onPress={() => setCategoryId(item.id)}
            >
              <Text>{item.icon} {item.name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>{t('transaction.description')}</Text>
        <TextInput style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription} multiline placeholder={t('transaction.optional')} />
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}><Text style={styles.label}>{t('transaction.refund')}</Text><Text style={styles.help}>{t('transaction.refundHelp')}</Text></View>
          <Switch value={isRefund} onValueChange={setIsRefund} />
        </View>
        <Pressable style={[styles.save, saving && { opacity: 0.6 }]} disabled={saving} onPress={submit}>
          <Text style={styles.saveText}>{saving ? t('transaction.saving') : t('transaction.save')}</Text>
        </Pressable>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { padding: 22, paddingBottom: 48, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '800', color: '#0F172A' }, close: { color: '#2563EB', fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '700', color: '#334155', marginTop: 14, marginBottom: 7 },
  help: { color: '#64748B', fontSize: 12 },
  input: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 13, fontSize: 16 },
  multiline: { minHeight: 76, textAlignVertical: 'top' }, row: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center' },
  choiceActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  choiceText: { color: '#334155', fontWeight: '700' }, choiceTextActive: { color: '#FFF', fontWeight: '800' },
  wrapChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  category: { paddingHorizontal: 11, paddingVertical: 9, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 20, backgroundColor: '#FFF' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8 },
  save: { marginTop: 28, backgroundColor: '#0F766E', borderRadius: 14, padding: 16, alignItems: 'center' },
  saveText: { color: '#FFF', fontWeight: '800', fontSize: 16 },
});

