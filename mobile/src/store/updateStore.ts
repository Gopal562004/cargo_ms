import { create } from 'zustand';
import { Linking, Platform } from 'react-native';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';

const VERSION_CHECK_URL =
  'https://raw.githubusercontent.com/Gopal562004/cargo_ms/main/mobile/version.json';

interface RemoteBuildInfo {
  version: string;
  versionCode: number;
  title?: string;
  message?: string;
  apkUrl?: string;
  highlights?: string[];
}

interface UpdateState {
  currentVersion: string;
  currentVersionCode: number;
  updateAvailable: boolean; // True ONLY when a newer native APK build is released
  remoteBuild: RemoteBuildInfo | null;
  checking: boolean;
  installing: boolean;
  modalVisible: boolean;
  bannerDismissed: boolean;
  checkForUpdates: (openModal?: boolean) => Promise<boolean>;
  installUpdate: () => Promise<void>;
  setModalVisible: (visible: boolean) => void;
  dismissBanner: () => void;
}

const APP_VERSION = String(Constants.expoConfig?.version || '1.0.0');
const NATIVE_BUILD_CODE = Number(Constants.nativeBuildVersion || 0);
const CONFIG_VERSION_CODE = Number(Constants.expoConfig?.android?.versionCode || 6);
const APP_VERSION_CODE =
  Platform.OS === 'android' && NATIVE_BUILD_CODE > 0
    ? Math.max(NATIVE_BUILD_CODE, CONFIG_VERSION_CODE)
    : CONFIG_VERSION_CODE;

const isPrivateExpoDashboardUrl = (url?: string) =>
  Boolean(url && /^https?:\/\/(www\.)?expo\.dev\/accounts\//i.test(url));

export const useUpdateStore = create<UpdateState>((set, get) => ({
  currentVersion: APP_VERSION,
  currentVersionCode: APP_VERSION_CODE,
  updateAvailable: false,
  remoteBuild: null,
  checking: false,
  installing: false,
  modalVisible: false,
  bannerDismissed: false,

  checkForUpdates: async (openModal = false) => {
    // 1. Silently fetch any OTA JS/UI update in the background (NO popup modal)
    if (Platform.OS !== 'web' && !__DEV__) {
      Updates.checkForUpdateAsync()
        .then((res) => {
          if (res.isAvailable) {
            return Updates.fetchUpdateAsync();
          }
          return null;
        })
        .catch(() => {});
    }

    // 2. Check for a newer NATIVE BUILD (APK) — ONLY this shows the Install modal & Home banner
    // Skip automatic background fetch on web dev to avoid 404 console spam when repo is private
    if (Platform.OS === 'web' && !openModal) {
      return false;
    }

    set({ checking: true });
    try {
      const resp = await fetch(`${VERSION_CHECK_URL}?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!resp.ok) {
        set({ checking: false, modalVisible: openModal });
        return false;
      }
      const remote: RemoteBuildInfo = await resp.json();
      const hasPublicApk = Boolean(remote?.apkUrl && !isPrivateExpoDashboardUrl(remote.apkUrl));
      const hasNewBuild =
        hasPublicApk && Number(remote?.versionCode || 0) > APP_VERSION_CODE;

      set({
        remoteBuild: remote,
        updateAvailable: hasNewBuild,
        checking: false,
        modalVisible: hasNewBuild ? true : openModal,
        bannerDismissed: hasNewBuild ? false : get().bannerDismissed,
      });
      return hasNewBuild;
    } catch {
      set({
        checking: false,
        modalVisible: openModal,
      });
      return false;
    }
  },

  installUpdate: async () => {
    const url = get().remoteBuild?.apkUrl;
    if (!url) {
      set({ modalVisible: false });
      return;
    }
    set({ installing: true });
    try {
      await Linking.openURL(url);
    } finally {
      set({ installing: false, modalVisible: false });
    }
  },

  setModalVisible: (visible: boolean) => set({ modalVisible: visible }),
  dismissBanner: () => set({ bannerDismissed: true }),
}));
