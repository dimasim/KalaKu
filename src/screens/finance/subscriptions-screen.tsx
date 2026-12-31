import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
import { getPaymentSources } from '@/db/repositories/source-repository';
import {
  createSubscription,
  deleteSubscription,
  getSubscriptions,
  markSubscriptionPaid,
  toggleSubscriptionActive,
  updateSubscription,
} from '@/db/repositories/subscription-repository';
import { rescheduleSubscriptionNotifications } from '@/services/subscription-notifications';
import { colors, radius, spacing } from '@/theme';
import {
  BILLING_CYCLES,
  type BillingCycle,
  type Subscription,
} from '@/types/subscription';
import {
  diffISODays,
  formatDisplayDate,
  formatRupiah,
  isValidISODate,
  todayISODate,
} from '@/utils';

type StatusFilter = 'all' | 'active' | 'inactive';

const CYCLE_LABEL: Record<BillingCycle, string> = {
  weekly: 'Mingguan',
  monthly: 'Bulanan',
  yearly: 'Tahunan',
};

function getDueBadge(dueDate: string, isActive: boolean): {
  text: string;
  color: string;
} {
  if (!isActive) {
    return { text: 'Nonaktif', color: colors.textMuted };
  }

  const today = todayISODate();
  if (dueDate < today) {
    return { text: 'Terlambat', color: colors.danger };
  }
  if (dueDate === today) {
    return { text: 'Jatuh tempo hari ini', color: colors.warning };
  }

  const diffDays = diffISODays(today, dueDate) ?? 0;
  if (diffDays <= 3) {
    return { text: `H-${diffDays}`, color: colors.warning };
  }
  return { text: formatDisplayDate(dueDate), color: colors.textSecondary };
}

