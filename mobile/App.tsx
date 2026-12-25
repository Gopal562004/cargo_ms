import React, { useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';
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
import { RootNavigator, navigationRef } from './src/navigation/RootNavigator';
import { AnimatedSplash } from './src/components/AnimatedSplash';
import { WebRubberBand } from './src/components/WebRubberBand';
import { AppUpdateModal } from './src/components/AppUpdateModal';
import { setupQuickActions } from './src/services/quickActionsService';
import { useThemeStore } from './src/store/themeStore';
import { useAuthStore } from './src/store/authStore';
import { useSyncStore } from './src/store/syncStore';
import { usePrivacyStore } from './src/store/privacyStore';
import { useSecurityStore } from './src/store/securityStore';
import * as Updates from 'expo-updates';

export default function App() {
  const { mode, loadTheme } = useThemeStore();
  const { isAuthenticated, checkAuth } = useAuthStore();
  const { initSync, syncAllPortals } = useSyncStore();
  const { loadPrivacy } = usePrivacyStore();
  const { loadSecurity } = useSecurityStore();
  const [showSplash, setShowSplash] = useState(true);
  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);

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
      await loadPrivacy();
      await loadSecurity();
      await initSync();
      await checkAuth();
    })();
  }, [loadTheme, loadPrivacy, loadSecurity, initSync, checkAuth]);

  // Automatic OTA update check on native startup (100% data-safe)
  useEffect(() => {
    if (Platform.OS === 'web' || __DEV__) return;
    (async () => {
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable) {
          setUpdateAvailable(true);
          setUpdateModalVisible(true);
        }
      } catch {}
    })();
  }, []);

  const handleInstallStartupUpdate = async () => {
    setInstallingUpdate(true);
    try {
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      setInstallingUpdate(false);
      setUpdateModalVisible(false);
    }
  };

  // Immediately pull all live docs, contacts, templates & subscription when signed in
  // Also register app-icon Quick Actions and handle widget/shortcut deep links
  useEffect(() => {
    setupQuickActions().catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    syncAllPortals().catch(() => {});

    const navigateShortcut = (id?: string | null) => {
      if (!id || !navigationRef.isReady()) return;
      if (id === 'new_invoice' || id.includes('new-invoice')) {
        navigationRef.navigate('DocumentDetail', {
          mode: 'create',
          documentType: 'TAX_INVOICE',
          category: 'OTHER',
          invoiceKind: 'SALES',
        });
      } else if (id === 'new_mawb' || id.includes('new-mawb')) {
        navigationRef.navigate('DocumentDetail', {
          mode: 'create',
          documentType: 'MAWB',
          category: 'AIR_FREIGHT',
        });
      } else if (id === 'billing' || id.includes('/billing')) {
        navigationRef.navigate('MainTabs', { screen: 'Billing' });
      } else if (id === 'documents' || id.includes('/documents')) {
        navigationRef.navigate('MainTabs', { screen: 'Documents' });
      }
    };

    const urlSub = Linking.addEventListener('url', ({ url }) => navigateShortcut(url));
    Linking.getInitialURL().then((url) => navigateShortcut(url)).catch(() => {});

    let qaSub: { remove?: () => void } | undefined;
    if (Platform.OS !== 'web') {
      import('expo-quick-actions')
        .then((QA) => {
          if (QA.initial?.id) {
            setTimeout(() => navigateShortcut(QA.initial?.id), 350);
          }
          qaSub = QA.addListener((action) => navigateShortcut(action?.id));
        })
        .catch(() => {});
    }

    return () => {
      urlSub.remove();
      qaSub?.remove?.();
    };
  }, [isAuthenticated, syncAllPortals]);

  return (
    <SafeAreaProvider>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <WebRubberBand>
        {fontsLoaded ? <RootNavigator /> : null}
      </WebRubberBand>
      {showSplash ? (
        <AnimatedSplash
          ready={fontsLoaded}
          onFinish={() => setShowSplash(false)}
        />
      ) : null}
      <AppUpdateModal
        visible={!showSplash && updateModalVisible}
        updateAvailable={updateAvailable}
        installing={installingUpdate}
        version="1.0.0"
        noticeTitle="New CargoHub Update Available"
        noticeBody="A new over-the-air update is ready to install right inside the app."
        highlights={[
          'Floating bottom navigation & instant Quick-Create modal',
          'Admin PIN lock & improved sensitive data masking',
          'Skeleton loaders, long-pull refresh & invoice fixes',
        ]}
        onUpdate={handleInstallStartupUpdate}
        onDismiss={() => setUpdateModalVisible(false)}
      />
    </SafeAreaProvider>
  );
}
