import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppDataProvider } from '@/src/context/AppDataContext';
import { SecurityProvider } from '@/src/context/SecurityContext';
import { t } from '@/src/i18n';

export default function RootLayout(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <SecurityProvider>
        <AppDataProvider>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShadowVisible: false, headerBackTitle: t('nav.back') }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="category/[id]" options={{ title: t('nav.movements') }} />
            <Stack.Screen name="settings" options={{ title: t('nav.settings') }} />
          </Stack>
        </AppDataProvider>
      </SecurityProvider>
    </SafeAreaProvider>
  );
}

