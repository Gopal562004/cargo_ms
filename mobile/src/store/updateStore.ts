import { create } from 'zustand';
import { Linking, Platform } from 'react-native';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';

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
  updateAvailable: boolean; // True ONLY when a newer public native APK build is released
  remoteBuild: RemoteBuildInfo | null;
  checking: boolean;
  installing: boolean;
  downloadProgress: number; // 0 to 1 while downloading APK in-app
  installError: string;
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

const isDirectApkUrl = (url?: string) =>
  Boolean(url && /\.apk(\?|$)/i.test(url));

export const useUpdateStore = create<UpdateState>((set, get) => ({
  currentVersion: APP_VERSION,
  currentVersionCode: APP_VERSION_CODE,
  updateAvailable: false,
  remoteBuild: null,
  checking: false,
  installing: false,
  downloadProgress: 0,
  installError: '',
  modalVisible: false,
  bannerDismissed: false,

  checkForUpdates: async (openModal = false) => {
    // 1. Silently fetch any OTA JS/UI update in the background (NO popup modal, NO Install button)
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
    if (Platform.OS === 'web' && !openModal) {
      return false;
    }

    set({ checking: true, installError: '' });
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
    if (!url || isPrivateExpoDashboardUrl(url)) {
      set({ modalVisible: false });
      return;
    }

    set({ installing: true, downloadProgress: 0, installError: '' });

    // On Android, download the APK inside the app with live progress and launch the native installer
    if (Platform.OS === 'android' && isDirectApkUrl(url) && FileSystem.cacheDirectory) {
      try {
        // Dynamically load native IntentLauncher so older APKs without it never crash
        const IntentLauncher = require('expo-intent-launcher');
        const destUri = `${FileSystem.cacheDirectory}cargohub-update.apk`;

        // Remove any previous cached APK
        await FileSystem.deleteAsync(destUri, { idempotent: true }).catch(() => {});

        const downloadResumable = FileSystem.createDownloadResumable(
          url,
          destUri,
          {},
          (progress) => {
            if (progress.totalBytesExpectedToWrite > 0) {
              const pct = progress.totalBytesWritten / progress.totalBytesExpectedToWrite;
              set({ downloadProgress: Math.min(1, Math.max(0, pct)) });
            }
          }
        );

        const result = await downloadResumable.downloadAsync();
        if (!result?.uri) {
          throw new Error('APK download failed. Please check your internet connection.');
        }

        set({ downloadProgress: 1 });
        const contentUri = await FileSystem.getContentUriAsync(result.uri);

        // FLAG_GRANT_READ_URI_PERMISSION (1) | FLAG_ACTIVITY_NEW_TASK (268435456)
        await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
          data: contentUri,
          type: 'application/vnd.android.package-archive',
          flags: 1 | 268435456,
        });

        set({ installing: false, modalVisible: false, downloadProgress: 0 });
        return;
      } catch (err: any) {
        // If native IntentLauncher isn't baked into an older APK yet, fall back to direct URL open
        const msg = String(err?.message || '');
        if (
          msg.includes('ExpoIntentLauncher') ||
          msg.includes('Cannot find native module') ||
          msg.includes('MODULE_NOT_FOUND')
        ) {
          try {
            await Linking.openURL(url);
          } finally {
            set({ installing: false, modalVisible: false, downloadProgress: 0 });
          }
          return;
        }
        set({
          installing: false,
          downloadProgress: 0,
          installError: msg || 'Unable to download update. Please try again.',
        });
        return;
      }
    }

    // Fallback for non-Android or non-direct APK links
    try {
      await Linking.openURL(url);
    } finally {
      set({ installing: false, modalVisible: false, downloadProgress: 0 });
    }
  },

  setModalVisible: (visible: boolean) => set({ modalVisible: visible }),
  dismissBanner: () => set({ bannerDismissed: true }),
}));
