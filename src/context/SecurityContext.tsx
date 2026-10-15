import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '@/src/i18n';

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
  const [locked, setLocked] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [authError, setAuthError] = useState<string>();

  const loadLockState = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const value = await SecureStore.getItemAsync(LOCK_KEY);
      const enabled = value === 'true';
      setLockEnabledState(enabled);
      setLocked(enabled);
    } catch {
      setLocked(true);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadLockState(); }, [loadLockState]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (lockEnabled && state !== 'active') setLocked(true);
    });
    return () => subscription.remove();
  }, [lockEnabled]);

  const authenticate = useCallback(async () => {
    setAuthError(undefined);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t('security.prompt'),
        cancelLabel: t('common.cancel'),
        fallbackLabel: t('security.deviceFallback'),
        disableDeviceFallback: false,
      });
      if (result.success) setLocked(false);
      else setAuthError(t('security.authFailed'));
      return result.success;
    } catch {
      setAuthError(t('security.authFailed'));
      return false;
    }
  }, []);

  const setLockEnabled = useCallback(async (enabled: boolean) => {
    if (enabled) {
      const success = await authenticate();
      if (!success) throw new Error(t('security.setupFirst'));
    }
    await SecureStore.setItemAsync(LOCK_KEY, String(enabled));
    setLockEnabledState(enabled);
    setLocked(false);
  }, [authenticate]);

  const value = useMemo(() => ({ loading, lockEnabled, locked, setLockEnabled, authenticate }),
    [authenticate, loading, lockEnabled, locked, setLockEnabled]);

  return (
    <SecurityContext.Provider value={value}>
      {loading ? <View style={styles.screen} /> : loadError ? <View style={styles.screen}>
        <Text style={styles.logo}>⚠️</Text>
        <Text style={styles.title}>{t('error.title')}</Text>
        <Text style={styles.copy}>{t('security.stateError')}</Text>
        <Pressable style={styles.button} onPress={loadLockState}><Text style={styles.buttonText}>{t('security.retry')}</Text></Pressable>
      </View> : locked ? <View style={styles.screen}>
        <Text style={styles.logo}>🔒</Text>
        <Text style={styles.title}>{t('security.locked')}</Text>
        <Text style={styles.copy}>{t('security.protected')}</Text>
        {authError ? <Text style={styles.error}>{authError}</Text> : null}
        <Pressable style={styles.button} onPress={() => { void authenticate(); }}><Text style={styles.buttonText}>{t('security.unlock')}</Text></Pressable>
      </View> : children}
    </SecurityContext.Provider>
  );
}

export function useSecurity(): SecurityValue {
  const value = useContext(SecurityContext);
  if (!value) throw new Error('useSecurity debe usarse dentro de SecurityProvider');
  return value;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center', padding: 28 },
  logo: { fontSize: 48 }, title: { marginTop: 16, fontSize: 24, fontWeight: '900', color: '#0F172A' },
  copy: { marginTop: 8, color: '#64748B', textAlign: 'center' },
  error: { marginTop: 10, color: '#B91C1C', textAlign: 'center' },
  button: { marginTop: 24, backgroundColor: '#0F766E', paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14 },
  buttonText: { color: '#FFF', fontWeight: '900', fontSize: 16 },
});
