import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { createPaymentSource, getPaymentSources } from '@/db/repositories/source-repository';
import { colors, radius, spacing, typography } from '@/theme';

import { FilterChip } from './filter-chip';

export interface SourcePickerProps {
  label?: string;
  sources: string[];
  value: string | null;
  onChange: (source: string | null) => void;
  onSourcesChange: (sources: string[]) => void;
  labelStyle?: StyleProp<TextStyle>;
}

/**
 * Pemilih sumber bank / e-wallet dengan opsi tambah sumber baru secara inline.
 */
export function SourcePicker({
  label = 'Bank / E-Wallet (Opsional)',
  sources,
  value,
  onChange,
  onSourcesChange,
  labelStyle,
}: SourcePickerProps) {
  const db = useSQLiteContext();
  const [addingSource, setAddingSource] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');

  const handleAddSource = async () => {
    const trimmed = newSourceName.trim();
    if (!trimmed) {
      Alert.alert('Validasi', 'Nama bank / e-wallet wajib diisi.');
      return;
    }

    try {
      const createdName = await createPaymentSource(db, trimmed);
      const updatedSources = await getPaymentSources(db);
      onSourcesChange(updatedSources);
      onChange(createdName);
      setNewSourceName('');
      setAddingSource(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal menambah bank / e-wallet.';
      Alert.alert('Error', message);
    }
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={[styles.label, labelStyle]}>{label}</Text> : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        keyboardShouldPersistTaps="handled"
      >
        <FilterChip
          label="Tidak Ada"
          selected={value === null && !addingSource}
          onPress={() => {
            onChange(null);
            setAddingSource(false);
          }}
        />
        {sources.map((src) => (
          <FilterChip
            key={src}
            label={src}
            selected={value === src}
            onPress={() => {
              onChange(src);
              setAddingSource(false);
            }}
          />
        ))}
        <FilterChip
          label="+ Tambah"
          selected={addingSource}
          onPress={() => setAddingSource((prev) => !prev)}
        />
      </ScrollView>

      {addingSource ? (
        <View style={styles.addSourceRow}>
          <TextInput
            style={styles.addSourceInput}
            placeholder="Nama bank / e-wallet (mis. SeaBank)"
            placeholderTextColor={colors.textMuted}
            value={newSourceName}
            onChangeText={setNewSourceName}
          />
          <Pressable
            style={styles.addSourceBtn}
            onPress={() => void handleAddSource()}
          >
            <Text style={styles.addSourceBtnText}>Simpan</Text>
          </Pressable>
        </View>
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
  chipRow: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  addSourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  addSourceInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  addSourceBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  addSourceBtnText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '600',
  },
});
