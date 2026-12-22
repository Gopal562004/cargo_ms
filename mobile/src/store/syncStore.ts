import { create } from 'zustand';
import NetInfo from '@react-native-community/netinfo';
import { getApiBaseUrl, loadSavedApiUrl, setApiBaseUrl } from '../services/api';
import {
  flushSyncQueue,
  getLastSyncTimestamp,
  getSyncQueue,
  saveLastSyncTimestamp,
  testPortalConnection,
} from '../services/syncService';
import { getAllDocuments } from '../services/documentService';
import { getAllContacts } from '../services/contactService';
import { getAllTemplates } from '../services/templateService';
import { useAuthStore } from './authStore';

interface SyncState {
  portalUrl: string;
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  latencyMs: number | null;
  initSync: () => Promise<void>;
  updatePortalUrl: (url: string) => Promise<string>;
  checkConnection: () => Promise<{ ok: boolean; message: string; latencyMs: number }>;
  refreshPendingCount: () => Promise<number>;
  syncAllPortals: () => Promise<{ ok: boolean; summary: string }>;
}

let netUnsubscribe: (() => void) | null = null;

export const useSyncStore = create<SyncState>((set, get) => ({
  portalUrl: getApiBaseUrl(),
  isOnline: true,
  isSyncing: false,
  pendingCount: 0,
  lastSyncedAt: null,
  lastError: null,
  latencyMs: null,

  initSync: async () => {
    const portalUrl = await loadSavedApiUrl();
    const lastSyncedAt = await getLastSyncTimestamp();
    const queue = await getSyncQueue();
    set({ portalUrl, lastSyncedAt, pendingCount: queue.length });

    if (netUnsubscribe) netUnsubscribe();
    netUnsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      const wasOffline = !get().isOnline;
      set({ isOnline: online });
      // Auto-flush offline queue when connectivity returns
      if (online && wasOffline && get().pendingCount > 0) {
        get().syncAllPortals().catch(() => {});
      }
    });
  },

  updatePortalUrl: async (url: string) => {
    const normalized = await setApiBaseUrl(url);
    set({ portalUrl: normalized, lastError: null });
    return normalized;
  },

  checkConnection: async () => {
    const res = await testPortalConnection(get().portalUrl);
    set({
      isOnline: res.ok,
      latencyMs: res.ok ? res.latencyMs : null,
      lastError: res.ok ? null : res.message,
    });
    return res;
  },

  refreshPendingCount: async () => {
    const queue = await getSyncQueue();
    set({ pendingCount: queue.length });
    return queue.length;
  },

  syncAllPortals: async () => {
    if (get().isSyncing) return { ok: false, summary: 'Sync already in progress' };
    set({ isSyncing: true, lastError: null });

    try {
      const flushed = await flushSyncQueue();
      await Promise.allSettled([
        getAllDocuments(),
        getAllContacts(),
        getAllTemplates(),
        useAuthStore.getState().syncWithCloud().catch(() => {}),
      ]);

      const ts = await saveLastSyncTimestamp();
      set({
        isSyncing: false,
        lastSyncedAt: ts,
        pendingCount: flushed.remaining.length,
        isOnline: true,
        lastError: flushed.failed > 0 ? `${flushed.failed} queued item(s) still pending` : null,
      });

      const summary =
        flushed.synced > 0
          ? `Synced ${flushed.synced} pending change(s) & refreshed all portals.`
          : 'All portals synchronized successfully.';
      return { ok: true, summary };
    } catch (err: any) {
      const message = err?.message || 'Portal sync failed';
      set({ isSyncing: false, lastError: message });
      return { ok: false, summary: message };
    }
  },
}));
