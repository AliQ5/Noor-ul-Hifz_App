import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerAndroid,
} from '@react-native-community/datetimepicker';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { formatDateISO, parseISODate } from '../utils/dateUtils';

interface DatePickerModalProps {
  visible: boolean;
  valueISO: string;
  onSelect: (isoDate: string) => void;
  onClose: () => void;
  maximumDate?: Date;
  minimumDate?: Date;
}

export function DatePickerModal({
  visible,
  valueISO,
  onSelect,
  onClose,
  maximumDate,
  minimumDate,
}: DatePickerModalProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [draftDate, setDraftDate] = useState<Date>(() => parseISODate(valueISO));

  useEffect(() => {
    if (visible) {
      setDraftDate(parseISODate(valueISO));
    }
  }, [visible, valueISO]);

  // On Android, trigger the native Material date dialog imperatively
  useEffect(() => {
    if (visible && Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: parseISODate(valueISO),
        mode: 'date',
        maximumDate,
        minimumDate,
        onValueChange: (_event, selected) => {
          if (selected) {
            onSelect(formatDateISO(selected));
          }
          onClose();
        },
        onDismiss: () => {
          onClose();
        },
      });
    }
  }, [visible, valueISO, maximumDate, minimumDate, onSelect, onClose]);

  if (Platform.OS === 'android' || !visible) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={[styles.actionText, { color: colors.textMuted }]}>
                {t('cancel')}
              </Text>
            </Pressable>
            <Text style={[styles.title, { color: colors.text }]}>
              {formatDateISO(draftDate)}
            </Text>
            <Pressable
              onPress={() => {
                onSelect(formatDateISO(draftDate));
                onClose();
              }}
              hitSlop={10}
            >
              <Text style={[styles.actionText, { color: colors.accent, fontWeight: '700' }]}>
                {t('confirm')}
              </Text>
            </Pressable>
          </View>

          <DateTimePicker
            value={draftDate}
            mode="date"
            display="inline"
            maximumDate={maximumDate}
            minimumDate={minimumDate}
            themeVariant={colors.isDark ? 'dark' : 'light'}
            accentColor={colors.accent}
            onValueChange={(_event, selected) => {
              if (selected) setDraftDate(selected);
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  actionText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
