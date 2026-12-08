import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { useAppData } from '../context/AppDataContext';
import {
  getAttendanceForDate,
  getBatches,
  getStudents,
  saveAttendanceBatch,
} from '../db/database';
import type { AttendanceStatus, BatchSummary, Student } from '../types';
import {
  addDaysISO,
  formatReadableDate,
  getTodayISO,
  getYesterdayISO,
} from '../utils/dateUtils';
import { exportDailyAttendancePdf } from '../utils/pdfExport';
import { BatchFilterBar } from '../components/BatchFilterBar';
import { DatePickerModal } from '../components/DatePickerModal';
import { StudentAttendanceRow } from '../components/StudentAttendanceRow';

export function AttendanceScreen() {
  const { colors } = useTheme();
  const { t, isRTL, dir, language } = useI18n();
  const { settings, dataVersion, notifyDataChanged } = useAppData();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string>('__ALL__');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Stores non-default or loaded statuses; unmarked students default to 'present'
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [hasSavedRecords, setHasSavedRecords] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [bannerMsg, setBannerMsg] = useState<string>('');

  const loadScreenData = useCallback(async () => {
    setLoading(true);
    try {
      const [studentsList, batchesList, attendanceData] = await Promise.all([
        getStudents(),
        getBatches(),
        getAttendanceForDate(selectedDate),
      ]);
      setAllStudents(studentsList);
      setBatches(batchesList);
      setStatusMap(attendanceData.statusMap);
      setHasSavedRecords(attendanceData.hasSavedRecords);
      setIsDirty(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadScreenData();
  }, [loadScreenData, dataVersion]);

  // Students within selected batch (used for KPIs and Save scope)
  const batchStudents = useMemo(() => {
    if (selectedBatch === '__ALL__') return allStudents;
    return allStudents.filter((s) => s.batch === selectedBatch);
  }, [allStudents, selectedBatch]);

  // Visible students after search filter
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return batchStudents;
    return batchStudents.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.batch.toLowerCase().includes(q),
    );
  }, [batchStudents, searchQuery]);

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    for (const s of batchStudents) {
      const st = statusMap[s.id] ?? 'present';
      if (st === 'late') late += 1;
      else if (st === 'absent') absent += 1;
      else present += 1;
    }
    return { total: batchStudents.length, present, late, absent };
  }, [batchStudents, statusMap]);

  const handleSetStatus = useCallback(
    (studentId: string, nextStatus: AttendanceStatus) => {
      setStatusMap((prev) => ({ ...prev, [studentId]: nextStatus }));
      setIsDirty(true);
    },
    [],
  );

  const handleMarkAllPresent = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setStatusMap((prev) => {
      const next = { ...prev };
      for (const s of batchStudents) {
        next[s.id] = 'present';
      }
      return next;
    });
    setIsDirty(true);
  }, [batchStudents]);

  const handleSave = useCallback(async () => {
    if (batchStudents.length === 0) return;
    setSaving(true);
    try {
      const entries = batchStudents.map((s) => ({
        studentId: s.id,
        status: statusMap[s.id] ?? ('present' as AttendanceStatus),
      }));
      await saveAttendanceBatch(selectedDate, entries);
      setHasSavedRecords(true);
      setIsDirty(false);
      notifyDataChanged();
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      setBannerMsg(
        t('attendanceSavedSuccess', {
          count: entries.length,
          date: selectedDate,
        }),
      );
      setTimeout(() => setBannerMsg(''), 3500);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  }, [batchStudents, statusMap, selectedDate, notifyDataChanged, t]);

  const handleExportPdf = useCallback(async () => {
    if (batchStudents.length === 0) return;
    setExporting(true);
    try {
      await exportDailyAttendancePdf({
        settings,
        dir,
        date: selectedDate,
        batchLabel:
          selectedBatch === '__ALL__' ? t('allBatches') : selectedBatch,
        students: batchStudents,
        statusMap,
        labels: {
          title: t('pdfDailyTitle'),
          generatedOn: t('pdfGeneratedOn'),
          batchFilterLabel: t('batchLabel'),
          total: t('total'),
          present: t('present'),
          late: t('late'),
          absent: t('absent'),
          rate: t('attendanceRate'),
          idCol: t('studentId'),
          nameCol: t('studentName'),
          batchCol: t('batchLabel'),
          statusCol: t('statusCol'),
          signature: t('pdfPageSignature'),
        },
      });
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to generate PDF');
    } finally {
      setExporting(false);
    }
  }, [batchStudents, settings, dir, selectedDate, selectedBatch, statusMap, t]);

  const renderItem = useCallback(
    ({ item }: { item: Student }) => (
      <StudentAttendanceRow
        student={item}
        status={statusMap[item.id] ?? 'present'}
        onSetStatus={handleSetStatus}
        colors={colors}
        isRTL={isRTL}
        presentLabel={t('presentShort')}
        lateLabel={t('lateShort')}
        absentLabel={t('absentShort')}
      />
    ),
    [statusMap, handleSetStatus, colors, isRTL, t],
  );

  const todayISO = getTodayISO();
  const yesterdayISO = getYesterdayISO();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.bg, paddingTop: insets.top },
      ]}
    >
      {/* Top Header */}
      <View
        style={[
          styles.header,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={1}
            style={[
              styles.academyTitle,
              { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {settings.academyName}
          </Text>
          <Text
            style={[
              styles.pageTitle,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {t('attendanceTitle')}
          </Text>
        </View>

        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: isDirty
                ? colors.lateSoft
                : hasSavedRecords
                  ? colors.presentSoft
                  : colors.surfaceAlt,
              borderColor: isDirty
                ? colors.late
                : hasSavedRecords
                  ? colors.present
                  : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.statusBadgeText,
              {
                color: isDirty
                  ? colors.late
                  : hasSavedRecords
                    ? colors.present
                    : colors.textMuted,
              },
            ]}
          >
            {isDirty
              ? t('unsavedBadge')
              : hasSavedRecords
                ? `✓ ${t('savedBadge')}`
                : t('today')}
          </Text>
        </View>
      </View>

      {/* Date Navigation Row */}
      <View
        style={[
          styles.dateRow,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <Pressable
          onPress={() => setSelectedDate((d) => addDaysISO(d, -1))}
          style={[
            styles.dateStepBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name={isRTL ? 'chevron-forward' : 'chevron-back'}
            size={18}
            color={colors.text}
          />
        </Pressable>

        <Pressable
          onPress={() => setDatePickerOpen(true)}
          style={[
            styles.dateMainBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="calendar-outline" size={16} color={colors.accent} />
          <Text style={[styles.dateText, { color: colors.text }]}>
            {formatReadableDate(selectedDate, language)}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setSelectedDate((d) => addDaysISO(d, 1))}
          style={[
            styles.dateStepBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name={isRTL ? 'chevron-back' : 'chevron-forward'}
            size={18}
            color={colors.text}
          />
        </Pressable>

        <Pressable
          onPress={() => setSelectedDate(todayISO)}
          style={[
            styles.quickDayPill,
            {
              backgroundColor:
                selectedDate === todayISO ? colors.accent : colors.surface,
              borderColor:
                selectedDate === todayISO ? colors.accent : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.quickDayText,
              { color: selectedDate === todayISO ? '#FFFFFF' : colors.text },
            ]}
          >
            {t('today')}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setSelectedDate(yesterdayISO)}
          style={[
            styles.quickDayPill,
            {
              backgroundColor:
                selectedDate === yesterdayISO ? colors.accent : colors.surface,
              borderColor:
                selectedDate === yesterdayISO ? colors.accent : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.quickDayText,
              {
                color: selectedDate === yesterdayISO ? '#FFFFFF' : colors.text,
              },
            ]}
          >
            {t('yesterday')}
          </Text>
        </Pressable>
      </View>

      {/* Batch Filter Bar */}
      {batches.length > 0 ? (
        <BatchFilterBar
          batches={batches}
          selectedBatch={selectedBatch}
          onSelectBatch={setSelectedBatch}
          totalCount={allStudents.length}
        />
      ) : null}

      {/* Search + Hint + Reset */}
      <View
        style={[
          styles.searchRow,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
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

        <Pressable
          onPress={handleMarkAllPresent}
          style={[
            styles.resetBtn,
            { backgroundColor: colors.presentSoft, borderColor: colors.present },
          ]}
        >
          <Text style={[styles.resetBtnText, { color: colors.present }]}>
            {t('markAllPresent')}
          </Text>
        </Pressable>
      </View>

      {/* Compact Summary Strip */}
      <View
        style={[
          styles.summaryStrip,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryNum, { color: colors.text }]}>
            {counts.total}
          </Text>
          <Text style={[styles.summaryLbl, { color: colors.textMuted }]}>
            {t('total')}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryNum, { color: colors.present }]}>
            {counts.present}
          </Text>
          <Text style={[styles.summaryLbl, { color: colors.textMuted }]}>
            {t('present')}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryNum, { color: colors.late }]}>
            {counts.late}
          </Text>
          <Text style={[styles.summaryLbl, { color: colors.textMuted }]}>
            {t('late')}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryNum, { color: colors.absent }]}>
            {counts.absent}
          </Text>
          <Text style={[styles.summaryLbl, { color: colors.textMuted }]}>
            {t('absent')}
          </Text>
        </View>
      </View>

      <Text
        style={[
          styles.hintText,
          { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {t('attendanceHint')}
      </Text>

      {bannerMsg ? (
        <View style={[styles.banner, { backgroundColor: colors.presentSoft }]}>
          <Ionicons name="checkmark-circle" size={18} color={colors.present} />
          <Text style={[styles.bannerText, { color: colors.present }]}>
            {bannerMsg}
          </Text>
        </View>
      ) : null}

      {/* Main FlashList */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : allStudents.length === 0 ? (
        <View style={styles.emptyBox}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="people-outline" size={34} color={colors.accent} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {t('noStudentsYet')}
          </Text>
          <Text style={[styles.emptySub, { color: colors.textMuted }]}>
            {t('noStudentsYetSub')}
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Students')}
            style={[styles.emptyBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={styles.emptyBtnText}>{t('goToStudents')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <FlashList
            data={filteredStudents}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            extraData={{ statusMap, colors, language }}
            contentContainerStyle={{ paddingBottom: 92, paddingTop: 4 }}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Text style={{ color: colors.textMuted }}>{t('noData')}</Text>
              </View>
            }
          />
        </View>
      )}

      {/* Sticky Save + Export PDF Bar */}
      {batchStudents.length > 0 ? (
        <View
          style={[
            styles.stickyFooter,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          <Pressable
            onPress={handleExportPdf}
            disabled={exporting}
            style={[
              styles.pdfBtn,
              {
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.border,
              },
            ]}
          >
            {exporting ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <>
                <Ionicons name="document-text-outline" size={18} color={colors.accent} />
                <Text style={[styles.pdfBtnText, { color: colors.text }]}>
                  {t('exportPdf')}
                </Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={handleSave}
            disabled={saving}
            style={[
              styles.saveBtn,
              {
                backgroundColor: colors.accent,
                opacity: saving ? 0.7 : 1,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="checkmark-done" size={19} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>{t('saveAttendance')}</Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}

      <DatePickerModal
        visible={datePickerOpen}
        valueISO={selectedDate}
        onSelect={setSelectedDate}
        onClose={() => setDatePickerOpen(false)}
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
  academyTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  pageTitle: {
    fontSize: 21,
    fontWeight: '800',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  dateRow: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    alignItems: 'center',
    gap: 6,
  },
  dateStepBtn: {
    width: 34,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateMainBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '700',
  },
  quickDayPill: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickDayText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchRow: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 6,
    gap: 8,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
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
  resetBtn: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  summaryStrip: {
    marginHorizontal: 16,
    marginBottom: 4,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryNum: {
    fontSize: 16,
    fontWeight: '800',
  },
  summaryLbl: {
    fontSize: 11,
    fontWeight: '600',
  },
  divider: {
    width: 1,
    height: 24,
  },
  hintText: {
    paddingHorizontal: 18,
    paddingVertical: 3,
    fontSize: 11.5,
    fontWeight: '500',
  },
  banner: {
    marginHorizontal: 16,
    marginVertical: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerText: {
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  emptyBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 10,
    alignItems: 'center',
  },
  pdfBtn: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pdfBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
