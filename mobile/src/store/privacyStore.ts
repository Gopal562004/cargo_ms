import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PRIVACY_KEY = 'cargoms_privacy_masking_v1';

interface PrivacyState {
  maskEnabled: boolean;
  loadPrivacy: () => Promise<void>;
  toggleMask: () => Promise<void>;
  setMask: (enabled: boolean) => Promise<void>;
}

export const usePrivacyStore = create<PrivacyState>((set, get) => ({
  maskEnabled: false,

  loadPrivacy: async () => {
    try {
      const raw = await AsyncStorage.getItem(PRIVACY_KEY);
      set({ maskEnabled: raw === 'true' });
    } catch {}
  },

  toggleMask: async () => {
    await get().setMask(!get().maskEnabled);
  },

  setMask: async (enabled: boolean) => {
    set({ maskEnabled: enabled });
    try {
      await AsyncStorage.setItem(PRIVACY_KEY, String(enabled));
    } catch {}
  },
}));
