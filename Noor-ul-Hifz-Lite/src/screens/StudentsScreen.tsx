import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type ThemePalette } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import {
  deleteStudent,
  getBatches,
  getStudents,
  upsertStudent,
} from '../db/database';
import type { BatchSummary, Student } from '../types';
import { exportSampleExcelTemplate } from '../utils/excelImport';
import { BatchFilterBar } from '../components/BatchFilterBar';
import { BulkImportModal } from '../components/BulkImportModal';
import { StudentFormModal } from '../components/StudentFormModal';

interface StudentDirectoryRowProps {
  student: Student;
  colors: ThemePalette;
  isRTL: boolean;
  onEdit: (s: Student) => void;
  onDelete: (s: Student) => void;
}

const StudentDirectoryRow = memo(function StudentDirectoryRow({
  student,
  colors,
  isRTL,
  onEdit,
  onDelete,
}: StudentDirectoryRowProps) {
  return (
    <View
      style={[
        styles.rowCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          flexDirection: isRTL ? 'row-reverse' : 'row',
        },
      ]}
    >
      <View
        style={[
          styles.rowInfo,
          isRTL ? { alignItems: 'flex-end', marginLeft: 10 } : { marginRight: 10 },
        ]}
      >
        <View
          style={[
            styles.rowTop,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <View style={[styles.idBadge, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.idText, { color: colors.accent }]}>
              #{student.id}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={[
              styles.nameText,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {student.name}
          </Text>
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.batchText,
            { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {student.batch}
        </Text>
      </View>

      <View
        style={[
          styles.rowActions,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <Pressable
          onPress={() => onEdit(student)}
          style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
          hitSlop={6}
        >
          <Ionicons name="create-outline" size={18} color={colors.accent} />
        </Pressable>
        <Pressable
          onPress={() => onDelete(student)}
          style={[styles.iconBtn, { backgroundColor: colors.absentSoft }]}
          hitSlop={6}
        >
          <Ionicons name="trash-outline" size={18} color={colors.absent} />
        </Pressable>
      </View>
    </View>
  );
});

export function StudentsScreen() {
  const { colors } = useTheme();
  const { t, isRTL, language } = useI18n();
  const { dataVersion, notifyDataChanged } = useAppData();
  const insets = useSafeAreaInsets();

  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string>('__ALL__');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sList, bList] = await Promise.all([getStudents(), getBatches()]);
      setStudents(sList);
      setBatches(bList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, dataVersion]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (selectedBatch !== '__ALL__' && s.batch !== selectedBatch) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.batch.toLowerCase().includes(q)
      );
    });
  }, [students, selectedBatch, searchQuery]);

  const handleSaveStudent = useCallback(
    async (data: { id: string; name: string; batch: string }, originalId?: string) => {
      await upsertStudent(data, originalId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      notifyDataChanged();
    },
    [notifyDataChanged],
  );

  const handleDeleteStudent = useCallback(
    (s: Student) => {
      Alert.alert(
        t('deleteStudentConfirmTitle'),
        t('deleteStudentConfirmMsg', { name: s.name, id: s.id }),
        [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('delete'),
            style: 'destructive',
            onPress: async () => {
              await deleteStudent(s.id);
              notifyDataChanged();
            },
          },
        ],
      );
    },
    [notifyDataChanged, t],
  );

  const handleEdit = useCallback((s: Student) => {
    setEditingStudent(s);
    setFormOpen(true);
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: Student }) => (
      <StudentDirectoryRow
        student={item}
        colors={colors}
        isRTL={isRTL}
        onEdit={handleEdit}
        onDelete={handleDeleteStudent}
      />
    ),
    [colors, isRTL, handleEdit, handleDeleteStudent],
  );

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.bg, paddingTop: insets.top },
      ]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.title,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('studentsTitle')}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('studentCountLabel', { count: students.length })}
          </Text>
        </View>

        <Pressable
          onPress={() => exportSampleExcelTemplate().catch(() => {})}
          style={[
            styles.smallActionBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="download-outline" size={16} color={colors.accent} />
          <Text style={[styles.smallActionText, { color: colors.text }]}>
            {t('sampleTemplate')}
          </Text>
        </Pressable>
      </View>

      {/* Primary CTA Row: Bulk Import + Add Student */}
      <View
        style={[
          styles.ctaRow,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <Pressable
          onPress={() => setImportOpen(true)}
          style={[styles.primaryCta, { backgroundColor: colors.accent }]}
        >
          <Ionicons name="document-text-outline" size={18} color="#FFFFFF" />
          <Text style={styles.primaryCtaText}>{t('bulkImportExcel')}</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setEditingStudent(null);
            setFormOpen(true);
          }}
          style={[
            styles.secondaryCta,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="person-add-outline" size={18} color={colors.accent} />
          <Text style={[styles.secondaryCtaText, { color: colors.text }]}>
            {t('addStudent')}
          </Text>
        </Pressable>
      </View>

      {/* Batch Filter */}
      {batches.length > 0 ? (
        <BatchFilterBar
          batches={batches}
          selectedBatch={selectedBatch}
          onSelectBatch={setSelectedBatch}
          totalCount={students.length}
        />
      ) : null}

      {/* Search */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          <Ionicons name="search" size={17} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('searchPlaceholder')}
            placeholderTextColor={colors.textMuted}
            style={[
              styles.searchInput,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <FlashList
            data={filteredStudents}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            extraData={{ colors, language }}
            contentContainerStyle={{ paddingBottom: 24, paddingTop: 4 }}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Ionicons
                  name="file-tray-outline"
                  size={36}
                  color={colors.textMuted}
                />
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  {t('noData')}
                </Text>
              </View>
            }
          />
        </View>
      )}

      <BulkImportModal
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={notifyDataChanged}
      />

      <StudentFormModal
        visible={formOpen}
        editingStudent={editingStudent}
        existingBatches={batches}
        onSave={handleSaveStudent}
        onClose={() => setFormOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  smallActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  ctaRow: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 10,
  },
  primaryCta: {
    flex: 1.2,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  secondaryCta: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryCtaText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 6,
  },
  searchBox: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  rowCard: {
    marginHorizontal: 16,
    marginVertical: 4,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowInfo: {
    flex: 1,
    minWidth: 0,
  },
  rowTop: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
  },
  idBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  idText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  nameText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  batchText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  rowActions: {
    gap: 8,
    alignItems: 'center',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
