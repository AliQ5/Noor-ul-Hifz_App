import React, { memo, useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { ThemePalette } from '../theme/ThemeContext';
import type { AttendanceStatus, Student } from '../types';

interface StudentAttendanceRowProps {
  student: Student;
  status: AttendanceStatus;
  onSetStatus: (studentId: string, nextStatus: AttendanceStatus) => void;
  colors: ThemePalette;
  isRTL: boolean;
  presentLabel: string;
  lateLabel: string;
  absentLabel: string;
}

export const StudentAttendanceRow = memo(function StudentAttendanceRow({
  student,
  status,
  onSetStatus,
  colors,
  isRTL,
  presentLabel,
  lateLabel,
  absentLabel,
}: StudentAttendanceRowProps) {
  const handlePress = useCallback(
    (target: AttendanceStatus) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      // Tapping Late or Absent again toggles back to Present for speed
      if (target !== 'present' && status === target) {
        onSetStatus(student.id, 'present');
      } else {
        onSetStatus(student.id, target);
      }
    },
    [student.id, status, onSetStatus],
  );

  const rowAccentBorder =
    status === 'late'
      ? colors.late
      : status === 'absent'
        ? colors.absent
        : colors.border;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: rowAccentBorder,
          flexDirection: isRTL ? 'row-reverse' : 'row',
        },
      ]}
    >
      <View
        style={[
          styles.infoWrap,
          isRTL ? { alignItems: 'flex-end', marginLeft: 10 } : { marginRight: 10 },
        ]}
      >
        <View
          style={[
            styles.topLine,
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
              {
                color: colors.text,
                textAlign: isRTL ? 'right' : 'left',
              },
            ]}
          >
            {student.name}
          </Text>
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.batchText,
            {
              color: colors.textMuted,
              textAlign: isRTL ? 'right' : 'left',
            },
          ]}
        >
          {student.batch}
        </Text>
      </View>

      <View
        style={[
          styles.controls,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        <Pressable
          onPress={() => handlePress('present')}
          style={[
            styles.statusBtn,
            {
              backgroundColor:
                status === 'present' ? colors.present : colors.surfaceAlt,
              borderColor:
                status === 'present' ? colors.present : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.statusBtnText,
              { color: status === 'present' ? '#FFFFFF' : colors.textMuted },
            ]}
          >
            {presentLabel}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handlePress('late')}
          style={[
            styles.statusBtn,
            {
              backgroundColor:
                status === 'late' ? colors.late : colors.surfaceAlt,
              borderColor: status === 'late' ? colors.late : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.statusBtnText,
              { color: status === 'late' ? '#FFFFFF' : colors.textMuted },
            ]}
          >
            {lateLabel}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handlePress('absent')}
          style={[
            styles.statusBtn,
            {
              backgroundColor:
                status === 'absent' ? colors.absent : colors.surfaceAlt,
              borderColor:
                status === 'absent' ? colors.absent : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.statusBtnText,
              { color: status === 'absent' ? '#FFFFFF' : colors.textMuted },
            ]}
          >
            {absentLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginVertical: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoWrap: {
    flex: 1,
    minWidth: 0,
  },
  topLine: {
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
    fontSize: 12,
    fontWeight: '500',
  },
  controls: {
    gap: 6,
    alignItems: 'center',
  },
  statusBtn: {
    minWidth: 38,
    height: 34,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
});
