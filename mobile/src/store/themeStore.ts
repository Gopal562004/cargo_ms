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
  mode: 'dark',
  colors: DARK_COLORS,
  hydrated: false,

  loadTheme: async () => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEYS.THEME);
      const mode: ThemeMode = saved === 'light' ? 'light' : 'dark';
      set({ mode, colors: mode === 'light' ? LIGHT_COLORS : DARK_COLORS, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },

  toggleTheme: async () => {
    const next: ThemeMode = get().mode === 'dark' ? 'light' : 'dark';
    await get().setTheme(next);
  },

  setTheme: async (mode: ThemeMode) => {
    set({ mode, colors: mode === 'light' ? LIGHT_COLORS : DARK_COLORS });
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.THEME, mode);
    } catch {}
  },
}));