export function SubscriptionsScreen() {
  const db = useSQLiteContext();

  const [items, setItems] = useState<Subscription[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [loading, setLoading] = useState(true);

  // Form modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState(0);
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [source, setSource] = useState<string | null>(null);
  const [nextDueDate, setNextDueDate] = useState(todayISODate());
  const [note, setNote] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [amountError, setAmountError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const loadItems = useCallback(async () => {
    try {
      const isActive =
        filter === 'all' ? undefined : filter === 'active';
      const [rows, sourceRows] = await Promise.all([
        getSubscriptions(db, { isActive }),
        getPaymentSources(db),
      ]);
      setItems(rows);
      setSources(sourceRows);
    } finally {
      setLoading(false);
    }
  }, [db, filter]);

  useFocusEffect(
    useCallback(() => {
      void loadItems();
    }, [loadItems])
  );

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setAmount(0);
    setCycle('monthly');
    setSource(null);
    setNextDueDate(todayISODate());
    setNote('');
    setNameError(undefined);
    setAmountError(undefined);
    setModalVisible(true);
  };

  const openEditModal = (sub: Subscription) => {
    setEditing(sub);
    setName(sub.name);
    setAmount(sub.amount);
    setCycle(sub.billing_cycle);
    setSource(sub.source);
    setNextDueDate(sub.next_due_date);
    setNote(sub.note ?? '');
    setNameError(undefined);
    setAmountError(undefined);
    setModalVisible(true);
  };

  const handleSave = async () => {
    let valid = true;
    if (!name.trim()) {
      setNameError('Nama langganan wajib diisi.');
      valid = false;
    } else {
      setNameError(undefined);
    }

    if (amount <= 0) {
      setAmountError('Nominal harus lebih dari Rp 0.');
      valid = false;
    } else {
      setAmountError(undefined);
    }

    const validDueDate = isValidISODate(nextDueDate)
      ? nextDueDate
      : todayISODate();

    if (!valid) return;

    setSubmitting(true);
    try {
      if (editing) {
        await updateSubscription(db, editing.id, {
          name: name.trim(),
          amount,
          billing_cycle: cycle,
          source,
          next_due_date: validDueDate,
          note: note.trim() || null,
        });
      } else {
        await createSubscription(db, {
          name: name.trim(),
          amount,
          billing_cycle: cycle,
          source,
          next_due_date: validDueDate,
          note: note.trim() || null,
        });
      }
      setModalVisible(false);
      await loadItems();
      void rescheduleSubscriptionNotifications(db);
    } catch {
      Alert.alert('Gagal', 'Tidak dapat menyimpan langganan. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (sub: Subscription, value: boolean) => {
    await toggleSubscriptionActive(db, sub.id, value);
    await loadItems();
    void rescheduleSubscriptionNotifications(db);
  };

  const handleMarkPaid = (sub: Subscription) => {
    Alert.alert(
      'Konfirmasi Pembayaran',
      `Tandai "${sub.name}" (${formatRupiah(sub.amount)}) sudah dibayar dan catat ke pengeluaran?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Sudah Bayar',
          onPress: async () => {
            const updated = await markSubscriptionPaid(db, sub.id);
            await loadItems();
            void rescheduleSubscriptionNotifications(db);
            Alert.alert(
              'Sudah Bayar',
              `Jatuh tempo ${sub.name} dimajukan ke ${formatDisplayDate(updated.next_due_date)} dan dicatat ke pengeluaran.`
            );
          },
        },
      ]
    );
  };

  const handleDelete = (sub: Subscription) => {
    Alert.alert(
      'Hapus Langganan',
      `Hapus langganan "${sub.name}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteSubscription(db, sub.id);
            await loadItems();
            void rescheduleSubscriptionNotifications(db);
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: Subscription }) => {
    const active = item.is_active === 1;
    const due = getDueBadge(item.next_due_date, active);

    return (
      <Card style={[styles.card, !active && styles.cardInactive]}>
        <View style={styles.cardTop}>
          <View style={styles.cardTitleWrap}>
            <Text style={[styles.cardTitle, !active && styles.textMuted]}>
              {item.name}
            </Text>
            <View style={styles.metaRow}>
              <View style={styles.cycleBadge}>
                <Text style={styles.cycleBadgeText}>
                  {CYCLE_LABEL[item.billing_cycle]}
                </Text>
              </View>
              <Text style={[styles.dueText, { color: due.color }]}>
                {due.text}
              </Text>
              {item.source ? (
                <Text style={styles.sourceText}>· {item.source}</Text>
              ) : null}
            </View>
          </View>

          <Switch
            value={active}
            onValueChange={(val) => void handleToggleActive(item, val)}
            trackColor={{ false: colors.border, true: colors.surfaceMuted }}
            thumbColor={active ? colors.primary : colors.surface}
          />
        </View>

        <View style={styles.amountRow}>
          <Text style={[styles.amountText, !active && styles.textMuted]}>
            {formatRupiah(item.amount)}
          </Text>
          {item.note ? (
            <Text style={styles.noteText} numberOfLines={1}>
              • {item.note}
            </Text>
          ) : null}
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => void handleMarkPaid(item)}
            disabled={!active}
            style={({ pressed }) => [
              styles.paidBtn,
              !active && styles.paidBtnDisabled,
              pressed && active && styles.paidBtnPressed,
            ]}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={16}
              color={active ? colors.surface : colors.textMuted}
            />
            <Text
              style={[
                styles.paidBtnText,
                !active && styles.paidBtnTextDisabled,
              ]}
            >
              Sudah Bayar
            </Text>
          </Pressable>

          <View style={styles.iconActions}>
            <Pressable
              onPress={() => openEditModal(item)}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Edit langganan"
            >
              <Ionicons
                name="create-outline"
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
            <Pressable
              onPress={() => handleDelete(item)}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Hapus langganan"
            >
              <Ionicons
                name="trash-outline"
                size={18}
                color={colors.textMuted}
              />
            </Pressable>
          </View>
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <FilterChip
            label="Semua"
            selected={filter === 'all'}
            onPress={() => setFilter('all')}
          />
          <FilterChip
            label="Aktif"
            selected={filter === 'active'}
            onPress={() => setFilter('active')}
          />
          <FilterChip
            label="Nonaktif"
            selected={filter === 'inactive'}
            onPress={() => setFilter('inactive')}
          />
        </ScrollView>

        <Pressable
          onPress={openCreateModal}
          style={({ pressed }) => [
            styles.addBtn,
            pressed && styles.addBtnPressed,
          ]}
        >
          <Ionicons name="add" size={18} color={colors.surface} />
          <Text style={styles.addBtnText}>Tambah</Text>
        </Pressable>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={
          items.length === 0 ? styles.emptyListContent : styles.listContent
        }
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon="repeat-outline"
              title={
                filter === 'all'
                  ? 'Belum ada langganan'
                  : filter === 'active'
                    ? 'Tidak ada langganan aktif'
                    : 'Tidak ada langganan nonaktif'
              }
              description={
                filter === 'all'
                  ? 'Tambahkan tagihan rutin seperti internet, streaming, kost, atau listrik.'
                  : 'Coba tampilkan semua status atau tambahkan langganan baru.'
              }
              actionLabel={
                filter === 'all' ? 'Tambah Langganan' : 'Tampilkan Semua'
              }
              onAction={
                filter === 'all' ? openCreateModal : () => setFilter('all')
              }
            />
          )
        }
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing ? 'Edit Langganan' : 'Tambah Langganan'}
              </Text>
              <Pressable onPress={() => setModalVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalForm}
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Nama Langganan</Text>
                <TextInput
                  value={name}
                  onChangeText={(val) => {
                    setName(val);
                    if (nameError && val.trim()) setNameError(undefined);
                  }}
                  placeholder="Contoh: WiFi Rumah, Spotify"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, nameError && styles.inputError]}
                />
                {nameError ? (
                  <Text style={styles.errorText}>{nameError}</Text>
                ) : null}
              </View>

              <RupiahInput
                label="Nominal"
                value={amount}
                onChangeValue={(val) => {
                  setAmount(val);
                  if (amountError && val > 0) setAmountError(undefined);
                }}
                error={amountError}
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Siklus Tagihan</Text>
                <View style={styles.cycleRow}>
                  {BILLING_CYCLES.map((c) => {
                    const selected = cycle === c.value;
                    return (
                      <Pressable
                        key={c.value}
                        onPress={() => setCycle(c.value)}
                        style={[
                          styles.cycleOption,
                          selected && styles.cycleOptionActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.cycleOptionText,
                            selected && styles.cycleOptionTextActive,
                          ]}
                        >
                          {c.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <DatePickerInput
                label="Jatuh Tempo Berikutnya"
                value={nextDueDate}
                onChange={(val) => {
                  if (val) setNextDueDate(val);
                }}
              />

              <SourcePicker
                sources={sources}
                value={source}
                onChange={setSource}
                onSourcesChange={setSources}
                labelStyle={styles.fieldLabel}
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Catatan (opsional)</Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="Contoh: Auto-debit BCA"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>

              <Pressable
                onPress={() => void handleSave()}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.saveBtn,
                  pressed && styles.saveBtnPressed,
                  submitting && styles.saveBtnDisabled,
                ]}
              >
                <Text style={styles.saveBtnText}>
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  addBtnPressed: {
    opacity: 0.85,
  },
  addBtnText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    padding: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.md,
  },
  card: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardInactive: {
    opacity: 0.7,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardTitleWrap: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  textMuted: {
    color: colors.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  cycleBadge: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  cycleBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  dueText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sourceText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  amountText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  paidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.md,
  },
  paidBtnPressed: {
    opacity: 0.85,
  },
  paidBtnDisabled: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  paidBtnText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '600',
  },
  paidBtnTextDisabled: {
    color: colors.textMuted,
  },
  iconActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconBtn: {
    padding: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.md,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  modalForm: {
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.textPrimary,
  },
  inputError: {
    borderColor: colors.danger,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
  },
  cycleRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  cycleOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  cycleOptionActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  cycleOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  cycleOptionTextActive: {
    color: colors.surface,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  saveBtnPressed: {
    opacity: 0.85,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: '700',
  },
});
