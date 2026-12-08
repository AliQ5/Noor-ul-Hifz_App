import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import type { BatchSummary, Student } from '../types';

interface StudentFormModalProps {
  visible: boolean;
  editingStudent: Student | null;
  existingBatches: BatchSummary[];
  onSave: (data: { id: string; name: string; batch: string }, originalId?: string) => Promise<void>;
  onClose: () => void;
}

export function StudentFormModal({
  visible,
  editingStudent,
  existingBatches,
  onSave,
  onClose,
}: StudentFormModalProps) {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();

  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [batch, setBatch] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setId(editingStudent?.id ?? '');
      setName(editingStudent?.name ?? '');
      setBatch(editingStudent?.batch ?? '');
      setError('');
      setSaving(false);
    }
  }, [visible, editingStudent]);

  const handleSubmit = async () => {
    if (!id.trim() || !name.trim()) {
      setError(t('idRequired'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          id: id.trim(),
          name: name.trim(),
          batch: batch.trim() || t('generalBatch'),
        },
        editingStudent?.id,
      );
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(msg === 'DUPLICATE_ID' ? t('duplicateIdError') : msg || 'Error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.header,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Text style={[styles.title, { color: colors.text }]}>
              {editingStudent ? t('editStudent') : t('addStudent')}
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.absentSoft }]}>
              <Text style={[styles.errorText, { color: colors.absent }]}>
                {error}
              </Text>
            </View>
          ) : null}

          <Text
            style={[
              styles.label,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('studentId')} *
          </Text>
          <TextInput
            value={id}
            onChangeText={setId}
            placeholder="e.g. 101"
            placeholderTextColor={colors.textMuted}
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
              styles.label,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('studentName')} *
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Muhammad Abdullah"
            placeholderTextColor={colors.textMuted}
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
              styles.label,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('batchLabel')}
          </Text>
          <TextInput
            value={batch}
            onChangeText={setBatch}
            placeholder={t('fallbackBatchPlaceholder')}
            placeholderTextColor={colors.textMuted}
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

          {existingBatches.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {existingBatches.map((b) => (
                <Pressable
                  key={b.batch}
                  onPress={() => setBatch(b.batch)}
                  style={[
                    styles.batchChip,
                    {
                      backgroundColor:
                        batch === b.batch ? colors.accentSoft : colors.surfaceAlt,
                      borderColor:
                        batch === b.batch ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.batchChipText,
                      { color: batch === b.batch ? colors.accent : colors.textMuted },
                    ]}
                  >
                    {b.batch}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          <View
            style={[
              styles.actions,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Pressable
              onPress={onClose}
              style={[
                styles.btn,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <Text style={[styles.btnText, { color: colors.text }]}>
                {t('cancel')}
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              disabled={saving}
              style={[
                styles.btn,
                { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 },
              ]}
            >
              <Text style={[styles.btnText, { color: '#FFFFFF' }]}>
                {t('save')}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  errorBox: {
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 5,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
  },
  chipRow: {
    gap: 8,
    paddingTop: 10,
    paddingBottom: 4,
  },
  batchChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  batchChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  actions: {
    marginTop: 18,
    gap: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
