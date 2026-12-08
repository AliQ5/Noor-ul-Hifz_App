import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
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
  getBatches,
  getBulkAttendanceReport,
  getStudentAttendanceDetail,
  getStudents,
  type ReportStatusFilter,
} from '../db/database';
import type {
  BatchSummary,
  BulkReportRow,
  Student,
  StudentDetailReport,
  StudentHistoryEntry,
} from '../types';
import {
  addDaysISO,
  formatReadableDate,
  getStartOfMonthISO,
  getTodayISO,
  getYesterdayISO,
} from '../utils/dateUtils';
import {
  exportBulkReportPdf,
  exportIndividualStudentPdf,
} from '../utils/pdfExport';
import { BatchFilterBar } from '../components/BatchFilterBar';
import { DatePickerModal } from '../components/DatePickerModal';

type ReportMode = 'bulk' | 'individual';
type RangePreset = 'today' | 'yesterday' | '7days' | 'month' | 'custom';

interface BulkRowCardProps {
  item: BulkReportRow;
  colors: ThemePalette;
  isRTL: boolean;
  presentLabel: string;
  lateLabel: string;
  absentLabel: string;
  onPress: (studentId: string) => void;
}

const BulkRowCard = memo(function BulkRowCard({
  item,
  colors,
  isRTL,
  presentLabel,
  lateLabel,
  absentLabel,
  onPress,
}: BulkRowCardProps) {
  const rateColor =
    item.totalDays === 0
      ? colors.textMuted
      : item.attendanceRate >= 90
        ? colors.present
        : item.attendanceRate >= 75
          ? colors.late
          : colors.absent;

  return (
    <Pressable
      onPress={() => onPress(item.studentId)}
      style={[
        styles.bulkCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          flexDirection: isRTL ? 'row-reverse' : 'row',
        },
      ]}
    >
      <View
        style={[
          styles.bulkLeft,
          isRTL ? { alignItems: 'flex-end', marginLeft: 10 } : { marginRight: 10 },
        ]}
      >
        <View
          style={[
            styles.bulkTopLine,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <View style={[styles.idBadge, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.idText, { color: colors.accent }]}>
              #{item.studentId}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={[
              styles.nameText,
              { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
            ]}
          >
            {item.name}
          </Text>
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.batchText,
            { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {item.batch}
        </Text>
      </View>

      <View
        style={[
          styles.bulkStats,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <View style={[styles.miniStat, { backgroundColor: colors.presentSoft }]}>
          <Text style={[styles.miniNum, { color: colors.present }]}>
            {item.presentCount}
          </Text>
          <Text style={[styles.miniLbl, { color: colors.present }]}>
            {presentLabel}
          </Text>
        </View>
        <View style={[styles.miniStat, { backgroundColor: colors.lateSoft }]}>
          <Text style={[styles.miniNum, { color: colors.late }]}>
            {item.lateCount}
          </Text>
          <Text style={[styles.miniLbl, { color: colors.late }]}>
            {lateLabel}
          </Text>
        </View>
        <View style={[styles.miniStat, { backgroundColor: colors.absentSoft }]}>
          <Text style={[styles.miniNum, { color: colors.absent }]}>
            {item.absentCount}
          </Text>
          <Text style={[styles.miniLbl, { color: colors.absent }]}>
            {absentLabel}
          </Text>
        </View>
        <View style={styles.ratePill}>
          <Text style={[styles.rateText, { color: rateColor }]}>
            {item.totalDays > 0 ? `${item.attendanceRate}%` : '—'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

export function ReportsScreen() {
  const { colors } = useTheme();
  const { t, isRTL, dir, language } = useI18n();
  const { settings, dataVersion } = useAppData();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<ReportMode>('bulk');
  const [preset, setPreset] = useState<RangePreset>('month');
  const [fromDate, setFromDate] = useState<string>(() => getStartOfMonthISO());
  const [toDate, setToDate] = useState<string>(() => getTodayISO());
  const [pickerTarget, setPickerTarget] = useState<'from' | 'to' | null>(null);

  // Shared metadata
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [allStudents, setAllStudents] = useState<Student[]>([]);

  // Bulk filters & data
  const [selectedBatch, setSelectedBatch] = useState<string>('__ALL__');
  const [statusFilter, setStatusFilter] = useState<ReportStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [bulkRows, setBulkRows] = useState<BulkReportRow[]>([]);
  const [loadingBulk, setLoadingBulk] = useState<boolean>(true);

  // Individual student data
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [studentPickerOpen, setStudentPickerOpen] = useState<boolean>(false);
  const [studentPickerSearch, setStudentPickerSearch] = useState<string>('');
  const [detailReport, setDetailReport] = useState<StudentDetailReport | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);

  const [exporting, setExporting] = useState<boolean>(false);

  // Load batches and student list
  useEffect(() => {
    let active = true;
    Promise.all([getBatches(), getStudents()])
      .then(([bList, sList]) => {
        if (!active) return;
        setBatches(bList);
        setAllStudents(sList);
        if (!selectedStudentId && sList.length > 0) {
          setSelectedStudentId(sList[0].id);
        } else if (
          selectedStudentId &&
          sList.length > 0 &&
          !sList.some((s) => s.id === selectedStudentId)
        ) {
          setSelectedStudentId(sList[0].id);
        }
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [dataVersion, selectedStudentId]);

  // Load Bulk Report
  useEffect(() => {
    if (mode !== 'bulk') return;
    let active = true;
    setLoadingBulk(true);
    getBulkAttendanceReport(
      fromDate,
      toDate,
      selectedBatch,
      statusFilter,
      searchQuery,
    )
      .then((rows) => {
        if (active) setBulkRows(rows);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoadingBulk(false);
      });
    return () => {
      active = false;
    };
  }, [mode, fromDate, toDate, selectedBatch, statusFilter, searchQuery, dataVersion]);

  // Load Individual Report
  useEffect(() => {
    if (mode !== 'individual' || !selectedStudentId) {
      setDetailReport(null);
      return;
    }
    let active = true;
    setLoadingDetail(true);
    getStudentAttendanceDetail(selectedStudentId, fromDate, toDate)
      .then((res) => {
        if (active) setDetailReport(res);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [mode, selectedStudentId, fromDate, toDate, dataVersion]);

  const applyPreset = (p: RangePreset) => {
    Haptics.selectionAsync().catch(() => {});
    const today = getTodayISO();
    setPreset(p);
    if (p === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (p === 'yesterday') {
      const y = getYesterdayISO();
      setFromDate(y);
      setToDate(y);
    } else if (p === '7days') {
      setFromDate(addDaysISO(today, -6));
      setToDate(today);
    } else if (p === 'month') {
      setFromDate(getStartOfMonthISO(today));
      setToDate(today);
    }
  };

  const handleDatePicked = (iso: string) => {
    setPreset('custom');
    if (pickerTarget === 'from') {
      setFromDate(iso);
      if (iso > toDate) setToDate(iso);
    } else if (pickerTarget === 'to') {
      setToDate(iso);
      if (iso < fromDate) setFromDate(iso);
    }
  };

  const bulkSummary = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let rateSum = 0;
    let rateCount = 0;
    for (const r of bulkRows) {
      present += r.presentCount;
      late += r.lateCount;
      absent += r.absentCount;
      if (r.totalDays > 0) {
        rateSum += r.attendanceRate;
        rateCount += 1;
      }
    }
    return {
      count: bulkRows.length,
      present,
      late,
      absent,
      avgRate: rateCount > 0 ? Math.round(rateSum / rateCount) : 0,
    };
  }, [bulkRows]);

  const handleOpenStudentDetail = useCallback((studentId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedStudentId(studentId);
    setMode('individual');
  }, []);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      if (mode === 'bulk') {
        await exportBulkReportPdf({
          settings,
          dir,
          fromDate,
          toDate,
          batchLabel:
            selectedBatch === '__ALL__' ? t('allBatches') : selectedBatch,
          rows: bulkRows,
          labels: {
            title: t('pdfBulkTitle'),
            generatedOn: t('pdfGeneratedOn'),
            dateRangeLabel: t('pdfDateRange'),
            batchFilterLabel: t('batchLabel'),
            totalStudents: t('totalStudents'),
            avgRate: t('avgAttendance'),
            present: t('present'),
            late: t('late'),
            absent: t('absent'),
            days: t('totalDays'),
            rate: t('attendanceRate'),
            idCol: t('studentId'),
            nameCol: t('studentName'),
            batchCol: t('batchLabel'),
            signature: t('pdfPageSignature'),
          },
        });
      } else if (detailReport) {
        await exportIndividualStudentPdf({
          settings,
          dir,
          report: detailReport,
          labels: {
            title: t('pdfIndividualTitle'),
            generatedOn: t('pdfGeneratedOn'),
            dateRangeLabel: t('pdfDateRange'),
            idLabel: t('studentId'),
            nameLabel: t('studentName'),
            batchLabel: t('batchLabel'),
            days: t('totalDays'),
            present: t('present'),
            late: t('late'),
            absent: t('absent'),
            rate: t('attendanceRate'),
            dateCol: t('dateCol'),
            statusCol: t('statusCol'),
            signature: t('pdfPageSignature'),
          },
        });
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to export PDF');
    } finally {
      setExporting(false);
    }
  };

  const pickerStudents = useMemo(() => {
    const q = studentPickerSearch.trim().toLowerCase();
    if (!q) return allStudents;
    return allStudents.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.batch.toLowerCase().includes(q),
    );
  }, [allStudents, studentPickerSearch]);

  const renderBulkItem = useCallback(
    ({ item }: { item: BulkReportRow }) => (
      <BulkRowCard
        item={item}
        colors={colors}
        isRTL={isRTL}
        presentLabel={t('presentShort')}
        lateLabel={t('lateShort')}
        absentLabel={t('absentShort')}
        onPress={handleOpenStudentDetail}
      />
    ),
    [colors, isRTL, t, handleOpenStudentDetail],
  );

  const renderHistoryItem = useCallback(
    ({ item }: { item: StudentHistoryEntry }) => {
      const badgeColor =
        item.status === 'present'
          ? colors.present
          : item.status === 'late'
            ? colors.late
            : colors.absent;
      const badgeBg =
        item.status === 'present'
          ? colors.presentSoft
          : item.status === 'late'
            ? colors.lateSoft
            : colors.absentSoft;
      const statusText =
        item.status === 'present'
          ? t('present')
          : item.status === 'late'
            ? t('late')
            : t('absent');

      return (
        <View
          style={[
            styles.historyRow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          <View>
            <Text style={[styles.historyDate, { color: colors.text }]}>
              {formatReadableDate(item.date, language)}
            </Text>
            <Text style={[styles.historyIso, { color: colors.textMuted }]}>
              {item.date}
            </Text>
          </View>

          <View style={[styles.statusChip, { backgroundColor: badgeBg }]}>
            <Text style={[styles.statusChipText, { color: badgeColor }]}>
              {statusText}
            </Text>
          </View>
        </View>
      );
    },
    [colors, isRTL, language, t],
  );

  const statusFilters: Array<{ key: ReportStatusFilter; label: string }> = [
    { key: 'all', label: t('statusAll') },
    { key: 'has_absent', label: t('statusHasAbsent') },
    { key: 'has_late', label: t('statusHasLate') },
    { key: 'perfect', label: t('statusPerfect') },
  ];

  const currentStudentIndex = useMemo(
    () => allStudents.findIndex((s) => s.id === selectedStudentId),
    [allStudents, selectedStudentId],
  );

  const cycleStudent = (delta: number) => {
    if (allStudents.length === 0) return;
    const idx = currentStudentIndex >= 0 ? currentStudentIndex : 0;
    const nextIdx = (idx + delta + allStudents.length) % allStudents.length;
    setSelectedStudentId(allStudents[nextIdx].id);
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.bg, paddingTop: insets.top },
      ]}
    >
      {/* Header + Export PDF */}
      <View
        style={[
          styles.header,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <Text style={[styles.title, { color: colors.text }]}>
          {t('reportsTitle')}
        </Text>

        <Pressable
          onPress={handleExportPdf}
          disabled={
            exporting ||
            (mode === 'bulk' ? bulkRows.length === 0 : !detailReport)
          }
          style={[
            styles.exportBtn,
            {
              backgroundColor: colors.accent,
              opacity:
                exporting ||
                (mode === 'bulk' ? bulkRows.length === 0 : !detailReport)
                  ? 0.5
                  : 1,
            },
          ]}
        >
          {exporting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="document-text-outline" size={16} color="#FFFFFF" />
              <Text style={styles.exportBtnText}>
                {mode === 'bulk' ? t('exportBulkPdf') : t('exportStudentPdf')}
              </Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Mode Segmented Toggle: Bulk vs Individual */}
      <View
        style={[
          styles.segmented,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <Pressable
          onPress={() => setMode('bulk')}
          style={[
            styles.segBtn,
            mode === 'bulk' && { backgroundColor: colors.accent },
          ]}
        >
          <Ionicons
            name="layers-outline"
            size={16}
            color={mode === 'bulk' ? '#FFFFFF' : colors.textMuted}
          />
          <Text
            style={[
              styles.segText,
              { color: mode === 'bulk' ? '#FFFFFF' : colors.text },
            ]}
          >
            {t('bulkMode')}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setMode('individual')}
          style={[
            styles.segBtn,
            mode === 'individual' && { backgroundColor: colors.accent },
          ]}
        >
          <Ionicons
            name="person-outline"
            size={16}
            color={mode === 'individual' ? '#FFFFFF' : colors.textMuted}
          />
          <Text
            style={[
              styles.segText,
              { color: mode === 'individual' ? '#FFFFFF' : colors.text },
            ]}
          >
            {t('individualMode')}
          </Text>
        </Pressable>
      </View>

      {/* Date Range Presets */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={[
          styles.presetsRow,
          isRTL && { flexDirection: 'row-reverse' },
        ]}
      >
        {(
          [
            ['today', t('today')],
            ['yesterday', t('yesterday')],
            ['7days', t('last7Days')],
            ['month', t('thisMonth')],
            ['custom', t('customRange')],
          ] as Array<[RangePreset, string]>
        ).map(([key, label]) => {
          const active = preset === key;
          return (
            <Pressable
              key={key}
              onPress={() => {
                if (key === 'custom') setPickerTarget('from');
                else applyPreset(key);
              }}
              style={[
                styles.presetChip,
                {
                  backgroundColor: active ? colors.accentSoft : colors.surface,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.presetText,
                  { color: active ? colors.accent : colors.text },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Custom From - To Date Pickers */}
      <View
        style={[
          styles.rangeRow,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <Pressable
          onPress={() => setPickerTarget('from')}
          style={[
            styles.dateInputBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.dateLbl, { color: colors.textMuted }]}>
            {t('from')}:
          </Text>
          <Text style={[styles.dateVal, { color: colors.text }]}>
            {fromDate}
          </Text>
          <Ionicons name="calendar-outline" size={15} color={colors.accent} />
        </Pressable>

        <Ionicons
          name={isRTL ? 'arrow-back' : 'arrow-forward'}
          size={16}
          color={colors.textMuted}
        />

        <Pressable
          onPress={() => setPickerTarget('to')}
          style={[
            styles.dateInputBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.dateLbl, { color: colors.textMuted }]}>
            {t('to')}:
          </Text>
          <Text style={[styles.dateVal, { color: colors.text }]}>{toDate}</Text>
          <Ionicons name="calendar-outline" size={15} color={colors.accent} />
        </Pressable>
      </View>

      {mode === 'bulk' ? (
        <View style={{ flex: 1 }}>
          {batches.length > 0 ? (
            <BatchFilterBar
              batches={batches}
              selectedBatch={selectedBatch}
              onSelectBatch={setSelectedBatch}
              totalCount={allStudents.length}
            />
          ) : null}

          {/* Status Filter + Search */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={[
              styles.presetsRow,
              isRTL && { flexDirection: 'row-reverse' },
            ]}
          >
            {statusFilters.map((sf) => {
              const active = statusFilter === sf.key;
              return (
                <Pressable
                  key={sf.key}
                  onPress={() => setStatusFilter(sf.key)}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      { color: active ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    {sf.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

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
              <Ionicons name="search" size={16} color={colors.textMuted} />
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
                  <Ionicons
                    name="close-circle"
                    size={16}
                    color={colors.textMuted}
                  />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Bulk KPI Strip */}
          <View
            style={[
              styles.kpiStrip,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <View style={styles.kpiItem}>
              <Text style={[styles.kpiVal, { color: colors.text }]}>
                {bulkSummary.count}
              </Text>
              <Text style={[styles.kpiLbl, { color: colors.textMuted }]}>
                {t('totalStudents')}
              </Text>
            </View>
            <View style={styles.kpiItem}>
              <Text style={[styles.kpiVal, { color: colors.accent }]}>
                {bulkSummary.avgRate}%
              </Text>
              <Text style={[styles.kpiLbl, { color: colors.textMuted }]}>
                {t('avgAttendance')}
              </Text>
            </View>
            <View style={styles.kpiItem}>
              <Text style={[styles.kpiVal, { color: colors.present }]}>
                {bulkSummary.present}
              </Text>
              <Text style={[styles.kpiLbl, { color: colors.textMuted }]}>
                {t('present')}
              </Text>
            </View>
            <View style={styles.kpiItem}>
              <Text style={[styles.kpiVal, { color: colors.late }]}>
                {bulkSummary.late}
              </Text>
              <Text style={[styles.kpiLbl, { color: colors.textMuted }]}>
                {t('late')}
              </Text>
            </View>
            <View style={styles.kpiItem}>
              <Text style={[styles.kpiVal, { color: colors.absent }]}>
                {bulkSummary.absent}
              </Text>
              <Text style={[styles.kpiLbl, { color: colors.textMuted }]}>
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
            {t('tapStudentToInspect')}
          </Text>

          {loadingBulk ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <FlashList
                data={bulkRows}
                renderItem={renderBulkItem}
                keyExtractor={(item) => item.studentId}
                extraData={{ colors, language }}
                contentContainerStyle={{ paddingBottom: 24, paddingTop: 4 }}
                ListEmptyComponent={
                  <View style={styles.centerBox}>
                    <Text style={{ color: colors.textMuted }}>
                      {t('noRecordsInRange')}
                    </Text>
                  </View>
                }
              />
            </View>
          )}
        </View>
      ) : (
        /* INDIVIDUAL STUDENT REPORT MODE */
        <View style={{ flex: 1 }}>
          {/* Student Selector Bar */}
          <View
            style={[
              styles.studentSelectorRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Pressable
              onPress={() => cycleStudent(-1)}
              style={[
                styles.cycleBtn,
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
              onPress={() => setStudentPickerOpen(true)}
              style={[
                styles.studentPickerBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                },
              ]}
            >
              <Ionicons name="person-circle-outline" size={20} color={colors.accent} />
              <Text
                numberOfLines={1}
                style={[
                  styles.studentPickerText,
                  { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {detailReport
                  ? `#${detailReport.student.id} — ${detailReport.student.name}`
                  : t('pickStudentPlaceholder')}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
            </Pressable>

            <Pressable
              onPress={() => cycleStudent(1)}
              style={[
                styles.cycleBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                size={18}
                color={colors.text}
              />
            </Pressable>
          </View>

          {loadingDetail ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          ) : !detailReport ? (
            <View style={styles.centerBox}>
              <Text style={{ color: colors.textMuted }}>{t('noData')}</Text>
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              {/* Profile + KPI Card */}
              <View
                style={[
                  styles.profileCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.profileTop,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.profileName,
                        { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {detailReport.student.name}
                    </Text>
                    <Text
                      style={[
                        styles.profileSub,
                        {
                          color: colors.textMuted,
                          textAlign: isRTL ? 'right' : 'left',
                        },
                      ]}
                    >
                      #{detailReport.student.id} · {detailReport.student.batch}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.bigRateBadge,
                      { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <Text style={[styles.bigRateText, { color: colors.accent }]}>
                      {detailReport.totalDays > 0
                        ? `${detailReport.attendanceRate}%`
                        : '—'}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.detailKpiRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <View
                    style={[
                      styles.detailKpiChip,
                      { backgroundColor: colors.surfaceAlt },
                    ]}
                  >
                    <Text style={[styles.detailKpiNum, { color: colors.text }]}>
                      {detailReport.totalDays}
                    </Text>
                    <Text style={[styles.detailKpiLbl, { color: colors.textMuted }]}>
                      {t('totalDays')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.detailKpiChip,
                      { backgroundColor: colors.presentSoft },
                    ]}
                  >
                    <Text style={[styles.detailKpiNum, { color: colors.present }]}>
                      {detailReport.presentCount}
                    </Text>
                    <Text style={[styles.detailKpiLbl, { color: colors.present }]}>
                      {t('present')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.detailKpiChip,
                      { backgroundColor: colors.lateSoft },
                    ]}
                  >
                    <Text style={[styles.detailKpiNum, { color: colors.late }]}>
                      {detailReport.lateCount}
                    </Text>
                    <Text style={[styles.detailKpiLbl, { color: colors.late }]}>
                      {t('late')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.detailKpiChip,
                      { backgroundColor: colors.absentSoft },
                    ]}
                  >
                    <Text style={[styles.detailKpiNum, { color: colors.absent }]}>
                      {detailReport.absentCount}
                    </Text>
                    <Text style={[styles.detailKpiLbl, { color: colors.absent }]}>
                      {t('absent')}
                    </Text>
                  </View>
                </View>
              </View>

              <Text
                style={[
                  styles.sectionHeader,
                  { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('dailyLog')}
              </Text>

              <View style={{ flex: 1 }}>
                <FlashList
                  data={detailReport.entries}
                  renderItem={renderHistoryItem}
                  keyExtractor={(item) => item.date}
                  extraData={{ colors, language }}
                  contentContainerStyle={{ paddingBottom: 24 }}
                  ListEmptyComponent={
                    <View style={styles.centerBox}>
                      <Text style={{ color: colors.textMuted }}>
                        {t('noRecordsInRange')}
                      </Text>
                    </View>
                  }
                />
              </View>
            </View>
          )}
        </View>
      )}

      {/* Date Picker Modal */}
      <DatePickerModal
        visible={pickerTarget !== null}
        valueISO={pickerTarget === 'from' ? fromDate : toDate}
        onSelect={handleDatePicked}
        onClose={() => setPickerTarget(null)}
      />

      {/* Searchable Student Picker Modal */}
      <Modal
        visible={studentPickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setStudentPickerOpen(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.bg }]}>
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {t('selectStudent')}
            </Text>
            <Pressable onPress={() => setStudentPickerOpen(false)} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>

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
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                value={studentPickerSearch}
                onChangeText={setStudentPickerSearch}
                placeholder={t('searchStudentPrompt')}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.searchInput,
                  { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
                ]}
              />
            </View>
          </View>

          <View style={{ flex: 1 }}>
            <FlashList
              data={pickerStudents}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setSelectedStudentId(item.id);
                    setStudentPickerOpen(false);
                  }}
                  style={[
                    styles.pickerRow,
                    {
                      backgroundColor:
                        item.id === selectedStudentId
                          ? colors.accentSoft
                          : colors.surface,
                      borderColor: colors.border,
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <Text style={[styles.idText, { color: colors.accent }]}>
                    #{item.id}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.nameText,
                        {
                          color: colors.text,
                          textAlign: isRTL ? 'right' : 'left',
                        },
                      ]}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={[
                        styles.batchText,
                        {
                          color: colors.textMuted,
                          textAlign: isRTL ? 'right' : 'left',
                        },
                      ]}
                    >
                      {item.batch}
                    </Text>
                  </View>
                  {item.id === selectedStudentId ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={colors.accent}
                    />
                  ) : null}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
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
    gap: 10,
  },
  title: { fontSize: 21, fontWeight: '800' },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  exportBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  segmented: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segText: { fontSize: 13.5, fontWeight: '700' },
  presetsRow: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 7,
    alignItems: 'center',
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  presetText: { fontSize: 12, fontWeight: '700' },
  rangeRow: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    alignItems: 'center',
    gap: 8,
  },
  dateInputBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  dateLbl: { fontSize: 11.5, fontWeight: '600' },
  dateVal: { fontSize: 12.5, fontWeight: '700' },
  searchWrap: { paddingHorizontal: 16, paddingVertical: 5 },
  searchBox: {
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5, paddingVertical: 0 },
  kpiStrip: {
    marginHorizontal: 16,
    marginTop: 2,
    marginBottom: 4,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 8,
  },
  kpiItem: { flex: 1, alignItems: 'center' },
  kpiVal: { fontSize: 15, fontWeight: '800' },
  kpiLbl: { fontSize: 10.5, fontWeight: '600' },
  hintText: { paddingHorizontal: 18, paddingBottom: 4, fontSize: 11.5 },
  bulkCard: {
    marginHorizontal: 16,
    marginVertical: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bulkLeft: { flex: 1, minWidth: 0 },
  bulkTopLine: { alignItems: 'center', gap: 7, marginBottom: 3 },
  idBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  idText: { fontSize: 11, fontWeight: '700' },
  nameText: { flex: 1, fontSize: 14.5, fontWeight: '700' },
  batchText: { fontSize: 11.5, fontWeight: '500' },
  bulkStats: { alignItems: 'center', gap: 5 },
  miniStat: {
    minWidth: 32,
    paddingHorizontal: 5,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
  },
  miniNum: { fontSize: 12.5, fontWeight: '800' },
  miniLbl: { fontSize: 9.5, fontWeight: '700' },
  ratePill: { minWidth: 40, alignItems: 'center' },
  rateText: { fontSize: 13, fontWeight: '800' },
  studentSelectorRow: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 8,
    alignItems: 'center',
  },
  cycleBtn: {
    width: 38,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentPickerBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
  },
  studentPickerText: { flex: 1, fontSize: 14, fontWeight: '700' },
  profileCard: {
    marginHorizontal: 16,
    marginTop: 6,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  profileTop: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  profileName: { fontSize: 17.5, fontWeight: '800' },
  profileSub: { fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  bigRateBadge: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  bigRateText: { fontSize: 18, fontWeight: '800' },
  detailKpiRow: { gap: 8 },
  detailKpiChip: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  detailKpiNum: { fontSize: 16, fontWeight: '800' },
  detailKpiLbl: { fontSize: 11, fontWeight: '600' },
  sectionHeader: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 6,
    fontSize: 12.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  historyRow: {
    marginHorizontal: 16,
    marginVertical: 4,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyDate: { fontSize: 14, fontWeight: '700' },
  historyIso: { fontSize: 11.5, marginTop: 1 },
  statusChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  statusChipText: { fontSize: 12.5, fontWeight: '800' },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  modalContainer: { flex: 1 },
  modalHeader: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  pickerRow: {
    marginHorizontal: 16,
    marginVertical: 4,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    gap: 12,
  },
});
