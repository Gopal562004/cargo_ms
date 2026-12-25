import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const PIN_KEY = 'cargohub_admin_pin_v1';
const META_KEY = 'cargohub_security_meta_v1';

async function getStoredPin(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return await AsyncStorage.getItem(PIN_KEY);
    }
    return await SecureStore.getItemAsync(PIN_KEY);
  } catch {
    return null;
  }
}

async function setStoredPin(pin: string | null): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (pin) await AsyncStorage.setItem(PIN_KEY, pin);
      else await AsyncStorage.removeItem(PIN_KEY);
      return;
    }
    if (pin) await SecureStore.setItemAsync(PIN_KEY, pin);
    else await SecureStore.deleteItemAsync(PIN_KEY);
  } catch {}
}

interface SecurityState {
  pinEnabled: boolean;
  pinCode: string | null;
  biometricEnabled: boolean;
  loaded: boolean;
  loadSecurity: () => Promise<void>;
  setPin: (pin: string) => Promise<void>;
  removePin: () => Promise<void>;
  verifyPin: (pin: string) => boolean;
  setBiometricEnabled: (enabled: boolean) => Promise<void>;
}

export const useSecurityStore = create<SecurityState>((set, get) => ({
  pinEnabled: false,
  pinCode: null,
  biometricEnabled: false,
  loaded: false,

  loadSecurity: async () => {
    try {
      const [pin, rawMeta] = await Promise.all([
        getStoredPin(),
        AsyncStorage.getItem(META_KEY),
      ]);
      const meta = rawMeta ? JSON.parse(rawMeta) : {};
      set({
        pinCode: pin || null,
        pinEnabled: Boolean(pin),
        biometricEnabled: Boolean(meta?.biometricEnabled),
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    }
  },

  setPin: async (pin: string) => {
    const clean = pin.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) return;
    await setStoredPin(clean);
    set({ pinCode: clean, pinEnabled: true });
  },

  removePin: async () => {
    await setStoredPin(null);
    await AsyncStorage.setItem(META_KEY, JSON.stringify({ biometricEnabled: false }));
    set({ pinCode: null, pinEnabled: false, biometricEnabled: false });
  },

  verifyPin: (pin: string) => {
    const current = get().pinCode;
    if (!current) return true;
    return pin === current;
  },

  setBiometricEnabled: async (enabled: boolean) => {
    await AsyncStorage.setItem(META_KEY, JSON.stringify({ biometricEnabled: enabled }));
    set({ biometricEnabled: enabled });
  },
}));
