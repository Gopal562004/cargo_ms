import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DARK_COLORS, LIGHT_COLORS, ThemeColors, ThemeMode } from '../theme/colors';
import { STORAGE_KEYS } from '../services/api';

interface ThemeState {
  mode: ThemeMode;
  colors: ThemeColors;
  hydrated: boolean;
  loadTheme: () => Promise<void>;
  toggleTheme: () => Promise<void>;
  setTheme: (mode: ThemeMode) => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'light',
  colors: LIGHT_COLORS,
  hydrated: false,

  loadTheme: async () => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEYS.THEME);
      const mode: ThemeMode = saved === 'dark' ? 'dark' : 'light';
      set({ mode, colors: mode === 'dark' ? DARK_COLORS : LIGHT_COLORS, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },

  toggleTheme: async () => {
    const next: ThemeMode = get().mode === 'dark' ? 'light' : 'dark';
    await get().setTheme(next);
  },

  setTheme: async (mode: ThemeMode) => {
    set({ mode, colors: mode === 'dark' ? DARK_COLORS : LIGHT_COLORS });
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.THEME, mode);
    } catch {}
  },
}));
