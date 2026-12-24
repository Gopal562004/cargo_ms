import api from './api';
import { User } from '../types';

export async function fetchUsers(): Promise<User[]> {
  const res: any = await api.get('/users');
  return res?.data?.users || res?.users || [];
}

export async function createUser(userData: {
  name: string;
  email?: string;
  username?: string;
  password: string;
  role?: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  company?: string;
  department?: string;
  allowedServices?: string[];
  subscriptionPlan?: string;
  subscriptionDuration?: string;
}): Promise<any> {
  return api.post('/users', userData);
}

export async function updateUser(id: string, userData: Partial<User>): Promise<any> {
  return api.put(`/users/${id}`, userData);
}

export async function updateUserPassword(id: string, newPassword: string): Promise<any> {
  return api.put(`/users/${id}/password`, { newPassword });
}

export async function extendUserSubscription(
  id: string,
  data: { duration: string; plan?: string }
): Promise<any> {
  return api.post(`/users/${id}/extend`, data);
}

export async function regenerateUserLicenseKey(id: string): Promise<any> {
  return api.post(`/users/${id}/regenerate-license`);
}

export async function fetchUserActivityLogs(id: string): Promise<any[]> {
  const res: any = await api.get(`/users/${id}/activity`);
  return res?.data?.logs || res?.logs || [];
}

export async function deleteUser(id: string): Promise<any> {
  return api.delete(`/users/${id}`);
}
