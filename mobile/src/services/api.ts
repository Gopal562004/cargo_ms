import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_API_URL } from '../constants/cargo';

export const STORAGE_KEYS = {
  API_URL: 'cargoms_portal_api_url',
  ACCESS_TOKEN: 'cargoms_access_token',
  REFRESH_TOKEN: 'cargoms_refresh_token',
  CACHED_USER: 'cargoms_cached_user',
  LOGIN_TS: 'cargoms_login_timestamp',
  THEME: 'cargoms_theme_mode',
  DOCS_CACHE: 'cargoms_docs_cache',
  CONTACTS_CACHE: 'cargoms_contacts_cache',
  TEMPLATES_CACHE: 'cargoms_templates_cache',
  LEDGERS_CACHE: 'cargoms_ledgers_cache',
  SYNC_QUEUE: 'cargoms_offline_sync_queue',
  LAST_SYNC: 'cargoms_last_sync_at',
};

let currentApiBaseUrl = DEFAULT_API_URL;
let onUnauthorizedCallback: (() => void) | null = null;

export function normalizeApiUrl(rawUrl: string): string {
  let clean = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return DEFAULT_API_URL;
  if (!/^https?:\/\//i.test(clean)) {
    clean = `http://${clean}`;
  }
  return clean.endsWith('/api') ? clean : `${clean}/api`;
}

export function setOnUnauthorized(cb: () => void) {
  onUnauthorizedCallback = cb;
}

export function getApiBaseUrl(): string {
  return currentApiBaseUrl;
}

export async function loadSavedApiUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.API_URL);
    if (saved) {
      // Auto-migrate legacy Render hostname to the live deployed backend
      if (saved.includes('cargohub-api.onrender.com')) {
        currentApiBaseUrl = DEFAULT_API_URL;
        await AsyncStorage.setItem(STORAGE_KEYS.API_URL, DEFAULT_API_URL);
      } else {
        currentApiBaseUrl = normalizeApiUrl(saved);
      }
    }
  } catch {}
  return currentApiBaseUrl;
}

export async function setApiBaseUrl(url: string): Promise<string> {
  const normalized = normalizeApiUrl(url);
  currentApiBaseUrl = normalized;
  api.defaults.baseURL = normalized;
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.API_URL, normalized);
  } catch {}
  return normalized;
}

export async function getStoredAccessToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
  } catch {
    return AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  }
}

export async function setStoredTokens(accessToken: string, refreshToken?: string | null): Promise<void> {
  try {
    await SecureStore.setItemAsync(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
    if (refreshToken) {
      await SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
    }
  } catch {
    await AsyncStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
    if (refreshToken) {
      await AsyncStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
    }
  }
}

export async function getStoredRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
  } catch {
    return AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  }
}

export async function clearStoredTokens(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
    await SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
  } catch {}
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    await AsyncStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  } catch {}
}

const isNative = Platform.OS !== 'web';

const api = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
    ...(isNative ? { 'x-client-platform': 'mobile' } : {}),
  },
});

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  config.baseURL = currentApiBaseUrl;
  if (isNative) {
    config.headers['x-client-platform'] = 'mobile';
  }
  const token = await getStoredAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: any) => void;
}> = [];

function processQueue(error: any, token: string | null = null) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else if (token) resolve(token);
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response.data,
  async (error: AxiosError<any>) => {
    const originalRequest: any = error.config;
    const url: string = originalRequest?.url || '';
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest?._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await getStoredRefreshToken();
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }
        const res = await axios.post(
          `${currentApiBaseUrl}/auth/refresh`,
          { refreshToken },
          {
            headers: {
              'Content-Type': 'application/json',
              ...(isNative ? { 'x-client-platform': 'mobile' } : {}),
            },
            timeout: 15000,
          }
        );
        const payload = res.data?.data || {};
        const newAccess = payload.accessToken;
        const newRefresh = payload.refreshToken;
        if (!newAccess) throw new Error('Invalid refresh response');

        await setStoredTokens(newAccess, newRefresh);
        processQueue(null, newAccess);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshError: any) {
        processQueue(refreshError, null);
        const status = refreshError?.response?.status;
        if (status === 401 || status === 403 || refreshError?.message === 'No refresh token available') {
          await clearStoredTokens();
          onUnauthorizedCallback?.();
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    const message =
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED' ? 'Request timed out. Check portal connection.' : error.message) ||
      'Network error occurred';
    return Promise.reject(new Error(message));
  }
);

export function isNetworkError(err: any): boolean {
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('network error') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('econnrefused') ||
    msg.includes('unable to resolve host') ||
    err?.code === 'ERR_NETWORK'
  );
}

export default api;
