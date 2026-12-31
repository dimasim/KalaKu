import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  Badge,
  Card,
  EmptyState,
  FilterChip,
  ModalForm,
} from '@/components';
import {
  archiveHabit,
  createHabit,
  deleteHabit,
  listHabitsWithStatus,
  toggleHabitCompletion,
  updateHabit,
} from '@/db/repositories/habit-repository';
import { colors, radius, spacing, typography } from '@/theme';
import type { HabitFrequency, HabitWithStatus } from '@/types/habit';

type ViewFilter = 'active' | 'archived';

const FREQUENCY_OPTIONS: { value: HabitFrequency; label: string }[] = [
  { value: 'daily', label: 'Harian' },
  { value: 'weekly', label: 'Mingguan' },
];

export function HabitsScreen() {
  const db = useSQLiteContext();
  const [habits, setHabits] = useState<HabitWithStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState<ViewFilter>('active');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitWithStatus | null>(null);
  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');

  const loadHabits = useCallback(async () => {
    try {
      const data = await listHabitsWithStatus(db, { includeArchived: true });
      setHabits(data);
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void loadHabits();
    }, [loadHabits])
  );

  const activeHabits = habits.filter((h) => h.is_archived === 0);
  const archivedHabits = habits.filter((h) => h.is_archived === 1);
  const displayedHabits = filter === 'active' ? activeHabits : archivedHabits;

  const completedTodayCount = activeHabits.filter((h) => h.completedToday).length;
  const totalActiveCount = activeHabits.length;
  const progressRatio =
    totalActiveCount > 0 ? completedTodayCount / totalActiveCount : 0;
  const bestStreak = activeHabits.reduce(
    (max, h) => Math.max(max, h.currentStreak),
    0
  );

  const openCreateModal = () => {
    setEditingHabit(null);
    setName('');
    setFrequency('daily');
    setModalVisible(true);
  };

  const openEditModal = (habit: HabitWithStatus) => {
    setEditingHabit(habit);
    setName(habit.name);
    setFrequency(habit.frequency);
    setModalVisible(true);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Validasi', 'Nama kebiasaan tidak boleh kosong.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingHabit) {
        await updateHabit(db, editingHabit.id, { name: trimmed, frequency });
      } else {
        await createHabit(db, { name: trimmed, frequency });
      }
      setModalVisible(false);
      await loadHabits();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleToday = async (habit: HabitWithStatus) => {
    if (habit.is_archived === 1) return;
    await toggleHabitCompletion(db, habit.id);
    await loadHabits();
  };

  const handleArchiveToggle = async (habit: HabitWithStatus) => {
    const nextArchived = habit.is_archived === 0;
    await archiveHabit(db, habit.id, nextArchived);
    await loadHabits();
  };

  const handleDelete = (habit: HabitWithStatus) => {
    Alert.alert(
      'Hapus Kebiasaan',
      `Hapus "${habit.name}" beserta seluruh riwayatnya?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteHabit(db, habit.id);
            await loadHabits();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Ringkasan Hari Ini */}
        <Card style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View>
              <Text style={styles.summaryLabel}>Checklist Hari Ini</Text>
              <Text style={styles.summaryValue}>
                {completedTodayCount} / {totalActiveCount} selesai
              </Text>
            </View>
            <View style={styles.streakBox}>
              <Ionicons name="flame" size={18} color={colors.warning} />
              <Text style={styles.streakBoxText}>Best: {bestStreak}</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(progressRatio * 100)}%` },
              ]}
            />
          </View>
        </Card>

        {/* Filter & Tambah */}
        <View style={styles.toolbar}>
          <View style={styles.filterRow}>
            <FilterChip
              label={`Aktif (${activeHabits.length})`}
              selected={filter === 'active'}
              onPress={() => setFilter('active')}
            />
            <FilterChip
              label={`Arsip (${archivedHabits.length})`}
              selected={filter === 'archived'}
              onPress={() => setFilter('archived')}
            />
          </View>

          <Pressable style={styles.addButton} onPress={openCreateModal}>
            <Ionicons name="add" size={18} color={colors.surface} />
            <Text style={styles.addButtonText}>Tambah</Text>
          </Pressable>
        </View>

        {/* Daftar Habit */}
        {loading ? null : displayedHabits.length === 0 ? (
          <EmptyState
            icon={
              filter === 'active'
                ? 'checkmark-circle-outline'
                : 'archive-outline'
            }
            title={
              filter === 'active'
                ? 'Belum ada kebiasaan aktif'
                : 'Arsip kebiasaan kosong'
            }
            description={
              filter === 'active'
                ? 'Tambahkan kebiasaan harian atau mingguan untuk mulai membangun streak.'
                : 'Kebiasaan yang diarsipkan akan muncul di sini.'
            }
            actionLabel={filter === 'active' ? 'Tambah Habit' : undefined}
            onAction={filter === 'active' ? openCreateModal : undefined}
          />
        ) : (
          <View style={styles.list}>
            {displayedHabits.map((habit) => {
              const streakUnit = habit.frequency === 'weekly' ? 'mgg' : 'hr';
              return (
                <Card key={habit.id} style={styles.habitCard}>
                  <View style={styles.habitRow}>
                    <Pressable
                      style={[
                        styles.checkbox,
                        habit.completedToday && styles.checkboxChecked,
                        habit.is_archived === 1 && styles.checkboxDisabled,
                      ]}
                      onPress={() => void handleToggleToday(habit)}
                      disabled={habit.is_archived === 1}
                    >
                      {habit.completedToday && (
                        <Ionicons
                          name="checkmark"
                          size={16}
                          color={colors.surface}
                        />
                      )}
                    </Pressable>

                    <View style={styles.habitInfo}>
                      <Text
                        style={[
                          styles.habitName,
                          habit.completedToday && styles.habitNameCompleted,
                        ]}
                      >
                        {habit.name}
                      </Text>

                      <View style={styles.metaRow}>
                        <Badge
                          label={
                            habit.frequency === 'weekly' ? 'Mingguan' : 'Harian'
                          }
                          variant="neutral"
                        />
                        <Badge
                          label={`🔥 ${habit.currentStreak} ${streakUnit}`}
                          variant={
                            habit.currentStreak > 0 ? 'warning' : 'neutral'
                          }
                        />
                        <Text style={styles.totalText}>
                          Total {habit.totalCompletions}x
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.cardActions}>
                    <Pressable
                      style={styles.actionBtn}
                      onPress={() => openEditModal(habit)}
                    >
                      <Ionicons
                        name="create-outline"
                        size={16}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.actionText}>Edit</Text>
                    </Pressable>

                    <Pressable
                      style={styles.actionBtn}
                      onPress={() => void handleArchiveToggle(habit)}
                    >
                      <Ionicons
                        name={
                          habit.is_archived === 0
                            ? 'archive-outline'
                            : 'arrow-undo-outline'
                        }
                        size={16}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.actionText}>
                        {habit.is_archived === 0 ? 'Arsipkan' : 'Pulihkan'}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.actionBtn}
                      onPress={() => handleDelete(habit)}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={colors.danger}
                      />
                      <Text style={[styles.actionText, styles.deleteText]}>
                        Hapus
                      </Text>
                    </Pressable>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ModalForm
        visible={modalVisible}
        title={editingHabit ? 'Edit Kebiasaan' : 'Tambah Kebiasaan'}
        onClose={() => setModalVisible(false)}
        onSubmit={() => void handleSave()}
        submitLabel={
          submitting ? 'Menyimpan...' : editingHabit ? 'Simpan' : 'Tambah'
        }
        submitDisabled={submitting}
      >
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Nama Kebiasaan</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Minum air 2L, Olahraga 20 menit"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
            autoFocus
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Frekuensi</Text>
          <View style={styles.freqRow}>
            {FREQUENCY_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.value}
                label={opt.label}
                selected={frequency === opt.value}
                onPress={() => setFrequency(opt.value)}
              />
            ))}
          </View>
        </View>
      </ModalForm>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  summaryCard: {
    gap: spacing.sm,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  summaryValue: {
    ...typography.title,
    color: colors.textPrimary,
    marginTop: 2,
  },
  streakBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  streakBoxText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  progressTrack: {
    height: 8,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.full,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  addButtonText: {
    ...typography.caption,
    color: colors.surface,
    fontWeight: '600',
  },
  list: {
    gap: spacing.sm,
  },
  habitCard: {
    gap: spacing.sm,
  },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
  },
  checkboxDisabled: {
    borderColor: colors.border,
    opacity: 0.5,
  },
  habitInfo: {
    flex: 1,
    gap: spacing.xs,
  },
  habitName: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  habitNameCompleted: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  totalText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  actionText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  deleteText: {
    color: colors.danger,
  },
  field: {
    gap: spacing.xs,
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  freqRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
});
