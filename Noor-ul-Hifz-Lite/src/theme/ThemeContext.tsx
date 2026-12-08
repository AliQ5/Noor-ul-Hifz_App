import React, { createContext, useContext, useMemo } from 'react';
import type { ThemeMode } from '../types';

export const ACCENT_PRESETS = [
  { name: 'Royal Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Amber', hex: '#D97706' },
];

export interface ThemePalette {
  mode: ThemeMode;
  isDark: boolean;
  accent: string;
  accentSoft: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textInverse: string;
  present: string;
  presentSoft: string;
  late: string;
  lateSoft: string;
  absent: string;
  absentSoft: string;
  danger: string;
  shadow: string;
}

interface ThemeContextValue {
  colors: ThemePalette;
  mode: ThemeMode;
  accentColor: string;
  setThemeMode: (mode: ThemeMode) => void;
  setAccentColor: (hex: string) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(37, 99, 235, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface ThemeProviderProps {
  mode: ThemeMode;
  accentColor: string;
  onChangeTheme: (mode: ThemeMode) => void;
  onChangeAccent: (hex: string) => void;
  children: React.ReactNode;
}

export function ThemeProvider({
  mode,
  accentColor,
  onChangeTheme,
  onChangeAccent,
  children,
}: ThemeProviderProps) {
  const colors = useMemo<ThemePalette>(() => {
    const isDark = mode === 'dark';
    return {
      mode,
      isDark,
      accent: accentColor,
      accentSoft: hexToRgba(accentColor, isDark ? 0.2 : 0.12),
      bg: isDark ? '#0B1120' : '#F1F5F9',
      surface: isDark ? '#111827' : '#FFFFFF',
      surfaceAlt: isDark ? '#1E293B' : '#F8FAFC',
      border: isDark ? '#1F2937' : '#E2E8F0',
      text: isDark ? '#F8FAFC' : '#0F172A',
      textMuted: isDark ? '#94A3B8' : '#64748B',
      textInverse: '#FFFFFF',
      present: '#10B981',
      presentSoft: isDark ? 'rgba(16, 185, 129, 0.18)' : '#ECFDF5',
      late: '#F59E0B',
      lateSoft: isDark ? 'rgba(245, 158, 11, 0.18)' : '#FFFBEB',
      absent: '#EF4444',
      absentSoft: isDark ? 'rgba(239, 68, 68, 0.18)' : '#FEF2F2',
      danger: '#EF4444',
      shadow: isDark ? '#000000' : '#0F172A',
    };
  }, [mode, accentColor]);

  const value = useMemo(
    () => ({
      colors,
      mode,
      accentColor,
      setThemeMode: onChangeTheme,
      setAccentColor: onChangeAccent,
    }),
    [colors, mode, accentColor, onChangeTheme, onChangeAccent],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
