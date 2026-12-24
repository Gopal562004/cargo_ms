import api from './api';
import { User } from '../types';

export interface LoginPayload {
  email?: string;
  identifier?: string;
  password?: string;
  licenseKey?: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  data: {
    user: User;
    accessToken: string;
    refreshToken?: string;
  };
}

export function login(identifierOrEmail: string, password?: string, licenseKey?: string): Promise<AuthResponse> {
  let payload: LoginPayload = {};
  if (licenseKey && licenseKey.trim()) {
    payload = { licenseKey: licenseKey.trim().toUpperCase() };
  } else if (identifierOrEmail.trim().toUpperCase().startsWith('CRGO-')) {
    payload = { licenseKey: identifierOrEmail.trim().toUpperCase() };
  } else {
    payload = {
      email: identifierOrEmail.trim(),
      identifier: identifierOrEmail.trim(),
      password,
    };
  }
  return api.post('/auth/login', payload);
}

export function register(userData: {
  name: string;
  email: string;
  password: string;
  company?: string;
}): Promise<{ success: boolean; data: { user: User } }> {
  return api.post('/auth/register', userData);
}

export function logout(): Promise<any> {
  return api.post('/auth/logout');
}

export function getMe(): Promise<{ success: boolean; data: { user: User } }> {
  return api.get('/auth/me');
}

export function syncSubscription(): Promise<any> {
  return api.post('/auth/sync-subscription');
}

export function updateProfile(profileData: {
  name?: string;
  company?: string;
  department?: string;
  phone?: string;
}): Promise<{ success: boolean; data: { user: User } }> {
  return api.patch('/auth/profile', profileData);
}
