import React, { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import type { BatchSummary } from '../types';

interface BatchFilterBarProps {
  batches: BatchSummary[];
  selectedBatch: string;
  onSelectBatch: (batch: string) => void;
  totalCount?: number;
}

export const BatchFilterBar = memo(function BatchFilterBar({
  batches,
  selectedBatch,
  onSelectBatch,
  totalCount,
}: BatchFilterBarProps) {
  const { colors } = useTheme();
  const { t, isRTL } = useI18n();

  const handlePress = (batch: string) => {
    Haptics.selectionAsync().catch(() => {});
    onSelectBatch(batch);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[
        styles.container,
        isRTL && { flexDirection: 'row-reverse' },
      ]}
    >
      <Pressable
        onPress={() => handlePress('__ALL__')}
        style={[
          styles.pill,
          {
            backgroundColor:
              selectedBatch === '__ALL__' ? colors.accent : colors.surface,
            borderColor:
              selectedBatch === '__ALL__' ? colors.accent : colors.border,
          },
        ]}
      >
        <Text
          style={[
            styles.pillText,
            {
              color:
                selectedBatch === '__ALL__' ? colors.textInverse : colors.text,
            },
          ]}
        >
          {t('allBatches')}
          {typeof totalCount === 'number' ? ` (${totalCount})` : ''}
        </Text>
      </Pressable>

      {batches.map((b) => {
        const active = selectedBatch === b.batch;
        return (
          <Pressable
            key={b.batch}
            onPress={() => handlePress(b.batch)}
            style={[
              styles.pill,
              {
                backgroundColor: active ? colors.accent : colors.surface,
                borderColor: active ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.pillText,
                { color: active ? colors.textInverse : colors.text },
              ]}
            >
              {b.batch} ({b.count})
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 8,
    alignItems: 'center',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
