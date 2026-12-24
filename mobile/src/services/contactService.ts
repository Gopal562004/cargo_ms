import api, { isNetworkError } from './api';
import { enqueueSyncAction, getCachedContacts, setCachedContacts } from './syncService';
import { ContactRecord, ContactType } from '../types';

function extractContacts(res: any): ContactRecord[] {
  const list =
    res?.data?.contacts ||
    res?.contacts ||
    (Array.isArray(res?.data) ? res.data : null);
  return Array.isArray(list) ? list : [];
}

export async function getAllContacts(): Promise<{ contacts: ContactRecord[]; fromCache: boolean }> {
  try {
    const res = await api.get('/contacts');
    const contacts = extractContacts(res);
    await setCachedContacts(contacts);
    return { contacts, fromCache: false };
  } catch (err) {
    if (isNetworkError(err)) {
      const cached = await getCachedContacts();
      return { contacts: cached, fromCache: true };
    }
    throw err;
  }
}

export async function createContact(payload: {
  type: ContactType;
  name: string;
  company?: string;
  address?: string;
  state?: string;
  city?: string;
  phone?: string;
  email?: string;
  taxId?: string;
  notes?: string;
}): Promise<{ contact: ContactRecord; queuedOffline: boolean }> {
  try {
    const res: any = await api.post('/contacts', payload);
    const contact = res?.data?.contact || res?.contact || res?.data;
    const cached = await getCachedContacts();
    if (contact) {
      await setCachedContacts([contact, ...cached]);
    }
    return { contact, queuedOffline: false };
  } catch (err) {
    if (isNetworkError(err)) {
      const localContact: ContactRecord = {
        ...payload,
        id: `local_c_${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      await enqueueSyncAction({
        method: 'POST',
        endpoint: '/contacts',
        payload,
        description: `Create contact ${payload.name}`,
      });
      const cached = await getCachedContacts();
      await setCachedContacts([localContact, ...cached]);
      return { contact: localContact, queuedOffline: true };
    }
    throw err;
  }
}

export async function deleteContact(id: string): Promise<void> {
  const cached = await getCachedContacts();
  try {
    await api.delete(`/contacts/${id}`);
    await setCachedContacts(cached.filter((c) => c.id !== id));
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueSyncAction({
        method: 'DELETE',
        endpoint: `/contacts/${id}`,
        description: `Delete contact ${id}`,
      });
      await setCachedContacts(cached.filter((c) => c.id !== id));
      return;
    }
    throw err;
  }
}
