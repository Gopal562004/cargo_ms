import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import * as authService from '../services/authService';
import {
  STORAGE_KEYS,
  clearStoredTokens,
  getStoredAccessToken,
  loadSavedApiUrl,
  setOnUnauthorized,
  setStoredTokens,
} from '../services/api';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, accessToken: string, refreshToken?: string | null) => Promise<void>;
  login: (identifier: string, password?: string, licenseKey?: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; company?: string }) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  syncWithCloud: () => Promise<any>;
  updateProfile: (data: { name?: string; company?: string; department?: string; phone?: string }) => Promise<User | null>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  setOnUnauthorized(() => {
    get().logout();
  });

  return {
    user: null,
    accessToken: null,
    isAuthenticated: false,
    isLoading: true,

    setAuth: async (user, accessToken, refreshToken) => {
      await setStoredTokens(accessToken, refreshToken);
      await AsyncStorage.setItem(STORAGE_KEYS.CACHED_USER, JSON.stringify(user));
      await AsyncStorage.setItem(STORAGE_KEYS.LOGIN_TS, String(Date.now()));
      set({ user, accessToken, isAuthenticated: true, isLoading: false });
    },

    login: async (identifier, password, licenseKey) => {
      const res = await authService.login(identifier, password, licenseKey);
      const { user, accessToken, refreshToken } = res.data;
      await get().setAuth(user, accessToken, refreshToken);
    },

    register: async (data) => {
      await authService.register(data);
    },

    logout: async () => {
      await clearStoredTokens();
      await AsyncStorage.multiRemove([STORAGE_KEYS.CACHED_USER, STORAGE_KEYS.LOGIN_TS]);
      authService.logout().catch(() => {});
      set({ user: null, accessToken: null, isAuthenticated: false, isLoading: false });
    },

    syncWithCloud: async () => {
      const res = await authService.syncSubscription();
      const updatedUser = res?.data?.user || res?.data?.data?.user;
      if (updatedUser) {
        await AsyncStorage.setItem(STORAGE_KEYS.CACHED_USER, JSON.stringify(updatedUser));
        set({ user: updatedUser });
      }
      return res;
    },

    updateProfile: async (profileData) => {
      const res = await authService.updateProfile(profileData);
      const updatedUser = res?.data?.user;
      if (updatedUser) {
        await AsyncStorage.setItem(STORAGE_KEYS.CACHED_USER, JSON.stringify(updatedUser));
        set({ user: updatedUser });
      }
      return updatedUser || null;
    },

    checkAuth: async () => {
      await loadSavedApiUrl();
      const token = await getStoredAccessToken();
      const cachedRaw = await AsyncStorage.getItem(STORAGE_KEYS.CACHED_USER);
      const loginTs = Number((await AsyncStorage.getItem(STORAGE_KEYS.LOGIN_TS)) || '0');
      const isExpired = loginTs > 0 && Date.now() - loginTs > THIRTY_DAYS_MS;

      if (!token || isExpired) {
        await clearStoredTokens();
        await AsyncStorage.multiRemove([STORAGE_KEYS.CACHED_USER, STORAGE_KEYS.LOGIN_TS]);
        set({ user: null, accessToken: null, isAuthenticated: false, isLoading: false });
        return;
      }

      if (cachedRaw) {
        try {
          const cachedUser: User = JSON.parse(cachedRaw);
          set({ user: cachedUser, accessToken: token, isAuthenticated: true, isLoading: false });
        } catch {}
      }

      try {
        const res = await Promise.race([
          authService.getMe(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Auth check timeout')), 5000)
          ),
        ]);
        const user = res?.data?.user;
        if (user) {
          await AsyncStorage.setItem(STORAGE_KEYS.CACHED_USER, JSON.stringify(user));
          await AsyncStorage.setItem(STORAGE_KEYS.LOGIN_TS, String(Date.now()));
          set({ user, accessToken: token, isAuthenticated: true, isLoading: false });
        }
      } catch {
        // Keep cached offline session active only when unreachable
        set({ isLoading: false });
      }
    },
  };
});
