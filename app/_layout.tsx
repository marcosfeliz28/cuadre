import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppDataProvider } from '@/src/context/AppDataContext';
import { SecurityProvider } from '@/src/context/SecurityContext';

export default function RootLayout(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <SecurityProvider>
        <AppDataProvider>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShadowVisible: false, headerBackTitle: 'Atrás' }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="category/[id]" options={{ title: 'Movimientos' }} />
            <Stack.Screen name="settings" options={{ title: 'Ajustes' }} />
          </Stack>
        </AppDataProvider>
      </SecurityProvider>
    </SafeAreaProvider>
  );
}

