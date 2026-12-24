import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import api, { STORAGE_KEYS, normalizeApiUrl, getApiBaseUrl } from './api';
import { ContactRecord, DocumentRecord, LedgerRecord, SyncQueueItem, TemplateRecord } from '../types';
import { DEFAULT_CORE_LEDGERS } from '../constants/cargo';

export async function testPortalConnection(url?: string): Promise<{
  ok: boolean;
  latencyMs: number;
  url: string;
  message: string;
}> {
  const target = normalizeApiUrl(url || getApiBaseUrl());
  const start = Date.now();
  try {
    const res = await axios.get(`${target}/health`, { timeout: 8000 });
    const latencyMs = Date.now() - start;
    if (res.data?.status === 'ok' || res.status === 200) {
      return { ok: true, latencyMs, url: target, message: `Connected (${latencyMs}ms)` };
    }
    return { ok: false, latencyMs, url: target, message: 'Unexpected health response' };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return {
      ok: false,
      latencyMs,
      url: target,
      message: err?.message || 'Unable to reach portal server',
    };
  }
}

// ─── Offline Queue ──────────────────────────────────────

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.SYNC_QUEUE);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function enqueueSyncAction(
  item: Omit<SyncQueueItem, 'id' | 'createdAt'>
): Promise<SyncQueueItem[]> {
  const current = await getSyncQueue();
  const next: SyncQueueItem[] = [
    ...current,
    {
      ...item,
      id: `sq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    },
  ];
  await AsyncStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(next));
  return next;
}

export async function clearSyncQueue(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEYS.SYNC_QUEUE);
}

export async function flushSyncQueue(): Promise<{ synced: number; failed: number; remaining: SyncQueueItem[] }> {
  const queue = await getSyncQueue();
  if (queue.length === 0) return { synced: 0, failed: 0, remaining: [] };

  let synced = 0;
  const remaining: SyncQueueItem[] = [];

  for (const item of queue) {
    try {
      if (item.method === 'POST') {
        await api.post(item.endpoint, item.payload);
      } else if (item.method === 'PUT') {
        await api.put(item.endpoint, item.payload);
      } else if (item.method === 'PATCH') {
        await api.patch(item.endpoint, item.payload);
      } else if (item.method === 'DELETE') {
        await api.delete(item.endpoint);
      }
      synced++;
    } catch {
      remaining.push(item);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(remaining));
  return { synced, failed: remaining.length, remaining };
}

// ─── Local Caches ───────────────────────────────────────

export async function getCachedDocuments(): Promise<DocumentRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.DOCS_CACHE);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function setCachedDocuments(docs: DocumentRecord[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.DOCS_CACHE, JSON.stringify(docs));
  } catch {}
  // Refresh Android Home Screen Widgets whenever documents update
  try {
    const { Platform } = require('react-native');
    if (Platform.OS === 'android') {
      const React = require('react');
      const { requestWidgetUpdate } = require('react-native-android-widget');
      const {
        CargoHubStatsWidget,
        CargoHubRecentDocsWidget,
        buildWidgetSnapshot,
      } = require('../widgets/CargoHubWidgets');
      const snapshot = buildWidgetSnapshot(docs);
      requestWidgetUpdate({
        widgetName: 'CargoHubStats',
        renderWidget: () => React.createElement(CargoHubStatsWidget, { snapshot }),
      }).catch(() => {});
      requestWidgetUpdate({
        widgetName: 'CargoHubRecentDocs',
        renderWidget: () => React.createElement(CargoHubRecentDocsWidget, { snapshot }),
      }).catch(() => {});
    }
  } catch {}
}

export async function getCachedContacts(): Promise<ContactRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.CONTACTS_CACHE);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function setCachedContacts(contacts: ContactRecord[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.CONTACTS_CACHE, JSON.stringify(contacts));
  } catch {}
}

export async function getCachedTemplates(): Promise<TemplateRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.TEMPLATES_CACHE);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function setCachedTemplates(templates: TemplateRecord[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.TEMPLATES_CACHE, JSON.stringify(templates));
  } catch {}
}

export async function getCachedLedgers(): Promise<LedgerRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.LEDGERS_CACHE);
    if (!raw) return DEFAULT_CORE_LEDGERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CORE_LEDGERS;
  } catch {
    return DEFAULT_CORE_LEDGERS;
  }
}

export async function setCachedLedgers(ledgers: LedgerRecord[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.LEDGERS_CACHE, JSON.stringify(ledgers));
  } catch {}
}

export async function saveLastSyncTimestamp(iso?: string): Promise<string> {
  const ts = iso || new Date().toISOString();
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.LAST_SYNC, ts);
  } catch {}
  return ts;
}

export async function getLastSyncTimestamp(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(STORAGE_KEYS.LAST_SYNC);
  } catch {
    return null;
  }
}
