import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

const LOCK_KEY = 'cuadre.lock.enabled';

interface SecurityValue {
  loading: boolean;
  lockEnabled: boolean;
  locked: boolean;
  setLockEnabled: (enabled: boolean) => Promise<void>;
  authenticate: () => Promise<boolean>;
}

const SecurityContext = createContext<SecurityValue | undefined>(undefined);

export function SecurityProvider({ children }: React.PropsWithChildren): React.JSX.Element {
  const [loading, setLoading] = useState(true);
  const [lockEnabled, setLockEnabledState] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(LOCK_KEY).then((value) => {
      const enabled = value === 'true';
      setLockEnabledState(enabled);
      setLocked(enabled);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (lockEnabled && state !== 'active') setLocked(true);
    });
    return () => subscription.remove();
  }, [lockEnabled]);

  const authenticate = useCallback(async () => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Desbloquear Cuadre',
      cancelLabel: 'Cancelar',
      fallbackLabel: 'Usar código del dispositivo',
      disableDeviceFallback: false,
    });
    if (result.success) setLocked(false);
    return result.success;
  }, []);

  const setLockEnabled = useCallback(async (enabled: boolean) => {
    if (enabled) {
      const [hardware, enrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ]);
      if (!hardware || !enrolled) throw new Error('Configura Face ID, huella o código del dispositivo primero.');
      const success = await authenticate();
      if (!success) throw new Error('No se pudo confirmar tu identidad.');
    }
    await SecureStore.setItemAsync(LOCK_KEY, String(enabled));
    setLockEnabledState(enabled);
    setLocked(false);
  }, [authenticate]);

  const value = useMemo(() => ({ loading, lockEnabled, locked, setLockEnabled, authenticate }),
    [authenticate, loading, lockEnabled, locked, setLockEnabled]);

  return (
    <SecurityContext.Provider value={value}>
      {children}
      {!loading && locked && <View style={styles.overlay}>
        <Text style={styles.logo}>🔒</Text>
        <Text style={styles.title}>Cuadre está bloqueado</Text>
        <Text style={styles.copy}>Tus datos permanecen cifrados en este dispositivo.</Text>
        <Pressable style={styles.button} onPress={authenticate}><Text style={styles.buttonText}>Desbloquear</Text></Pressable>
      </View>}
    </SecurityContext.Provider>
  );
}

export function useSecurity(): SecurityValue {
  const value = useContext(SecurityContext);
  if (!value) throw new Error('useSecurity debe usarse dentro de SecurityProvider');
  return value;
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', inset: 0, zIndex: 1000, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center', padding: 28 },
  logo: { fontSize: 48 }, title: { marginTop: 16, fontSize: 24, fontWeight: '900', color: '#0F172A' },
  copy: { marginTop: 8, color: '#64748B', textAlign: 'center' },
  button: { marginTop: 24, backgroundColor: '#0F766E', paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14 },
  buttonText: { color: '#FFF', fontWeight: '900', fontSize: 16 },
});
