import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { useAppData } from '@/src/context/AppDataContext';
import { useSecurity } from '@/src/context/SecurityContext';
import { canWriteLedger } from '@/src/domain/entitlements';
import type { CategoryKind, Flow } from '@/src/domain/types';
import { t } from '@/src/i18n';

export default function SettingsRoute(): React.JSX.Element {
  const { categories, activeLedgerId, addCategory, archiveCategory } = useAppData();
  const { lockEnabled, setLockEnabled, authenticate } = useSecurity();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📦');
  const [keywords, setKeywords] = useState('');
  const [flow, setFlow] = useState<Flow>('expense');
  const [kind, setKind] = useState<CategoryKind>('variable');
  const [saving, setSaving] = useState(false);
  const mayWrite = canWriteLedger(activeLedgerId);

  const toggleLock = async (enabled: boolean) => {
    try { await setLockEnabled(enabled); }
    catch (caught) { Alert.alert(t('settings.lockUnchanged'), caught instanceof Error ? caught.message : t('settings.verifyFailed')); }
  };

  const submitCategory = async () => {
    try {
      setSaving(true);
      await addCategory({
        flow, kind, name, icon: icon.trim() || '📦', color: flow === 'expense' ? '#DC6B2F' : '#0D9488',
        keywords: keywords.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean),
      });
      setName('');
      setKeywords('');
    } catch (caught) {
      Alert.alert(t('settings.categoryFailed'), caught instanceof Error ? caught.message : t('settings.retry'));
    } finally { setSaving(false); }
  };

  const toggleCategory = async (id: string, archived: boolean) => {
    try { await archiveCategory(id, archived); }
    catch { Alert.alert(t('settings.categoryFailed'), t('settings.retry')); }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Section title={t('settings.security')}>
        <View style={styles.switchRow}>
          <View style={styles.flex}><Text style={styles.text}>{t('settings.lock')}</Text><Text style={styles.muted}>{t('settings.lockHelp')}</Text></View>
          <Switch value={lockEnabled} onValueChange={toggleLock} />
        </View>
        {lockEnabled && <Pressable style={styles.secondaryButton} onPress={authenticate}><Text style={styles.secondaryText}>{t('settings.testUnlock')}</Text></Pressable>}
        <Text style={styles.muted}>{t('settings.encryptionHelp')}</Text>
      </Section>

      <Section title={t('settings.categories', { ledger: activeLedgerId === 'personal' ? 'Personal' : 'Negocio' })}>
        {mayWrite && <><TextInput style={styles.input} value={name} onChangeText={setName} placeholder={t('settings.categoryName')} />
        <View style={styles.formRow}>
          <TextInput style={[styles.input, styles.iconInput]} value={icon} onChangeText={setIcon} maxLength={4} placeholder={t('settings.icon')} />
          <Choice value={flow} options={[['expense', t('settings.expense')], ['income', t('settings.income')]]} onChange={setFlow} />
        </View>
        <Choice value={kind} options={[['fixed', t('settings.fixed')], ['variable', t('settings.variable')]]} onChange={setKind} />
        <TextInput style={styles.input} value={keywords} onChangeText={setKeywords} placeholder={t('settings.keywords')} />
        <Pressable style={[styles.button, saving && styles.disabled]} disabled={saving} onPress={submitCategory}><Text style={styles.buttonText}>{saving ? t('settings.creating') : t('settings.create')}</Text></Pressable></>}
        <View style={styles.categoryList}>
          {categories.map((category) => <View key={category.id} style={styles.categoryRow}>
            <Text style={[styles.categoryName, category.isArchived && styles.archived]}>{category.icon} {category.name}</Text>
            {mayWrite && <Pressable onPress={() => { void toggleCategory(category.id, !category.isArchived); }}><Text style={styles.link}>{category.isArchived ? t('common.restore') : t('common.archive')}</Text></Pressable>}
          </View>)}
        </View>
      </Section>

      <Section title={t('settings.currencyPrivacy')}>
        <Text style={styles.text}>{t('settings.currencyRegion')}</Text>
        <Text style={styles.muted}>{t('settings.privacy')}</Text>
      </Section>
      <Section title={t('settings.state')}>
        <Text style={styles.text}>{t('settings.schema')}</Text>
        <Text style={styles.muted}>{t('settings.publisher')}</Text>
      </Section>
    </ScrollView>
  );
}

function Choice<T extends string>({ value, options, onChange }: { value: T; options: ReadonlyArray<readonly [T, string]>; onChange: (value: T) => void }) {
  return <View style={styles.choices}>{options.map(([key, label]) => <Pressable key={key} style={[styles.choice, value === key && styles.choiceActive]} onPress={() => onChange(key)}><Text style={value === key ? styles.choiceTextActive : styles.choiceText}>{label}</Text></Pressable>)}</View>;
}

function Section({ title, children }: React.PropsWithChildren<{ title: string }>) {
  return <View style={styles.card}><Text style={styles.title}>{title}</Text>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1F5F9' }, content: { padding: 16, gap: 12, paddingBottom: 48 },
  card: { backgroundColor: '#FFF', borderRadius: 16, padding: 17 }, title: { fontSize: 17, fontWeight: '900', color: '#0F172A', marginBottom: 9 },
  text: { color: '#334155', lineHeight: 21 }, muted: { color: '#64748B', fontSize: 13, marginTop: 7, lineHeight: 18 }, flex: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, input: { marginTop: 9, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 11, padding: 11, backgroundColor: '#F8FAFC' },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, iconInput: { width: 74 }, choices: { flex: 1, flexDirection: 'row', gap: 6, marginTop: 9 },
  choice: { flex: 1, alignItems: 'center', padding: 10, borderRadius: 10, backgroundColor: '#E2E8F0' }, choiceActive: { backgroundColor: '#0F766E' },
  choiceText: { color: '#475569', fontWeight: '700' }, choiceTextActive: { color: '#FFF', fontWeight: '800' },
  button: { marginTop: 12, backgroundColor: '#0F766E', borderRadius: 11, padding: 12, alignItems: 'center' }, disabled: { opacity: 0.6 }, buttonText: { color: '#FFF', fontWeight: '800' },
  secondaryButton: { marginTop: 12, borderWidth: 1, borderColor: '#0F766E', borderRadius: 11, padding: 11, alignItems: 'center' }, secondaryText: { color: '#0F766E', fontWeight: '800' },
  categoryList: { marginTop: 16, borderTopWidth: 1, borderTopColor: '#E2E8F0' }, categoryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  categoryName: { flex: 1, color: '#334155', paddingRight: 8 }, archived: { color: '#94A3B8', textDecorationLine: 'line-through' }, link: { color: '#0F766E', fontWeight: '800' },
});
