import { create } from 'zustand';
import { Platform } from 'react-native';
import * as Updates from 'expo-updates';

interface UpdateState {
  updateAvailable: boolean;
  checking: boolean;
  installing: boolean;
  modalVisible: boolean;
  bannerDismissed: boolean;
  checkForUpdates: (openModal?: boolean) => Promise<boolean>;
  installUpdate: () => Promise<void>;
  setModalVisible: (visible: boolean) => void;
  dismissBanner: () => void;
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  updateAvailable: false,
  checking: false,
  installing: false,
  modalVisible: false,
  bannerDismissed: false,

  checkForUpdates: async (openModal = false) => {
    if (Platform.OS === 'web' || __DEV__) {
      if (openModal) set({ modalVisible: true });
      return get().updateAvailable;
    }
    set({ checking: true });
    try {
      const res = await Updates.checkForUpdateAsync();
      set({
        updateAvailable: res.isAvailable,
        checking: false,
        modalVisible: res.isAvailable ? true : openModal,
        bannerDismissed: res.isAvailable ? false : get().bannerDismissed,
      });
      return res.isAvailable;
    } catch {
      set({
        checking: false,
        modalVisible: openModal,
      });
      return false;
    }
  },

  installUpdate: async () => {
    if (Platform.OS === 'web' || __DEV__) {
      set({ modalVisible: false });
      return;
    }
    set({ installing: true });
    try {
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      set({ installing: false, modalVisible: false });
    }
  },

  setModalVisible: (visible: boolean) => set({ modalVisible: visible }),
  dismissBanner: () => set({ bannerDismissed: true }),
}));
