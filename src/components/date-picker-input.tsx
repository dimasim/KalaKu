import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';

import { colors, radius, spacing, typography } from '@/theme';
import { formatDisplayDate, parseISODateLocal, toISODate } from '@/utils/date';

export interface DatePickerInputProps {
  label?: string;
  value: string;
  onChange: (dateISO: string) => void;
  placeholder?: string;
  optional?: boolean;
  /** Batas tanggal paling awal yang bisa dipilih (`YYYY-MM-DD`). */
  minimumDate?: string;
  /** Batas tanggal paling akhir yang bisa dipilih (`YYYY-MM-DD`). */
  maximumDate?: string;
}

function parseISODate(value: string): Date {
  return parseISODateLocal(value) ?? new Date();
}

export function DatePickerInput({
  label,
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  optional = false,
  minimumDate,
  maximumDate,
}: DatePickerInputProps) {
  const [showPicker, setShowPicker] = useState(false);

  const handleChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    if (event.type === 'set' && selectedDate) {
      onChange(toISODate(selectedDate));
    }
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        <Pressable
          style={styles.pickerButton}
          onPress={() => setShowPicker((prev) => !prev)}
        >
          <Ionicons
            name="calendar-outline"
            size={18}
            color={colors.textSecondary}
          />
          <Text style={[styles.valueText, !value && styles.placeholderText]}>
            {value ? formatDisplayDate(value) : placeholder}
          </Text>
        </Pressable>

        {optional && value ? (
          <Pressable
            style={styles.clearButton}
            onPress={() => onChange('')}
            hitSlop={8}
            accessibilityLabel="Hapus tanggal"
          >
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {showPicker ? (
        <DateTimePicker
          value={parseISODate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleChange}
          minimumDate={
            minimumDate ? parseISODateLocal(minimumDate) ?? undefined : undefined
          }
          maximumDate={
            maximumDate ? parseISODateLocal(maximumDate) ?? undefined : undefined
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pickerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.surface,
  },
  valueText: {
    fontSize: 15,
    color: colors.textPrimary,
  },
  placeholderText: {
    color: colors.textMuted,
  },
  clearButton: {
    padding: 4,
  },
});
