import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { useAppData } from '@/src/context/AppDataContext';
import { useSecurity } from '@/src/context/SecurityContext';
import type { CategoryKind, Flow } from '@/src/domain/types';

export default function SettingsRoute(): React.JSX.Element {
  const { categories, activeLedgerId, addCategory, archiveCategory } = useAppData();
  const { lockEnabled, setLockEnabled, authenticate } = useSecurity();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📦');
  const [keywords, setKeywords] = useState('');
  const [flow, setFlow] = useState<Flow>('expense');
  const [kind, setKind] = useState<CategoryKind>('variable');
  const [saving, setSaving] = useState(false);

  const toggleLock = async (enabled: boolean) => {
    try { await setLockEnabled(enabled); }
    catch (caught) { Alert.alert('No se cambió el bloqueo', caught instanceof Error ? caught.message : 'No se pudo verificar'); }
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
      Alert.alert('No se creó la categoría', caught instanceof Error ? caught.message : 'Intenta de nuevo');
    } finally { setSaving(false); }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Section title="Seguridad">
        <View style={styles.switchRow}>
          <View style={styles.flex}><Text style={styles.text}>Bloquear al salir de Cuadre</Text><Text style={styles.muted}>Usa Face ID, huella o el código seguro del dispositivo.</Text></View>
          <Switch value={lockEnabled} onValueChange={toggleLock} />
        </View>
        {lockEnabled && <Pressable style={styles.secondaryButton} onPress={authenticate}><Text style={styles.secondaryText}>Probar desbloqueo</Text></Pressable>}
        <Text style={styles.muted}>La base local usa SQLCipher y su clave se guarda en el almacén seguro del dispositivo.</Text>
      </Section>

      <Section title={`Categorías · ${activeLedgerId === 'personal' ? 'Personal' : 'Negocio'}`}>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nombre de la categoría" />
        <View style={styles.formRow}>
          <TextInput style={[styles.input, styles.iconInput]} value={icon} onChangeText={setIcon} maxLength={4} placeholder="Ícono" />
          <Choice value={flow} options={[['expense', 'Gasto'], ['income', 'Ingreso']]} onChange={setFlow} />
        </View>
        <Choice value={kind} options={[['fixed', 'Fija'], ['variable', 'Variable']]} onChange={setKind} />
        <TextInput style={styles.input} value={keywords} onChangeText={setKeywords} placeholder="Palabras clave, separadas por comas" />
        <Pressable style={[styles.button, saving && styles.disabled]} disabled={saving} onPress={submitCategory}><Text style={styles.buttonText}>{saving ? 'Creando…' : 'Crear categoría'}</Text></Pressable>
        <View style={styles.categoryList}>
          {categories.map((category) => <View key={category.id} style={styles.categoryRow}>
            <Text style={[styles.categoryName, category.isArchived && styles.archived]}>{category.icon} {category.name}</Text>
            <Pressable onPress={() => archiveCategory(category.id, !category.isArchived)}><Text style={styles.link}>{category.isArchived ? 'Restaurar' : 'Archivar'}</Text></Pressable>
          </View>)}
        </View>
      </Section>

      <Section title="Moneda y privacidad">
        <Text style={styles.text}>Moneda base: DOP · Región: República Dominicana</Text>
        <Text style={styles.muted}>La tasa USD/DOP se introduce manualmente. Cuadre no envía movimientos ni descripciones a servidores.</Text>
      </Section>
      <Section title="Estado del producto">
        <Text style={styles.text}>Esquema de datos v3 · Identificador provisional com.marcosfeliz.cuadre</Text>
        <Text style={styles.muted}>Debe confirmarse el publicador antes del primer build firmado de tienda.</Text>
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
