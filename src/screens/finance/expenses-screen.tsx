import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  Card,
  DatePickerInput,
  EmptyState,
  FilterChip,
  RupiahInput,
  SourcePicker,
} from '@/components';
import {
  createExpense,
  deleteExpense,
  getExpenseSummaryByMonth,
  getRecentExpenses,
  type ExpenseMonthlySummary,
} from '@/db/repositories/expense-repository';
import { getPaymentSources } from '@/db/repositories/source-repository';
import { colors, radius, spacing } from '@/theme';
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
} from '@/types/expense';
import {
  formatDisplayDate,
  formatMonthYear,
  formatRupiah,
  isValidISODate,
  todayISODate,
} from '@/utils';

const CATEGORY_MAP = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.value, c])
) as Record<ExpenseCategory, (typeof EXPENSE_CATEGORIES)[number]>;

function formatMonthLabel(yearMonth: string): string {
  return formatMonthYear(yearMonth);
}

function shiftMonth(yearMonth: string, delta: number): string {
  const [yearStr, monthStr] = yearMonth.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1 + delta, 1);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function ExpensesScreen() {
  const db = useSQLiteContext();

  const currentMonth = todayISODate().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<ExpenseMonthlySummary>({
    month: currentMonth,
    totalMonth: 0,
    totalToday: 0,
    byCategory: [],
  });
  const [filterCategory, setFilterCategory] = useState<ExpenseCategory | 'all'>('all');
  const [loading, setLoading] = useState(true);

  // Quick-entry form state
  const [amount, setAmount] = useState(0);
  const [category, setCategory] = useState<ExpenseCategory>('makan');
  const [source, setSource] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [spentAt, setSpentAt] = useState(todayISODate());
  const [note, setNote] = useState('');
  const [amountError, setAmountError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const loadExpenses = useCallback(async () => {
    try {
      const [rows, monthSummary, sourceRows] = await Promise.all([
        getRecentExpenses(db, {
          category: filterCategory === 'all' ? undefined : filterCategory,
          month: selectedMonth,
          limit: 50,
        }),
        getExpenseSummaryByMonth(db, selectedMonth, todayISODate()),
        getPaymentSources(db),
      ]);
      setExpenses(rows);
      setSummary(monthSummary);
      setSources(sourceRows);
    } finally {
      setLoading(false);
    }
  }, [db, filterCategory, selectedMonth]);

  useFocusEffect(
    useCallback(() => {
      void loadExpenses();
    }, [loadExpenses])
  );

  const handleSubmit = async () => {
    if (amount <= 0) {
      setAmountError('Nominal harus lebih dari Rp 0.');
      return;
    }
    const validSpentAt = isValidISODate(spentAt) ? spentAt : todayISODate();

    setAmountError(undefined);
    setSubmitting(true);
    try {
      await createExpense(db, {
        amount,
        category,
        source,
        spent_at: validSpentAt,
        note: note.trim() || null,
      });
      setAmount(0);
      setSource(null);
      setNote('');
      setSpentAt(todayISODate());
      await loadExpenses();
    } catch {
      Alert.alert('Gagal', 'Tidak dapat menyimpan pengeluaran. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (item: Expense) => {
    const catLabel = CATEGORY_MAP[item.category]?.label ?? item.category;
    Alert.alert(
      'Hapus Pengeluaran',
      `Hapus pengeluaran ${catLabel} sebesar ${formatRupiah(item.amount)}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteExpense(db, item.id);
            await loadExpenses();
          },
        },
      ]
    );
  };

  const renderExpenseItem = ({ item }: { item: Expense }) => {
    const cat = CATEGORY_MAP[item.category] ?? {
      label: item.category,
      icon: 'receipt-outline',
    };

    return (
      <Card style={styles.itemCard}>
        <View style={styles.itemRow}>
          <View style={styles.itemIconWrap}>
            <Ionicons
              name={cat.icon as keyof typeof Ionicons.glyphMap}
              size={20}
              color={colors.primary}
            />
          </View>

          <View style={styles.itemBody}>
            <View style={styles.itemTopRow}>
              <Text style={styles.itemCategory}>{cat.label}</Text>
              <Text style={styles.itemAmount}>{formatRupiah(item.amount)}</Text>
            </View>
            <View style={styles.itemBottomRow}>
              <Text style={styles.itemDate}>{formatDisplayDate(item.spent_at)}</Text>
              {item.source ? (
                <Text style={styles.itemDate}>• {item.source}</Text>
              ) : null}
              {item.note ? (
                <Text style={styles.itemNote} numberOfLines={1}>
                  • {item.note}
                </Text>
              ) : null}
            </View>
          </View>

          <Pressable
            onPress={() => handleDelete(item)}
            hitSlop={8}
            style={styles.deleteBtn}
            accessibilityLabel="Hapus pengeluaran"
          >
            <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      </Card>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <FlatList
        data={expenses}
        keyExtractor={(item) => item.id}
        renderItem={renderExpenseItem}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.headerSection}>
            <Card style={styles.formCard}>
              <Text style={styles.formTitle}>Catat Cepat</Text>

              <RupiahInput
                label="Nominal"
                value={amount}
                onChangeValue={(val) => {
                  setAmount(val);
                  if (amountError && val > 0) {
                    setAmountError(undefined);
                  }
                }}
                error={amountError}
              />

              <Text style={styles.fieldLabel}>Kategori</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryScroll}
              >
                {EXPENSE_CATEGORIES.map((cat) => {
                  const active = category === cat.value;
                  return (
                    <Pressable
                      key={cat.value}
                      onPress={() => setCategory(cat.value)}
                      style={[
                        styles.categoryChip,
                        active && styles.categoryChipActive,
                      ]}
                    >
                      <Ionicons
                        name={cat.icon as keyof typeof Ionicons.glyphMap}
                        size={16}
                        color={active ? colors.surface : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.categoryChipText,
                          active && styles.categoryChipTextActive,
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <SourcePicker
                sources={sources}
                value={source}
                onChange={setSource}
                onSourcesChange={setSources}
                labelStyle={styles.fieldLabel}
              />

              <View style={styles.rowInputs}>
                <View style={styles.dateCol}>
                  <DatePickerInput
                    label="Tanggal"
                    value={spentAt}
                    onChange={(val) => {
                      if (val) setSpentAt(val);
                    }}
                  />
                </View>
                <View style={styles.noteCol}>
                  <Text style={styles.fieldLabel}>Catatan (opsional)</Text>
                  <TextInput
                    value={note}
                    onChangeText={setNote}
                    placeholder="Contoh: Kopi pagi"
                    placeholderTextColor={colors.textMuted}
                    style={styles.noteInput}
                  />
                </View>
              </View>

              <Pressable
                onPress={handleSubmit}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.submitBtn,
                  pressed && styles.submitBtnPressed,
                  submitting && styles.submitBtnDisabled,
                ]}
              >
                <Ionicons name="add-circle-outline" size={20} color={colors.surface} />
                <Text style={styles.submitBtnText}>
                  {submitting ? 'Menyimpan...' : 'Catat Pengeluaran'}
                </Text>
              </Pressable>
            </Card>

            <Card style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle}>Ringkasan</Text>
                <View style={styles.monthPicker}>
                  <Pressable
                    onPress={() => setSelectedMonth((m) => shiftMonth(m, -1))}
                    hitSlop={8}
                    style={styles.monthBtn}
                    accessibilityLabel="Bulan sebelumnya"
                  >
                    <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
                  </Pressable>
                  <Pressable
                    onPress={() => setSelectedMonth(currentMonth)}
                    style={styles.monthLabelWrap}
                  >
                    <Text style={styles.monthLabel}>{formatMonthLabel(selectedMonth)}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setSelectedMonth((m) => shiftMonth(m, 1))}
                    hitSlop={8}
                    style={styles.monthBtn}
                    accessibilityLabel="Bulan berikutnya"
                  >
                    <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.statRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Hari Ini</Text>
                  <Text style={styles.statValue}>{formatRupiah(summary.totalToday)}</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Total Bulan</Text>
                  <Text style={[styles.statValue, styles.statValuePrimary]}>
                    {formatRupiah(summary.totalMonth)}
                  </Text>
                </View>
              </View>

              {summary.byCategory.length > 0 ? (
                <View style={styles.categoryBreakdown}>
                  {summary.byCategory.map((item) => {
                    const cat = CATEGORY_MAP[item.category] ?? {
                      label: item.category,
                      icon: 'receipt-outline',
                    };
                    const pct =
                      summary.totalMonth > 0
                        ? Math.round((item.total / summary.totalMonth) * 100)
                        : 0;
                    return (
                      <View key={item.category} style={styles.breakdownRow}>
                        <View style={styles.breakdownTop}>
                          <View style={styles.breakdownLabelWrap}>
                            <Ionicons
                              name={cat.icon as keyof typeof Ionicons.glyphMap}
                              size={15}
                              color={colors.primary}
                            />
                            <Text style={styles.breakdownLabel}>{cat.label}</Text>
                            <Text style={styles.breakdownPct}>{pct}%</Text>
                          </View>
                          <Text style={styles.breakdownAmount}>
                            {formatRupiah(item.total)}
                          </Text>
                        </View>
                        <View style={styles.progressTrack}>
                          <View
                            style={[styles.progressFill, { width: `${pct}%` }]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.emptySummaryText}>
                  Belum ada pengeluaran di bulan ini.
                </Text>
              )}
            </Card>

            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Pengeluaran Terbaru</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                <FilterChip
                  label="Semua"
                  selected={filterCategory === 'all'}
                  onPress={() => setFilterCategory('all')}
                />
                {EXPENSE_CATEGORIES.map((cat) => (
                  <FilterChip
                    key={cat.value}
                    label={cat.label}
                    selected={filterCategory === cat.value}
                    onPress={() => setFilterCategory(cat.value)}
                  />
                ))}
              </ScrollView>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon="receipt-outline"
              title={
                filterCategory !== 'all'
                  ? 'Tidak ada pengeluaran di kategori ini'
                  : 'Belum ada pengeluaran'
              }
              description={
                filterCategory !== 'all'
                  ? `Belum ada catatan kategori ${CATEGORY_MAP[filterCategory]?.label ?? filterCategory} pada ${formatMonthLabel(selectedMonth)}.`
                  : `Catat pengeluaran pertamamu di ${formatMonthLabel(selectedMonth)} lewat form di atas.`
              }
              actionLabel={
                filterCategory !== 'all' ? 'Tampilkan Semua' : undefined
              }
              onAction={
                filterCategory !== 'all'
                  ? () => setFilterCategory('all')
                  : undefined
              }
            />
          )
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  headerSection: {
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  formCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  categoryScroll: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  categoryChipTextActive: {
    color: colors.surface,
    fontWeight: '600',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  dateCol: {
    flex: 1,
  },
  noteCol: {
    flex: 1.2,
  },
  noteInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
    minHeight: 44,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: radius.md,
    marginTop: spacing.xs,
  },
  submitBtnPressed: {
    opacity: 0.9,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.surface,
  },
  listHeader: {
    gap: spacing.xs,
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  filterRow: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  itemCard: {
    padding: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: {
    flex: 1,
    gap: 2,
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemCategory: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  itemAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
  },
  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemDate: {
    fontSize: 12,
    color: colors.textMuted,
  },
  itemNote: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },
  deleteBtn: {
    padding: 4,
  },
  summaryCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  monthPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 4,
  },
  monthBtn: {
    padding: 4,
  },
  monthLabelWrap: {
    paddingHorizontal: 6,
  },
  monthLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statValuePrimary: {
    color: colors.primary,
  },
  categoryBreakdown: {
    gap: spacing.xs,
    marginTop: 2,
  },
  breakdownRow: {
    gap: 4,
  },
  breakdownTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  breakdownLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  breakdownLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  breakdownPct: {
    fontSize: 12,
    color: colors.textMuted,
  },
  breakdownAmount: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  emptySummaryText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.xs,
  },
});
