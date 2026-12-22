import api, { isNetworkError } from './api';
import { enqueueSyncAction, getCachedTemplates, setCachedTemplates } from './syncService';
import { TemplateRecord } from '../types';

function extractTemplates(res: any): TemplateRecord[] {
  const list =
    res?.data?.templates ||
    res?.templates ||
    (Array.isArray(res?.data) ? res.data : null);
  return Array.isArray(list) ? list : [];
}

export async function getAllTemplates(documentType?: string): Promise<{
  templates: TemplateRecord[];
  fromCache: boolean;
}> {
  try {
    const res = await api.get('/templates', {
      params: documentType ? { documentType } : undefined,
    });
    const templates = extractTemplates(res);
    if (!documentType) {
      await setCachedTemplates(templates);
    }
    return { templates, fromCache: false };
  } catch (err) {
    if (isNetworkError(err)) {
      let cached = await getCachedTemplates();
      if (documentType) {
        cached = cached.filter((t) => t.documentType === documentType);
      }
      return { templates: cached, fromCache: true };
    }
    throw err;
  }
}

export async function createTemplate(payload: {
  name: string;
  description?: string;
  documentType: string;
  data: Record<string, any>;
  isDefault?: boolean;
}): Promise<{ template: TemplateRecord; queuedOffline: boolean }> {
  try {
    const res: any = await api.post('/templates', payload);
    const template = res?.data?.template || res?.template || res?.data;
    const cached = await getCachedTemplates();
    if (template) {
      await setCachedTemplates([template, ...cached]);
    }
    return { template, queuedOffline: false };
  } catch (err) {
    if (isNetworkError(err)) {
      const localTemplate: TemplateRecord = {
        ...payload,
        id: `local_t_${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      await enqueueSyncAction({
        method: 'POST',
        endpoint: '/templates',
        payload,
        description: `Create template ${payload.name}`,
      });
      const cached = await getCachedTemplates();
      await setCachedTemplates([localTemplate, ...cached]);
      return { template: localTemplate, queuedOffline: true };
    }
    throw err;
  }
}

export async function deleteTemplate(id: string): Promise<void> {
  const cached = await getCachedTemplates();
  try {
    await api.delete(`/templates/${id}`);
    await setCachedTemplates(cached.filter((t) => t.id !== id));
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueSyncAction({
        method: 'DELETE',
        endpoint: `/templates/${id}`,
        description: `Delete template ${id}`,
      });
      await setCachedTemplates(cached.filter((t) => t.id !== id));
      return;
    }
    throw err;
  }
}
