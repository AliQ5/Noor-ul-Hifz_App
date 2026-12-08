import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import {
  type ColumnMapping,
  type ParsedWorkbook,
  detectColumnMapping,
  exportSampleExcelTemplate,
  extractMappedStudents,
  pickAndParseExcelFile,
} from '../utils/excelImport';
import { bulkUpsertStudents } from '../db/database';

interface BulkImportModalProps {
  visible: boolean;
  onClose: () => void;
  onImported: () => void;
}

export function BulkImportModal({
  visible,
  onClose,
  onImported,
}: BulkImportModalProps) {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();

  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [hasHeaders, setHasHeaders] = useState<boolean>(true);
  const [mapping, setMapping] = useState<ColumnMapping>({
    idCol: null,
    nameCol: null,
    batchCol: null,
  });
  const [fallbackBatch, setFallbackBatch] = useState<string>('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  const activeRows = useMemo(() => {
    if (!workbook || !selectedSheet) return [];
    return workbook.sheets[selectedSheet] || [];
  }, [workbook, selectedSheet]);

  const columnOptions = useMemo(() => {
    if (activeRows.length === 0) return [];
    const colCount = activeRows[0]?.length || 0;
    return Array.from({ length: colCount }, (_, idx) => {
      const header = hasHeaders ? activeRows[0]?.[idx] : '';
      const label = header
        ? `${header} (Col ${idx + 1})`
        : `Col ${idx + 1} (${activeRows[0]?.[idx] || '—'})`;
      return { idx, label };
    });
  }, [activeRows, hasHeaders]);

  const extracted = useMemo(() => {
    return extractMappedStudents(activeRows, hasHeaders, mapping, fallbackBatch);
  }, [activeRows, hasHeaders, mapping, fallbackBatch]);

  const resetAndClose = () => {
    setWorkbook(null);
    setSelectedSheet('');
    setHasHeaders(true);
    setMapping({ idCol: null, nameCol: null, batchCol: null });
    setFallbackBatch('');
    setError('');
    onClose();
  };

  const handlePickFile = async () => {
    setLoadingFile(true);
    setError('');
    try {
      const parsed = await pickAndParseExcelFile();
      if (!parsed) {
        setLoadingFile(false);
        return;
      }
      const firstSheet = parsed.sheetNames[0] || '';
      const rows = parsed.sheets[firstSheet] || [];
      setWorkbook(parsed);
      setSelectedSheet(firstSheet);
      setHasHeaders(true);
      setMapping(detectColumnMapping(rows, true));
    } catch (err) {
      console.error(err);
      setError(t('importErrorNoFile'));
    } finally {
      setLoadingFile(false);
    }
  };

  const handleSelectSheet = (sheetName: string) => {
    setSelectedSheet(sheetName);
    const rows = workbook?.sheets[sheetName] || [];
    setMapping(detectColumnMapping(rows, hasHeaders));
  };

  const handleToggleHeaders = (val: boolean) => {
    setHasHeaders(val);
    setMapping(detectColumnMapping(activeRows, val));
  };

  const handleCommitImport = async () => {
    if (extracted.students.length === 0) {
      setError(t('importErrorNoRows'));
      return;
    }
    setImporting(true);
    setError('');
    try {
      const res = await bulkUpsertStudents(extracted.students);
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      onImported();
      Alert.alert(
        t('importSuccessTitle'),
        t('importSuccessMsg', { count: res.imported, skipped: res.skipped }),
      );
      resetAndClose();
    } catch (err) {
      console.error(err);
      setError(t('importErrorNoFile'));
    } finally {
      setImporting(false);
    }
  };

  const renderColumnSelector = (
    label: string,
    selectedCol: number | null,
    onSelect: (col: number | null) => void,
    allowNone = false,
  ) => (
    <View style={styles.mapperBlock}>
      <Text
        style={[
          styles.label,
          { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
        ]}
      >
        {label}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.chipRow,
          isRTL && { flexDirection: 'row-reverse' },
        ]}
      >
        {allowNone ? (
          <Pressable
            onPress={() => onSelect(null)}
            style={[
              styles.chip,
              {
                backgroundColor:
                  selectedCol === null ? colors.accent : colors.surfaceAlt,
                borderColor:
                  selectedCol === null ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: selectedCol === null ? '#FFFFFF' : colors.text },
              ]}
            >
              {t('noneColumn')}
            </Text>
          </Pressable>
        ) : null}

        {columnOptions.map((opt) => {
          const active = selectedCol === opt.idx;
          return (
            <Pressable
              key={opt.idx}
              onPress={() => onSelect(opt.idx)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.accent : colors.surfaceAlt,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? '#FFFFFF' : colors.text },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={resetAndClose}
    >
      <View style={[styles.screen, { backgroundColor: colors.bg }]}>
        {/* Header */}
        <View
          style={[
            styles.topBar,
            {
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.title,
                { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t('importTitle')}
            </Text>
            <Text
              style={[
                styles.subtitle,
                { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t('importSubtitle')}
            </Text>
          </View>
          <Pressable onPress={resetAndClose} hitSlop={10} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* File Picker Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={handlePickFile}
              disabled={loadingFile}
              style={[styles.pickBtn, { backgroundColor: colors.accent }]}
            >
              {loadingFile ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="document-attach-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.pickBtnText}>
                    {workbook ? t('changeFile') : t('pickExcelFile')}
                  </Text>
                </>
              )}
            </Pressable>

            {workbook ? (
              <Text style={[styles.fileName, { color: colors.present }]}>
                ✓ {workbook.fileName}
              </Text>
            ) : (
              <Pressable
                onPress={() => exportSampleExcelTemplate().catch(() => {})}
                style={styles.sampleLink}
              >
                <Ionicons name="download-outline" size={16} color={colors.accent} />
                <Text style={[styles.sampleLinkText, { color: colors.accent }]}>
                  {t('downloadSampleFirst')}
                </Text>
              </Pressable>
            )}

            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.absentSoft }]}>
                <Text style={[styles.errorText, { color: colors.absent }]}>
                  {error}
                </Text>
              </View>
            ) : null}
          </View>

          {workbook ? (
            <>
              {/* Sheet & Header Toggle */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                {workbook.sheetNames.length > 1 ? (
                  <View style={{ marginBottom: 12 }}>
                    <Text
                      style={[
                        styles.label,
                        { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {t('sheetLabel')}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.chipRow}
                    >
                      {workbook.sheetNames.map((sn) => {
                        const active = sn === selectedSheet;
                        return (
                          <Pressable
                            key={sn}
                            onPress={() => handleSelectSheet(sn)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: active
                                  ? colors.accent
                                  : colors.surfaceAlt,
                                borderColor: active
                                  ? colors.accent
                                  : colors.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                { color: active ? '#FFFFFF' : colors.text },
                              ]}
                            >
                              {sn}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : null}

                <View
                  style={[
                    styles.switchRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Text style={[styles.switchLabel, { color: colors.text }]}>
                    {t('headerRowLabel')}
                  </Text>
                  <Switch
                    value={hasHeaders}
                    onValueChange={handleToggleHeaders}
                    trackColor={{ true: colors.accent }}
                  />
                </View>
              </View>

              {/* Column Mapper */}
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
                  {t('mapColumnsTitle')}
                </Text>

                {renderColumnSelector(
                  t('colIdLabel'),
                  mapping.idCol,
                  (c) => setMapping((m) => ({ ...m, idCol: c })),
                )}

                {renderColumnSelector(
                  t('colNameLabel'),
                  mapping.nameCol,
                  (c) => setMapping((m) => ({ ...m, nameCol: c })),
                )}

                {renderColumnSelector(
                  t('colBatchLabel'),
                  mapping.batchCol,
                  (c) => setMapping((m) => ({ ...m, batchCol: c })),
                  true,
                )}

                <Text
                  style={[
                    styles.label,
                    { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t('fallbackBatchLabel')}
                </Text>
                <TextInput
                  value={fallbackBatch}
                  onChangeText={setFallbackBatch}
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
              </View>

              {/* Preview */}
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
                  {t('previewTitle', { count: extracted.students.length })}
                </Text>

                {extracted.students.slice(0, 8).map((st, idx) => (
                  <View
                    key={`${st.id}-${idx}`}
                    style={[
                      styles.previewRow,
                      {
                        borderBottomColor: colors.border,
                        flexDirection: isRTL ? 'row-reverse' : 'row',
                      },
                    ]}
                  >
                    <Text style={[styles.previewId, { color: colors.accent }]}>
                      #{st.id}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.previewName,
                        { color: colors.text, textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {st.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.previewBatch, { color: colors.textMuted }]}
                    >
                      {st.batch}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>

        {workbook ? (
          <View
            style={[
              styles.footerBar,
              { backgroundColor: colors.surface, borderTopColor: colors.border },
            ]}
          >
            <Pressable
              onPress={handleCommitImport}
              disabled={importing || extracted.students.length === 0}
              style={[
                styles.importBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: importing || extracted.students.length === 0 ? 0.55 : 1,
                },
              ]}
            >
              {importing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.importBtnText}>
                  {t('importNow', { count: extracted.students.length })}
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12.5,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  pickBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  fileName: {
    marginTop: 10,
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  sampleLink: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sampleLinkText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  switchRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    marginBottom: 8,
  },
  mapperBlock: {
    marginBottom: 10,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 4,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  previewRow: {
    paddingVertical: 9,
    borderBottomWidth: 1,
    alignItems: 'center',
    gap: 10,
  },
  previewId: {
    fontSize: 12.5,
    fontWeight: '700',
    minWidth: 46,
  },
  previewName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  previewBatch: {
    fontSize: 12,
    maxWidth: 130,
  },
  footerBar: {
    padding: 16,
    borderTopWidth: 1,
  },
  importBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
});
