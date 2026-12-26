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
import { ConsentModal } from './src/components/ConsentModal';
import { AccessRequiredModal } from './src/components/AccessRequiredModal';
import { setupQuickActions } from './src/services/quickActionsService';
import { useThemeStore } from './src/store/themeStore';
import { useAuthStore } from './src/store/authStore';
import { useSyncStore } from './src/store/syncStore';
import { usePrivacyStore } from './src/store/privacyStore';
import { useSecurityStore } from './src/store/securityStore';
import { useUpdateStore } from './src/store/updateStore';
import { useConsentStore } from './src/store/consentStore';

export default function App() {
  const { mode, loadTheme } = useThemeStore();
  const { user, isAuthenticated, checkAuth } = useAuthStore();
  const { initSync, syncAllPortals } = useSyncStore();
  const { loadPrivacy } = usePrivacyStore();
  const { loadSecurity } = useSecurityStore();
  const {
    hydrated: consentHydrated,
    needsConsent,
    reviewOpen: consentReviewOpen,
    setReviewOpen: setConsentReviewOpen,
    initConsent,
    syncReceiptWithUser,
  } = useConsentStore();
  const {
    currentVersion,
    remoteBuild,
    updateAvailable,
    installing: installingUpdate,
    downloadProgress,
    installError,
    modalVisible: updateModalVisible,
    checkForUpdates,
    installUpdate,
    setModalVisible: setUpdateModalVisible,
  } = useUpdateStore();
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
      await loadPrivacy();
      await loadSecurity();
      await initSync();
      await initConsent();
      await checkAuth();
    })();
  }, [loadTheme, loadPrivacy, loadSecurity, initSync, initConsent, checkAuth]);

  // Automatic OTA update check on native startup (100% data-safe)
  useEffect(() => {
    checkForUpdates(false);
  }, [checkForUpdates]);

  // Immediately pull all live docs, contacts, templates & subscription when signed in
  // Also register app-icon Quick Actions and handle widget/shortcut deep links
  useEffect(() => {
    setupQuickActions().catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (user?.id) {
      syncReceiptWithUser(user.id).catch(() => {});
    }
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

  const isAccessLocked = Boolean(
    user &&
      user.role !== 'ADMIN' &&
      (user.subscriptionPlan === 'NO_ACTIVE_PLAN' ||
        user.subscriptionStatus === 'PENDING' ||
        !Array.isArray(user.allowedServices) ||
        user.allowedServices.length === 0)
  );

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
      <ConsentModal
        visible={!showSplash && consentHydrated && (needsConsent || consentReviewOpen)}
        readOnly={!needsConsent && consentReviewOpen}
        onClose={() => setConsentReviewOpen(false)}
      />
      <AccessRequiredModal
        visible={!showSplash && consentHydrated && !needsConsent && isAuthenticated && isAccessLocked}
      />
      <AppUpdateModal
        visible={!showSplash && !needsConsent && !isAccessLocked && updateModalVisible && updateAvailable}
        updateAvailable={updateAvailable}
        installing={installingUpdate}
        downloadProgress={downloadProgress}
        installError={installError}
        version={remoteBuild?.version || currentVersion}
        noticeTitle={remoteBuild?.title || 'New CargoHub APK Build Available'}
        noticeBody={
          remoteBuild?.message ||
          'A new native CargoHub build is ready to download and install. All your data, offline queue, PIN & settings remain 100% intact.'
        }
        highlights={
          remoteBuild?.highlights || [
            'Hardware Fingerprint & 4-digit PIN lock for Administration',
            'Dark mode document sheets & interactive splash logo',
            'Home update banner, tabbed Settings & long-pull refresh',
          ]
        }
        onUpdate={installUpdate}
        onDismiss={() => setUpdateModalVisible(false)}
      />
    </SafeAreaProvider>
  );
}
