import { StyleSheet, Text, View } from 'react-native';

export function ErrorState({ message }: { message: string }): React.JSX.Element {
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>⚠️</Text>
      <Text style={styles.title}>Cuadre no puede abrir tus datos</Text>
      <Text style={styles.message}>{message}</Text>
      <Text style={styles.note}>La aplicación se detuvo para evitar guardar información sin protección.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 28, backgroundColor: '#FFF7ED' },
  icon: { fontSize: 42, textAlign: 'center', marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '800', color: '#9A3412', textAlign: 'center' },
  message: { marginTop: 12, fontSize: 15, color: '#7C2D12', textAlign: 'center' },
  note: { marginTop: 16, fontSize: 13, color: '#9A3412', textAlign: 'center' },
});

