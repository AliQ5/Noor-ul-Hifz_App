import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { getSettings } from './src/db/database';
import type { AppSettings } from './src/types';
import { AppDataProvider, useAppData } from './src/context/AppDataContext';
import { I18nProvider } from './src/i18n/I18nContext';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { BottomTabs } from './src/navigation/BottomTabs';

function AppShell() {
  const { settings, updateAppSettings } = useAppData();

  return (
    <ThemeProvider
      mode={settings.theme}
      accentColor={settings.accentColor}
      onChangeTheme={(theme) => updateAppSettings({ theme })}
      onChangeAccent={(accentColor) => updateAppSettings({ accentColor })}
    >
      <I18nProvider
        language={settings.language}
        onChangeLanguage={(language) => updateAppSettings({ language })}
      >
        <NavigationShell />
      </I18nProvider>
    </ThemeProvider>
  );
}

function NavigationShell() {
  const { colors } = useTheme();
  const baseTheme = colors.isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <NavigationContainer theme={navTheme}>
        <BottomTabs />
      </NavigationContainer>
    </>
  );
}

export default function App() {
  const [initialSettings, setInitialSettings] = useState<AppSettings | null>(
    null,
  );

  useEffect(() => {
    getSettings()
      .then(setInitialSettings)
      .catch(() => {
        setInitialSettings({
          academyName: 'Noor-Ul-Hifz Academy',
          academySubtitle: 'Qur’an Memorization & Attendance',
          language: 'en',
          theme: 'light',
          accentColor: '#2563EB',
        });
      });
  }, []);

  if (!initialSettings) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppDataProvider initialSettings={initialSettings}>
          <AppShell />
        </AppDataProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
});
