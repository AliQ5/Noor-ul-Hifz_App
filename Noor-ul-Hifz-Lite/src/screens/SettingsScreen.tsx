import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACCENT_PRESETS, useTheme } from '../theme/ThemeContext';
import { LANGUAGES, useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import {
  clearAllAttendance,
  clearAllStudents,
  seedDemoStudents,
} from '../db/database';

export function SettingsScreen() {
  const { colors, mode, accentColor, setThemeMode, setAccentColor } = useTheme();
  const { t, language, setLanguage, isRTL } = useI18n();
  const { settings, updateAppSettings, notifyDataChanged } = useAppData();
  const insets = useSafeAreaInsets();

  const [academyName, setAcademyName] = useState(settings.academyName);
  const [academySubtitle, setAcademySubtitle] = useState(settings.academySubtitle);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleSaveBranding = async () => {
    await updateAppSettings({
      academyName: academyName.trim() || 'Noor-Ul-Hifz Academy',
      academySubtitle: academySubtitle.trim(),
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showToast(t('brandingSaved'));
  };

  const handleLanguageChange = async (code: typeof language) => {
    Haptics.selectionAsync().catch(() => {});
    setLanguage(code);
    await updateAppSettings({ language: code });
  };

  const handleThemeChange = async (nextMode: 'light' | 'dark') => {
    Haptics.selectionAsync().catch(() => {});
    setThemeMode(nextMode);
    await updateAppSettings({ theme: nextMode });
  };

  const handleAccentChange = async (hex: string) => {
    Haptics.selectionAsync().catch(() => {});
    setAccentColor(hex);
    await updateAppSettings({ accentColor: hex });
  };

  const handleSeedDemo = async () => {
    await seedDemoStudents();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    notifyDataChanged();
    showToast(t('loadDemoSuccess'));
  };

  const handleClearAttendance = () => {
    Alert.alert(t('clearAttendance'), t('clearAttendanceConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('confirm'),
        style: 'destructive',
        onPress: async () => {
          await clearAllAttendance();
          notifyDataChanged();
          showToast(t('clearedSuccess'));
        },
      },
    ]);
  };

  const handleClearStudents = () => {
    Alert.alert(t('clearStudents'), t('clearStudentsConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('confirm'),
        style: 'destructive',
        onPress: async () => {
          await clearAllStudents();
          notifyDataChanged();
          showToast(t('clearedSuccess'));
        },
      },
    ]);
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.bg, paddingTop: insets.top },
      ]}
    >
      <View
        style={[
          styles.header,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <Text style={[styles.pageTitle, { color: colors.text }]}>
          {t('settingsTitle')}
        </Text>
      </View>

      {toast ? (
        <View style={[styles.toast, { backgroundColor: colors.presentSoft }]}>
          <Ionicons name="checkmark-circle" size={17} color={colors.present} />
          <Text style={[styles.toastText, { color: colors.present }]}>
            {toast}
          </Text>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Multi-Language Section */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('languageSection')}
          </Text>
          <View style={styles.langGrid}>
            {LANGUAGES.map((lang) => {
              const active = language === lang.code;
              return (
                <Pressable
                  key={lang.code}
                  onPress={() => handleLanguageChange(lang.code)}
                  style={[
                    styles.langCard,
                    {
                      backgroundColor: active
                        ? colors.accentSoft
                        : colors.surfaceAlt,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.langNative,
                      { color: active ? colors.accent : colors.text },
                    ]}
                  >
                    {lang.nativeName}
                  </Text>
                  <Text style={[styles.langSub, { color: colors.textMuted }]}>
                    {lang.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Appearance Section */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('appearanceSection')}
          </Text>

          <View
            style={[
              styles.themeToggleRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Pressable
              onPress={() => handleThemeChange('light')}
              style={[
                styles.themeBtn,
                {
                  backgroundColor:
                    mode === 'light' ? colors.accent : colors.surfaceAlt,
                  borderColor: mode === 'light' ? colors.accent : colors.border,
                },
              ]}
            >
              <Ionicons
                name="sunny-outline"
                size={18}
                color={mode === 'light' ? '#FFFFFF' : colors.text}
              />
              <Text
                style={[
                  styles.themeBtnText,
                  { color: mode === 'light' ? '#FFFFFF' : colors.text },
                ]}
              >
                {t('lightMode')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleThemeChange('dark')}
              style={[
                styles.themeBtn,
                {
                  backgroundColor:
                    mode === 'dark' ? colors.accent : colors.surfaceAlt,
                  borderColor: mode === 'dark' ? colors.accent : colors.border,
                },
              ]}
            >
              <Ionicons
                name="moon-outline"
                size={18}
                color={mode === 'dark' ? '#FFFFFF' : colors.text}
              />
              <Text
                style={[
                  styles.themeBtnText,
                  { color: mode === 'dark' ? '#FFFFFF' : colors.text },
                ]}
              >
                {t('darkMode')}
              </Text>
            </Pressable>
          </View>

          <Text
            style={[
              styles.subLabel,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('accentColor')}
          </Text>
          <View
            style={[
              styles.swatchRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {ACCENT_PRESETS.map((preset) => {
              const active = accentColor === preset.hex;
              return (
                <Pressable
                  key={preset.hex}
                  onPress={() => handleAccentChange(preset.hex)}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: preset.hex,
                      borderWidth: active ? 3 : 0,
                      borderColor: colors.text,
                    },
                  ]}
                >
                  {active ? (
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Academy Branding */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('brandingSection')}
          </Text>

          <Text
            style={[
              styles.subLabel,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('academyNameLabel')}
          </Text>
          <TextInput
            value={academyName}
            onChangeText={setAcademyName}
            style={[
              styles.input,
              {
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.border,
                color: colors.text,
                textAlign: isRTL ? 'right' : 'left',
              },
            ]}
          />

          <Text
            style={[
              styles.subLabel,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('academySubtitleLabel')}
          </Text>
          <TextInput
            value={academySubtitle}
            onChangeText={setAcademySubtitle}
            style={[
              styles.input,
              {
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.border,
                color: colors.text,
                textAlign: isRTL ? 'right' : 'left',
              },
            ]}
          />

          <Pressable
            onPress={handleSaveBranding}
            style={[styles.saveBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={styles.saveBtnText}>{t('saveBranding')}</Text>
          </Pressable>
        </View>

        {/* Data & Quick Demo */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('dataSection')}
          </Text>

          <Pressable
            onPress={handleSeedDemo}
            style={[
              styles.actionRow,
              {
                backgroundColor: colors.accentSoft,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Ionicons name="sparkles-outline" size={18} color={colors.accent} />
            <Text style={[styles.actionRowText, { color: colors.accent }]}>
              {t('loadDemoData')}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleClearAttendance}
            style={[
              styles.actionRow,
              {
                backgroundColor: colors.lateSoft,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Ionicons name="refresh-outline" size={18} color={colors.late} />
            <Text style={[styles.actionRowText, { color: colors.late }]}>
              {t('clearAttendance')}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleClearStudents}
            style={[
              styles.actionRow,
              {
                backgroundColor: colors.absentSoft,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Ionicons name="trash-outline" size={18} color={colors.absent} />
            <Text style={[styles.actionRowText, { color: colors.absent }]}>
              {t('clearStudents')}
            </Text>
          </Pressable>
        </View>

        {/* About */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('aboutSection')}
          </Text>
          <Text
            style={[
              styles.aboutDesc,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('aboutDesc')}
          </Text>
          <Text
            style={[
              styles.versionText,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            v1.0.0 · Android & iOS
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageTitle: { fontSize: 21, fontWeight: '800' },
  toast: {
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toastText: { fontSize: 13, fontWeight: '700' },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 12 },
  langGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  langCard: {
    width: '48%',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  langNative: { fontSize: 15, fontWeight: '800' },
  langSub: { fontSize: 11.5, marginTop: 2, fontWeight: '500' },
  themeToggleRow: { gap: 10, marginBottom: 14 },
  themeBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  themeBtnText: { fontSize: 13.5, fontWeight: '700' },
  subLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 6,
  },
  swatchRow: { gap: 12, marginTop: 4 },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  saveBtn: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  actionRow: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  actionRowText: { fontSize: 13.5, fontWeight: '700' },
  aboutDesc: { fontSize: 13, lineHeight: 19 },
  versionText: { fontSize: 12, fontWeight: '600', marginTop: 8 },
});
