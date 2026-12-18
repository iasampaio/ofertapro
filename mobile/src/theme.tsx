import React, { createContext, useContext, useEffect, useState } from 'react';
import { loadLocalPrefs, saveLocalPrefs } from './services/localPrefs';

export interface ThemeColors {
  mode: 'light' | 'dark';
  primary: string;
  primaryHover: string;
  primaryDark: string;
  primarySoft: string;
  primaryAccent: string;
  lilac: string;
  secondary: string;
  background: string;
  card: string;
  elevated: string;
  inputBg: string;
  border: string;
  borderActive: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  onSolid: string;
  save: string;
  success: string;
  successSoft: string;
  dealSolid: string;
  dealSoft: string;
  dealText: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  proGold: string;
  proSoft: string;
  proText: string;
  proBg: string;
  tabBg: string;
  cardShadowOpacity: number;
}

export const DARK_COLORS: ThemeColors = {
  mode: 'dark',
  background: '#0D0A14', // --bg-app
  card: '#161122', // --bg-surface
  elevated: '#201832', // --bg-elevated
  inputBg: '#1B142B', // --bg-input
  border: '#2E2445', // --border-subtle
  borderActive: '#5B4394', // --border-active

  primary: '#7C3AED', // --brand-primary
  primaryHover: '#6D28D9', // --brand-primary-hover
  primaryDark: '#C4B5FD', // --brand-text
  primarySoft: 'rgba(139, 92, 246, 0.16)', // --brand-soft
  primaryAccent: '#A78BFA', // --brand-accent
  lilac: '#A78BFA', // --brand-accent
  secondary: '#6D28D9',

  text: '#F5F3FF', // --text-primary
  textSecondary: '#B8AED0', // --text-secondary
  textMuted: '#82759E', // --text-muted
  onSolid: '#FFFFFF',

  save: '#047857', // --success-solid
  success: '#34D399', // --success-text
  successSoft: 'rgba(16, 185, 129, 0.14)', // --success-soft

  dealSolid: '#C2410C', // --deal-solid
  dealSoft: 'rgba(249, 115, 22, 0.16)', // --deal-soft
  dealText: '#FDBA74', // --deal-text

  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.14)',
  danger: '#FCA5A5', // --danger-text
  dangerSoft: 'rgba(239, 68, 68, 0.14)', // --danger-soft

  proGold: '#FBBF24', // --pro-gold
  proSoft: 'rgba(251, 191, 36, 0.14)', // --pro-soft
  proText: '#FDE68A', // --pro-text
  proBg: '#201832',
  tabBg: '#201832',
  cardShadowOpacity: 0,
};

export const LIGHT_COLORS: ThemeColors = {
  mode: 'light',
  background: '#F6F4FA', // --bg-app
  card: '#FFFFFF', // --bg-surface
  elevated: '#EEEAF6', // --bg-elevated
  inputBg: '#FFFFFF', // --bg-input
  border: '#DFD8EE', // --border-subtle
  borderActive: '#6D28D9', // --border-active

  primary: '#6D28D9', // --brand-primary
  primaryHover: '#5B21B6', // --brand-primary-hover
  primaryDark: '#5B21B6', // --brand-text
  primarySoft: 'rgba(124, 58, 237, 0.10)', // --brand-soft
  primaryAccent: '#7C3AED', // --brand-accent
  lilac: '#7C3AED', // --brand-accent
  secondary: '#5B21B6',

  text: '#181226', // --text-primary
  textSecondary: '#4C4363', // --text-secondary
  textMuted: '#665B80', // --text-muted
  onSolid: '#FFFFFF', // --on-solid

  save: '#047857', // --success-solid
  success: '#065F46', // --success-text
  successSoft: 'rgba(5, 150, 105, 0.12)', // --success-soft

  dealSolid: '#C2410C', // --deal-solid
  dealSoft: 'rgba(234, 88, 12, 0.12)', // --deal-soft
  dealText: '#9A3412', // --deal-text

  warning: '#D97706',
  warningSoft: 'rgba(217, 119, 6, 0.12)',
  danger: '#B91C1C', // --danger-text
  dangerSoft: 'rgba(220, 38, 38, 0.10)', // --danger-soft

  proGold: '#D97706', // --pro-gold
  proSoft: 'rgba(217, 119, 6, 0.12)', // --pro-soft
  proText: '#92400E', // --pro-text
  proBg: '#2E1065',
  tabBg: '#EEEAF6',
  cardShadowOpacity: 0.06,
};

export const COLORS = DARK_COLORS;

export const STORE_META: Record<
  'shopee' | 'lomadee' | 'mercadolivre' | 'amazon' | 'aliexpress',
  { label: string; color: string; bg: string }
> = {
  shopee: { label: 'Shopee', color: '#EA580C', bg: '#FFEDD5' },
  lomadee: { label: 'Lomadee', color: '#6D28D9', bg: '#EDE9FE' },
  mercadolivre: { label: 'Mercado Livre', color: '#A16207', bg: '#FEF9C3' },
  amazon: { label: 'Amazon', color: '#1E293B', bg: '#E2E8F0' },
  aliexpress: { label: 'AliExpress', color: '#DC2626', bg: '#FEE2E2' },
};

interface ThemeContextValue {
  colors: ThemeColors;
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: DARK_COLORS,
  isDark: true,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Tema escuro como padrão, com persistência da escolha do usuário
  const [mode, setMode] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    loadLocalPrefs().then((prefs) => {
      if (prefs.themeMode === 'light' || prefs.themeMode === 'dark') {
        setMode(prefs.themeMode);
      }
    });
  }, []);

  const isDark = mode === 'dark';
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  function toggleTheme() {
    const next = isDark ? 'light' : 'dark';
    setMode(next);
    saveLocalPrefs({ themeMode: next }).catch(() => {});
  }

  return (
    <ThemeContext.Provider value={{ colors, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
