export type ThemeMode = 'dark' | 'light';

export interface ThemeColors {
  bg: string;
  bgSecondary: string;
  card: string;
  cardElevated: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  purple: string;
  purpleSoft: string;
  inputBg: string;
  tabBarBg: string;
  shadow: string;
}

export const DARK_COLORS: ThemeColors = {
  bg: '#0a0e1a',
  bgSecondary: '#0f172a',
  card: '#111827',
  cardElevated: '#1e293b',
  border: '#1e293b',
  borderStrong: '#334155',
  text: '#f1f5f9',
  textSecondary: '#cbd5e1',
  textMuted: '#64748b',
  primary: '#6366f1',
  primarySoft: 'rgba(99, 102, 241, 0.14)',
  primaryText: '#818cf8',
  success: '#10b981',
  successSoft: 'rgba(16, 185, 129, 0.14)',
  warning: '#f59e0b',
  warningSoft: 'rgba(245, 158, 11, 0.14)',
  danger: '#ef4444',
  dangerSoft: 'rgba(239, 68, 68, 0.14)',
  info: '#0ea5e9',
  infoSoft: 'rgba(14, 165, 233, 0.14)',
  purple: '#a855f7',
  purpleSoft: 'rgba(168, 85, 247, 0.14)',
  inputBg: '#0f172a',
  tabBarBg: '#0b1120',
  shadow: '#000000',
};

export const LIGHT_COLORS: ThemeColors = {
  bg: '#f8fafc',
  bgSecondary: '#f1f5f9',
  card: '#ffffff',
  cardElevated: '#ffffff',
  border: '#e2e8f0',
  borderStrong: '#cbd5e1',
  text: '#0f172a',
  textSecondary: '#334155',
  textMuted: '#64748b',
  primary: '#4f46e5',
  primarySoft: '#eef2ff',
  primaryText: '#4338ca',
  success: '#059669',
  successSoft: '#ecfdf5',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  danger: '#dc2626',
  dangerSoft: '#fff1f2',
  info: '#0284c7',
  infoSoft: '#f0f9ff',
  purple: '#7c3aed',
  purpleSoft: '#f5f3ff',
  inputBg: '#ffffff',
  tabBarBg: '#ffffff',
  shadow: '#0f172a',
};
