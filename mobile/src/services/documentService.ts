import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import api, { getApiBaseUrl, getStoredAccessToken, isNetworkError } from './api';
import {
  enqueueSyncAction,
  getCachedDocuments,
  setCachedDocuments,
} from './syncService';
import { DocumentCategory, DocumentRecord, DocumentStatus, StatusHistoryEntry } from '../types';

function extractDocuments(res: any): DocumentRecord[] {
  const list =
    res?.data?.documents ||
    res?.documents ||
    res?.data?.data?.documents ||
    (Array.isArray(res?.data) ? res.data : null);
  return Array.isArray(list) ? list : [];
}

function extractDocument(res: any): DocumentRecord | null {
  return (
    res?.data?.document ||
    res?.document ||
    res?.data?.data?.document ||
    (res?.data?.id ? res.data : null)
  );
}

export async function getAllDocuments(params: {
  category?: string;
  documentType?: string;
  status?: string;
  search?: string;
  limit?: number;
  page?: number;
} = {}): Promise<{ documents: DocumentRecord[]; fromCache: boolean }> {
  try {
    const res = await api.get('/documents', {
      params: { limit: 100, ...params },
    });
    const docs = extractDocuments(res);
    // Cache full unfiltered fetches for offline use
    if (!params.search && !params.category && !params.status && !params.documentType) {
      await setCachedDocuments(docs);
    }
    return { documents: docs, fromCache: false };
  } catch (err) {
    if (isNetworkError(err)) {
      let cached = await getCachedDocuments();
      if (params.category) {
        cached = cached.filter((d) => d.category === params.category);
      }
      if (params.documentType) {
        cached = cached.filter((d) => d.documentType === params.documentType);
      }
      if (params.status) {
        cached = cached.filter((d) => d.status === params.status);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        cached = cached.filter(
          (d) =>
            (d.documentNumber || '').toLowerCase().includes(q) ||
            (d.title || '').toLowerCase().includes(q) ||
            (d.documentType || '').toLowerCase().includes(q) ||
            JSON.stringify(d.data || {}).toLowerCase().includes(q)
        );
      }
      return { documents: cached, fromCache: true };
    }
    throw err;
  }
}

export async function getDocumentById(id: string): Promise<DocumentRecord> {
  try {
    const res = await api.get(`/documents/${id}`);
    const doc = extractDocument(res);
    if (!doc) throw new Error('Document not found');
    return doc;
  } catch (err) {
    const cached = await getCachedDocuments();
    const local = cached.find((d) => d.id === id);
    if (local) return local;
    throw err;
  }
}

export async function createDocument(payload: {
  documentType: string;
  category: DocumentCategory;
  documentNumber?: string;
  title?: string;
  status?: DocumentStatus;
  data: Record<string, any>;
}): Promise<{ document: DocumentRecord; queuedOffline: boolean }> {
  try {
    const res = await api.post('/documents', payload);
    const doc = extractDocument(res);
    if (!doc) throw new Error('Failed to create document');
    const cached = await getCachedDocuments();
    await setCachedDocuments([doc, ...cached.filter((d) => d.id !== doc.id)]);
    return { document: doc, queuedOffline: false };
  } catch (err) {
    if (isNetworkError(err)) {
      const tempId = `local_${Date.now()}`;
      const localDoc: DocumentRecord = {
        id: tempId,
        documentNumber: payload.documentNumber || `DRAFT-${Date.now().toString().slice(-4)}`,
        documentType: payload.documentType,
        category: payload.category,
        status: payload.status || 'DRAFT',
        title: payload.title || payload.documentType,
        data: payload.data || {},
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        _offlinePending: true,
      };
      await enqueueSyncAction({
        method: 'POST',
        endpoint: '/documents',
        payload,
        description: `Create ${payload.documentType} ${localDoc.documentNumber}`,
        localTempId: tempId,
      });
      const cached = await getCachedDocuments();
      await setCachedDocuments([localDoc, ...cached]);
      return { document: localDoc, queuedOffline: true };
    }
    throw err;
  }
}

