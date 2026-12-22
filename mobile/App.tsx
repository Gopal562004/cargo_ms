import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AnimatedSplash } from './src/components/AnimatedSplash';
import { useThemeStore } from './src/store/themeStore';
import { useAuthStore } from './src/store/authStore';
import { useSyncStore } from './src/store/syncStore';

export default function App() {
  const { mode, loadTheme } = useThemeStore();
  const { isAuthenticated, checkAuth } = useAuthStore();
  const { initSync, syncAllPortals } = useSyncStore();
  const [showSplash, setShowSplash] = useState(true);

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    (async () => {
      await loadTheme();
      await initSync();
      await checkAuth();
    })();
  }, [loadTheme, initSync, checkAuth]);

  // Immediately pull all live docs, contacts, templates & subscription when signed in
  useEffect(() => {
    if (isAuthenticated) {
      syncAllPortals().catch(() => {});
    }
  }, [isAuthenticated, syncAllPortals]);

  return (
    <SafeAreaProvider>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {fontsLoaded ? <RootNavigator /> : null}
      {showSplash ? (
        <AnimatedSplash
          ready={fontsLoaded}
          onFinish={() => setShowSplash(false)}
        />
      ) : null}
    </SafeAreaProvider>
  );
}
