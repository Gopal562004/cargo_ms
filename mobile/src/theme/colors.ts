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
  primaryFg: string;
  primaryHover: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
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
  bannerBg: string;
  bannerBorder: string;
  shadow: string;
}

/**
 * Balanced, slightly sharper enterprise radii (no bubbles, no harsh 0px).
 */
export const RADII = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  sheet: 14,
  pill: 6,
} as const;

/**
 * Light theme — Maritime Freight & Aviation Cargo palette
 * (Inspired by Maersk / Kuehne+Nagel / modern freight forwarding software).
 */
export const LIGHT_COLORS: ThemeColors = {
  bg: '#f4f6f9',
  bgSecondary: '#eaeff5',
  card: '#ffffff',
  cardElevated: '#f0f4f8',
  border: '#d8e1eb',
  borderStrong: '#becbd9',
  text: '#0f1c2b',
  textSecondary: '#33485c',
  textMuted: '#64798d',
  primary: '#0f4c75',       // Deep maritime steel blue
  primaryFg: '#ffffff',
  primaryHover: '#0b3b5b',
  primarySoft: '#e6f0f7',
  primaryText: '#0f4c75',
  accent: '#0e7490',        // Freight cyan-teal
  accentSoft: '#e6f4f7',
  success: '#0f766e',       // Delivered / Synced teal-green
  successSoft: '#e6f5f3',
  warning: '#b45309',       // Draft / Pending cargo amber
  warningSoft: '#fdf4e7',
  danger: '#b91c1c',        // Cancelled / DGD hazard red
  dangerSoft: '#fceeee',
  info: '#1d5fa7',          // In-transit airway blue
  infoSoft: '#eaf2fb',
  purple: '#475569',        // Slate neutral for purchase/secondary
  purpleSoft: '#edf1f5',
  inputBg: '#ffffff',
  tabBarBg: 'rgba(255, 255, 255, 0.96)',
  bannerBg: '#0f4c75',      // Solid maritime blue banner (no gradient)
  bannerBorder: '#0b3b5b',
  shadow: '#0f1c2b',
};

/**
 * Dark theme — Deep Cargo Slate & Steel Blue palette.
 */
export const DARK_COLORS: ThemeColors = {
  bg: '#0b1218',
  bgSecondary: '#111b24',
  card: '#101a23',
  cardElevated: '#172430',
  border: '#22313f',
  borderStrong: '#304456',
  text: '#eef3f7',
  textSecondary: '#c4d1dd',
  textMuted: '#7f95a9',
  primary: '#2b7bb9',       // Crisp steel blue
  primaryFg: '#ffffff',
  primaryHover: '#23689d',
  primarySoft: '#132a3c',
  primaryText: '#6bb3e8',
  accent: '#22a6b3',        // Operational teal
  accentSoft: '#112c33',
  success: '#2dd4bf',
  successSoft: '#102927',
  warning: '#f59e0b',
  warningSoft: '#2b200e',
  danger: '#f87171',
  dangerSoft: '#2d1616',
  info: '#60a5fa',
  infoSoft: '#13263e',
  purple: '#94a3b8',
  purpleSoft: '#1a2430',
  inputBg: '#0d161e',
  tabBarBg: 'rgba(16, 26, 35, 0.96)',
  bannerBg: '#12324a',      // Solid deep sea banner (no gradient)
  bannerBorder: '#1f4b6c',
  shadow: '#000000',
};