export async function updateDocument(
  id: string,
  payload: Partial<{
    documentNumber: string;
    title: string;
    status: DocumentStatus;
    data: Record<string, any>;
  }>
): Promise<{ document: DocumentRecord; queuedOffline: boolean }> {
  try {
    const res = await api.put(`/documents/${id}`, payload);
    const doc = extractDocument(res);
    if (!doc) throw new Error('Failed to update document');
    const cached = await getCachedDocuments();
    await setCachedDocuments(cached.map((d) => (d.id === id ? doc : d)));
    return { document: doc, queuedOffline: false };
  } catch (err) {
    if (isNetworkError(err)) {
      const cached = await getCachedDocuments();
      const existing = cached.find((d) => d.id === id);
      const updatedDoc: DocumentRecord = {
        ...(existing || {
          id,
          documentType: 'TAX_INVOICE',
          category: 'OTHER',
          status: 'DRAFT',
          createdAt: new Date().toISOString(),
        }),
        ...payload,
        data: { ...(existing?.data || {}), ...(payload.data || {}) },
        updatedAt: new Date().toISOString(),
        _offlinePending: true,
      };
      await enqueueSyncAction({
        method: 'PUT',
        endpoint: `/documents/${id}`,
        payload,
        description: `Update document ${updatedDoc.documentNumber || id}`,
      });
      await setCachedDocuments(cached.map((d) => (d.id === id ? updatedDoc : d)));
      return { document: updatedDoc, queuedOffline: true };
    }
    throw err;
  }
}

export async function deleteDocument(id: string): Promise<{ queuedOffline: boolean }> {
  const cached = await getCachedDocuments();
  try {
    await api.delete(`/documents/${id}`);
    await setCachedDocuments(cached.filter((d) => d.id !== id));
    return { queuedOffline: false };
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueSyncAction({
        method: 'DELETE',
        endpoint: `/documents/${id}`,
        description: `Delete document ${id}`,
      });
      await setCachedDocuments(cached.filter((d) => d.id !== id));
      return { queuedOffline: true };
    }
    throw err;
  }
}

export async function duplicateDocument(id: string): Promise<DocumentRecord> {
  const res = await api.post(`/documents/${id}/duplicate`);
  const doc = extractDocument(res);
  if (!doc) throw new Error('Failed to duplicate document');
  return doc;
}

export async function updateDocumentStatus(
  id: string,
  status: DocumentStatus,
  note?: string
): Promise<{ queuedOffline: boolean }> {
  try {
    await api.patch(`/documents/${id}/status`, { status, note });
    const cached = await getCachedDocuments();
    await setCachedDocuments(
      cached.map((d) => (d.id === id ? { ...d, status, updatedAt: new Date().toISOString() } : d))
    );
    return { queuedOffline: false };
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueSyncAction({
        method: 'PATCH',
        endpoint: `/documents/${id}/status`,
        payload: { status, note },
        description: `Set status ${status}`,
      });
      const cached = await getCachedDocuments();
      await setCachedDocuments(
        cached.map((d) =>
          d.id === id ? { ...d, status, updatedAt: new Date().toISOString(), _offlinePending: true } : d
        )
      );
      return { queuedOffline: true };
    }
    throw err;
  }
}

export async function getDocumentHistory(id: string): Promise<StatusHistoryEntry[]> {
  try {
    const res: any = await api.get(`/documents/${id}/history`);
    return res?.data?.history || res?.history || [];
  } catch {
    return [];
  }
}

export async function downloadAndShareDocumentPDF(
  id: string,
  docNumber?: string | null
): Promise<string> {
  const token = await getStoredAccessToken();
  const baseUrl = getApiBaseUrl();
  const safeName = (docNumber || `CargoMS_${id.slice(-6)}`).replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileUri = `${FileSystem.cacheDirectory || FileSystem.documentDirectory}${safeName}.pdf`;

  const result = await FileSystem.downloadAsync(`${baseUrl}/documents/${id}/pdf`, fileUri, {
    headers: token ? { Authorization: `Bearer ${token}`, 'x-client-platform': 'mobile' } : {},
  });

  if (result.status !== 200) {
    throw new Error(`PDF generation failed (HTTP ${result.status})`);
  }

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: `${safeName}.pdf`,
      UTI: 'com.adobe.pdf',
    });
  }
  return result.uri;
}

export async function printDocumentPDF(id: string, docNumber?: string | null): Promise<void> {
  const token = await getStoredAccessToken();
  const baseUrl = getApiBaseUrl();
  const safeName = (docNumber || `CargoMS_${id.slice(-6)}`).replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileUri = `${FileSystem.cacheDirectory || FileSystem.documentDirectory}${safeName}.pdf`;

  const result = await FileSystem.downloadAsync(`${baseUrl}/documents/${id}/pdf`, fileUri, {
    headers: token ? { Authorization: `Bearer ${token}`, 'x-client-platform': 'mobile' } : {},
  });

  if (result.status !== 200) {
    throw new Error(`PDF generation failed (HTTP ${result.status})`);
  }

  await Print.printAsync({ uri: result.uri });
}
