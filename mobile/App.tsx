import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useThemeStore } from './src/store/themeStore';
import { useAuthStore } from './src/store/authStore';
import { useSyncStore } from './src/store/syncStore';

export default function App() {
  const { mode, loadTheme } = useThemeStore();
  const { checkAuth } = useAuthStore();
  const { initSync } = useSyncStore();

  useEffect(() => {
    (async () => {
      await loadTheme();
      await initSync();
      await checkAuth();
    })();
  }, [loadTheme, initSync, checkAuth]);

  return (
    <SafeAreaProvider>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <RootNavigator />
    </SafeAreaProvider>
  );
}
