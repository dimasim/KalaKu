import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { parseRupiah } from '@/utils/currency';

export interface RupiahInputProps {
  label?: string;
  value: number;
  onChangeValue: (value: number) => void;
  placeholder?: string;
  error?: string;
}

function formatDigits(value: number): string {
  if (!value || value <= 0) {
    return '';
  }
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function RupiahInput({
  label,
  value,
  onChangeValue,
  placeholder = '0',
  error,
}: RupiahInputProps) {
  const handleChangeText = (text: string) => {
    onChangeValue(parseRupiah(text));
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputRow, error ? styles.inputError : null]}>
        <Text style={styles.prefix}>Rp</Text>
        <TextInput
          style={styles.input}
          value={formatDigits(value)}
          onChangeText={handleChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  inputError: {
    borderColor: colors.danger,
  },
  prefix: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    paddingVertical: spacing.md,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
  },
});
