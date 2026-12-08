import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { saveSettings } from '../db/database';
import type { AppSettings } from '../types';

interface AppDataContextValue {
  settings: AppSettings;
  dataVersion: number;
  notifyDataChanged: () => void;
  updateAppSettings: (partial: Partial<AppSettings>) => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

interface AppDataProviderProps {
  initialSettings: AppSettings;
  children: React.ReactNode;
}

export function AppDataProvider({
  initialSettings,
  children,
}: AppDataProviderProps) {
  const [settings, setSettings] = useState<AppSettings>(initialSettings);
  const [dataVersion, setDataVersion] = useState<number>(1);

  const notifyDataChanged = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const updateAppSettings = useCallback(async (partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    await saveSettings(partial);
  }, []);

  const value = useMemo(
    () => ({ settings, dataVersion, notifyDataChanged, updateAppSettings }),
    [settings, dataVersion, notifyDataChanged, updateAppSettings],
  );

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used within an AppDataProvider');
  }
  return ctx;
}
