import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import {
  Badge,
  Card,
  DatePickerInput,
  EmptyState,
  FilterChip,
  ModalForm,
  RupiahInput,
  SourcePicker,
  type BadgeVariant,
} from '@/components';
import {
  createDebt,
  deleteDebt,
  getPaymentsByDebtId,
  updateDebt,
} from '@/db/repositories/debt-repository';
import { getPaymentSources } from '@/db/repositories/source-repository';
import {
  advanceDebtDueDate,
  getSuggestedDebtPaymentAmount,
  listDebtsWithSummary,
  recordDebtPayment,
  removeDebtPayment,
  syncDebtStatus,
} from '@/services/debt-service';
import { colors, radius, spacing, typography } from '@/theme';
import {
  DEBT_PAYMENT_CYCLES,
  type DebtPayment,
  type DebtPaymentCycle,
  type DebtStatus,
  type DebtType,
  type DebtWithSummary,
} from '@/types/debt';
import { formatRupiah } from '@/utils/currency';
import {
  formatDisplayDate,
  isValidISODate,
  todayISODate,
} from '@/utils/date';

type TypeFilter = 'all' | DebtType;
type StatusFilter = 'all' | DebtStatus;

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'debt', label: 'Utang' },
  { value: 'receivable', label: 'Piutang' },
];

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Semua Status' },
  { value: 'unpaid', label: 'Belum Lunas' },
  { value: 'partial', label: 'Sebagian' },
  { value: 'paid', label: 'Lunas' },
];

function getStatusBadge(status: DebtStatus): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case 'paid':
      return { label: 'Lunas', variant: 'success' };
    case 'partial':
      return { label: 'Sebagian', variant: 'warning' };
    case 'unpaid':
      return { label: 'Belum Lunas', variant: 'danger' };
  }
}

export function DebtsScreen() {
  const db = useSQLiteContext();

  const [debts, setDebts] = useState<DebtWithSummary[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Modal form state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtWithSummary | null>(null);
  const [formType, setFormType] = useState<DebtType>('debt');
  const [partyName, setPartyName] = useState('');
  const [amount, setAmount] = useState(0);
  const [source, setSource] = useState<string | null>(null);
  const [paymentCycle, setPaymentCycle] = useState<DebtPaymentCycle>('none');
  const [installmentAmount, setInstallmentAmount] = useState(0);
  const [transactionDate, setTransactionDate] = useState(todayISODate());
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Payment / log modal state
  const [selectedDebt, setSelectedDebt] = useState<DebtWithSummary | null>(null);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentSource, setPaymentSource] = useState<string | null>(null);
  const [paymentDate, setPaymentDate] = useState(todayISODate());
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSuccessInfo, setPaymentSuccessInfo] = useState<string | null>(
    null
  );
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);

  const loadDebts = useCallback(async () => {
    try {
      const [data, sourceRows] = await Promise.all([
        listDebtsWithSummary(db),
        getPaymentSources(db),
      ]);
      setDebts(data);
      setSources(sourceRows);
    } catch (error) {
      console.error('Failed to load debts:', error);
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void loadDebts();
    }, [loadDebts])
  );

  const activeSummary = useMemo(() => {
    let totalDebt = 0;
    let totalReceivable = 0;

    for (const item of debts) {
      if (item.status === 'paid') continue;
      if (item.type === 'debt') {
        totalDebt += item.remaining_amount;
      } else {
        totalReceivable += item.remaining_amount;
      }
    }

    return {
      totalDebt,
      totalReceivable,
      net: totalReceivable - totalDebt,
    };
  }, [debts]);

  const filteredDebts = useMemo(() => {
    return debts.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      return true;
    });
  }, [debts, typeFilter, statusFilter]);

  const handleSelectCycle = (nextCycle: DebtPaymentCycle) => {
    setPaymentCycle(nextCycle);
    if (nextCycle !== 'none' && !dueDate.trim()) {
      const baseDate = transactionDate.trim() || todayISODate();
      setDueDate(advanceDebtDueDate(baseDate, nextCycle));
    }
  };

  const openCreateModal = () => {
    setEditingDebt(null);
    setFormType('debt');
    setPartyName('');
    setAmount(0);
    setSource(null);
    setPaymentCycle('none');
    setInstallmentAmount(0);
    setTransactionDate(todayISODate());
    setDueDate('');
    setNote('');
    setFormError(null);
    setModalVisible(true);
  };

  const openEditModal = (item: DebtWithSummary) => {
    setEditingDebt(item);
    setFormType(item.type);
    setPartyName(item.party_name);
    setAmount(item.amount);
    setSource(item.source);
    setPaymentCycle(item.payment_cycle ?? 'none');
    setInstallmentAmount(item.installment_amount ?? 0);
    setTransactionDate(item.transaction_date);
    setDueDate(item.due_date ?? '');
    setNote(item.note ?? '');
    setFormError(null);
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    const trimmedName = partyName.trim();
    if (!trimmedName) {
      setFormError('Nama pihak wajib diisi.');
      return;
    }
    if (amount <= 0) {
      setFormError('Nominal harus lebih dari Rp 0.');
      return;
    }
    if (editingDebt && amount < editingDebt.total_paid) {
      setFormError(
        `Total nominal tidak boleh lebih kecil dari jumlah yang sudah dibayar (${formatRupiah(editingDebt.total_paid)}).`
      );
      return;
    }
    const trimmedTxDate = transactionDate.trim() || todayISODate();
    if (!isValidISODate(trimmedTxDate)) {
      setFormError('Tanggal transaksi tidak valid.');
      return;
    }
    const trimmedDueDate = dueDate.trim() || null;
    if (trimmedDueDate && !isValidISODate(trimmedDueDate)) {
      setFormError('Tanggal jatuh tempo tidak valid.');
      return;
    }
    if (trimmedDueDate && trimmedDueDate < trimmedTxDate) {
      setFormError(
        'Tanggal jatuh tempo tidak boleh sebelum tanggal transaksi.'
      );
      return;
    }
    if (paymentCycle !== 'none' && !trimmedDueDate) {
      setFormError(
        'Tanggal jatuh tempo wajib diisi untuk siklus cicilan Mingguan atau Bulanan.'
      );
      return;
    }
    if (paymentCycle !== 'none' && installmentAmount > amount) {
      setFormError(
        'Nominal cicilan per periode tidak boleh melebihi total nominal.'
      );
      return;
    }
    const normalizedInstallment =
      paymentCycle === 'none' || installmentAmount <= 0
        ? null
        : installmentAmount;
    const trimmedNote = note.trim() || null;

    setSubmitting(true);
    setFormError(null);

    try {
      if (editingDebt) {
        await updateDebt(db, editingDebt.id, {
          type: formType,
          party_name: trimmedName,
          amount,
          source,
          payment_cycle: paymentCycle,
          installment_amount: normalizedInstallment,
          transaction_date: trimmedTxDate,
          due_date: trimmedDueDate,
          note: trimmedNote,
        });
        await syncDebtStatus(db, editingDebt.id);
      } else {
        await createDebt(db, {
          type: formType,
          party_name: trimmedName,
          amount,
          source,
          payment_cycle: paymentCycle,
          installment_amount: normalizedInstallment,
          transaction_date: trimmedTxDate,
          due_date: trimmedDueDate,
          note: trimmedNote,
        });
      }
      setModalVisible(false);
      await loadDebts();
    } catch (error) {
      console.error('Failed to save debt:', error);
      setFormError('Gagal menyimpan data. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = (item: DebtWithSummary) => {
    Alert.alert(
      'Hapus Catatan',
      `Hapus ${item.type === 'debt' ? 'utang' : 'piutang'} dengan ${item.party_name}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDebt(db, item.id);
              await loadDebts();
            } catch (error) {
              console.error('Failed to delete debt:', error);
            }
          },
        },
      ]
    );
  };

  const openPaymentModal = async (item: DebtWithSummary) => {
    setSelectedDebt(item);
    setPaymentAmount(getSuggestedDebtPaymentAmount(item));
    setPaymentSource(item.source);
    setPaymentDate(todayISODate());
    setPaymentNote('');
    setPaymentError(null);
    setPaymentSuccessInfo(null);
    try {
      const logs = await getPaymentsByDebtId(db, item.id);
      setPayments(logs);
    } catch (error) {
      console.error('Failed to load payments:', error);
      setPayments([]);
    }
  };

  const handleAddPayment = async () => {
    if (!selectedDebt) return;
    if (paymentAmount <= 0) {
      setPaymentError('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (paymentAmount > selectedDebt.remaining_amount) {
      setPaymentError(
        `Nominal pembayaran melebihi sisa tagihan (${formatRupiah(selectedDebt.remaining_amount)}).`
      );
      return;
    }

    setPaymentSubmitting(true);
    setPaymentError(null);
    setPaymentSuccessInfo(null);
    try {
      const result = await recordDebtPayment(db, {
        debt_id: selectedDebt.id,
        amount: paymentAmount,
        source: paymentSource,
        paid_at: paymentDate.trim() || todayISODate(),
        note: paymentNote.trim() || null,
      });
      const logs = await getPaymentsByDebtId(db, selectedDebt.id);
      setPayments(logs);
      if (result.debt) {
        setSelectedDebt(result.debt);
        setPaymentAmount(getSuggestedDebtPaymentAmount(result.debt));
        if (result.advancedDueDate) {
          setPaymentSuccessInfo(
            `Cicilan tercatat. Jatuh tempo berikutnya maju ke ${formatDisplayDate(result.advancedDueDate)}.`
          );
        } else if (result.debt.status === 'paid') {
          setPaymentSuccessInfo(
            'Pembayaran tercatat. Catatan ini sekarang sudah Lunas!'
          );
        }
      }
      setPaymentNote('');
      await loadDebts();
    } catch (error) {
      console.error('Failed to record payment:', error);
      setPaymentError(
        error instanceof Error ? error.message : 'Gagal mencatat pembayaran.'
      );
    } finally {
      setPaymentSubmitting(false);
    }
  };

  const confirmDeletePayment = (payment: DebtPayment) => {
    if (!selectedDebt) return;
    Alert.alert(
      'Hapus Riwayat Pembayaran',
      `Hapus pembayaran sebesar ${formatRupiah(payment.amount)}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const updated = await removeDebtPayment(
                db,
                payment.id,
                selectedDebt.id
              );
              const logs = await getPaymentsByDebtId(db, selectedDebt.id);
              setPayments(logs);
              if (updated) {
                setSelectedDebt(updated);
                setPaymentAmount(getSuggestedDebtPaymentAmount(updated));
              }
              setPaymentSuccessInfo(null);
              await loadDebts();
            } catch (error) {
              console.error('Failed to delete payment:', error);
            }
          },
        },
      ]
    );
  };

  const renderDebtItem = ({ item }: { item: DebtWithSummary }) => {
    const statusBadge = getStatusBadge(item.status);
    const isDebt = item.type === 'debt';
    const hasCycle = item.payment_cycle && item.payment_cycle !== 'none';
    const cycleBadgeLabel =
      item.payment_cycle === 'weekly'
        ? 'Cicilan Mingguan'
        : item.payment_cycle === 'monthly'
          ? 'Cicilan Bulanan'
          : null;

    return (
      <Card style={styles.debtCard}>
        <View style={styles.cardHeader}>
          <View style={styles.badgeRow}>
            <Badge
              label={isDebt ? 'Utang' : 'Piutang'}
              variant={isDebt ? 'danger' : 'primary'}
            />
            <Badge label={statusBadge.label} variant={statusBadge.variant} />
            {cycleBadgeLabel ? (
              <Badge label={cycleBadgeLabel} variant="neutral" />
            ) : null}
          </View>
          <View style={styles.cardActions}>
            <Pressable
              onPress={() => openEditModal(item)}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Edit"
            >
              <Ionicons
                name="create-outline"
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
            <Pressable
              onPress={() => confirmDelete(item)}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Hapus"
            >
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </View>
        </View>

        <View style={styles.cardBody}>
          <Text style={styles.partyName}>{item.party_name}</Text>
          <Text
            style={[
              styles.amountText,
              { color: isDebt ? colors.danger : colors.success },
            ]}
          >
            {formatRupiah(item.remaining_amount)}
          </Text>
          {item.status === 'partial' ? (
            <Text style={styles.subAmountText}>
              Terbayar {formatRupiah(item.total_paid)} dari{' '}
              {formatRupiah(item.amount)}
            </Text>
          ) : null}
          {hasCycle &&
          item.installment_amount &&
          item.installment_amount > 0 &&
          item.status !== 'paid' ? (
            <Text style={styles.installmentHintText}>
              Angsuran{' '}
              {formatRupiah(
                Math.min(item.installment_amount, item.remaining_amount)
              )}{' '}
              / {item.payment_cycle === 'weekly' ? 'minggu' : 'bulan'}
            </Text>
          ) : null}
        </View>

        <View style={styles.cardMeta}>
          <Text style={styles.metaText}>
            Tanggal: {formatDisplayDate(item.transaction_date)}
          </Text>
          {item.due_date ? (
            <Text style={styles.metaText}>
              {hasCycle && item.status !== 'paid'
                ? `Jatuh tempo berikutnya: ${formatDisplayDate(item.due_date)}`
                : `Jatuh tempo: ${formatDisplayDate(item.due_date)}`}
            </Text>
          ) : null}
          {item.source ? (
            <Text style={styles.metaText}>Bank / E-Wallet: {item.source}</Text>
          ) : null}
        </View>

        {item.note ? <Text style={styles.noteText}>{item.note}</Text> : null}

        <Pressable
          style={styles.paymentActionBtn}
          onPress={() => void openPaymentModal(item)}
        >
          <Ionicons name="receipt-outline" size={16} color={colors.primary} />
          <Text style={styles.paymentActionText}>
            {item.status === 'paid'
              ? 'Lihat Riwayat Pembayaran'
              : 'Bayar / Riwayat Cicilan'}
          </Text>
        </Pressable>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredDebts}
        keyExtractor={(item) => item.id}
        renderItem={renderDebtItem}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerSection}>
            <Card style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Ringkasan Aktif</Text>
              <View style={styles.summaryRow}>
                <View style={styles.summaryCol}>
                  <Text style={styles.summaryLabel}>Piutang Aktif</Text>
                  <Text style={[styles.summaryValue, { color: colors.success }]}>
                    {formatRupiah(activeSummary.totalReceivable)}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryCol}>
                  <Text style={styles.summaryLabel}>Utang Aktif</Text>
                  <Text style={[styles.summaryValue, { color: colors.danger }]}>
                    {formatRupiah(activeSummary.totalDebt)}
                  </Text>
                </View>
              </View>
              <View style={styles.netRow}>
                <Text style={styles.netLabel}>Selisih Bersih</Text>
                <Text
                  style={[
                    styles.netValue,
                    {
                      color:
                        activeSummary.net >= 0 ? colors.success : colors.danger,
                    },
                  ]}
                >
                  {formatRupiah(activeSummary.net)}
                </Text>
              </View>
            </Card>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {TYPE_FILTERS.map((filter) => (
                <FilterChip
                  key={filter.value}
                  label={filter.label}
                  selected={typeFilter === filter.value}
                  onPress={() => setTypeFilter(filter.value)}
                />
              ))}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {STATUS_FILTERS.map((filter) => (
                <FilterChip
                  key={filter.value}
                  label={filter.label}
                  selected={statusFilter === filter.value}
                  onPress={() => setStatusFilter(filter.value)}
                />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon="swap-horizontal-outline"
              title={
                debts.length === 0
                  ? 'Belum ada catatan'
                  : 'Tidak ada catatan cocok'
              }
              description={
                debts.length === 0
                  ? 'Catat utang atau piutang pertamamu di sini.'
                  : 'Tidak ada catatan yang cocok dengan filter tipe atau status saat ini.'
              }
              actionLabel={
                debts.length === 0 ? 'Tambah Catatan' : 'Reset Filter'
              }
              onAction={
                debts.length === 0
                  ? openCreateModal
                  : () => {
                      setTypeFilter('all');
                      setStatusFilter('all');
                    }
              }
            />
          )
        }
      />

      <Pressable
        style={styles.fab}
        onPress={openCreateModal}
        accessibilityLabel="Tambah Utang atau Piutang"
      >
        <Ionicons name="add" size={26} color="#FFFFFF" />
      </Pressable>

      <ModalForm
        visible={modalVisible}
        title={editingDebt ? 'Edit Utang / Piutang' : 'Tambah Utang / Piutang'}
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmit}
        submitLabel={submitting ? 'Menyimpan...' : 'Simpan'}
        submitDisabled={submitting}
      >
        <View style={styles.formGroup}>
          <Text style={styles.label}>Tipe</Text>
          <View style={styles.typeSelector}>
            <Pressable
              style={[
                styles.typeOption,
                formType === 'debt' && styles.typeOptionActiveDebt,
              ]}
              onPress={() => setFormType('debt')}
            >
              <Text
                style={[
                  styles.typeOptionText,
                  formType === 'debt' && styles.typeOptionTextActive,
                ]}
              >
                Utang (Saya Berutang)
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.typeOption,
                formType === 'receivable' && styles.typeOptionActiveReceivable,
              ]}
              onPress={() => setFormType('receivable')}
            >
              <Text
                style={[
                  styles.typeOptionText,
                  formType === 'receivable' && styles.typeOptionTextActive,
                ]}
              >
                Piutang (Orang Berutang)
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Nama Pihak</Text>
          <TextInput
            style={styles.input}
            value={partyName}
            onChangeText={setPartyName}
            placeholder="Contoh: Budi, Warung Mbak..."
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.formGroup}>
          <RupiahInput
            label="Total Nominal"
            value={amount}
            onChangeValue={setAmount}
            placeholder="0"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Siklus Cicilan</Text>
          <View style={styles.cycleSelector}>
            {DEBT_PAYMENT_CYCLES.map((option) => {
              const active = paymentCycle === option.value;
              return (
                <Pressable
                  key={option.value}
                  style={[
                    styles.cycleOption,
                    active && styles.cycleOptionActive,
                  ]}
                  onPress={() => handleSelectCycle(option.value)}
                >
                  <Text
                    style={[
                      styles.cycleOptionText,
                      active && styles.cycleOptionTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {paymentCycle !== 'none' ? (
          <View style={styles.formGroup}>
            <RupiahInput
              label={
                paymentCycle === 'weekly'
                  ? 'Nominal Cicilan per Minggu (Opsional)'
                  : 'Nominal Cicilan per Bulan (Opsional)'
              }
              value={installmentAmount}
              onChangeValue={setInstallmentAmount}
              placeholder="0"
            />
            <Text style={styles.helperText}>
              Otomatis mengisi nominal saat buka modal Bayar Cicilan (tetap bisa
              diubah).
            </Text>
          </View>
        ) : null}

        <View style={styles.formGroup}>
          <SourcePicker
            sources={sources}
            value={source}
            onChange={setSource}
            onSourcesChange={setSources}
            labelStyle={styles.label}
          />
        </View>

        <View style={styles.formGroup}>
          <DatePickerInput
            label="Tanggal Transaksi"
            value={transactionDate}
            onChange={setTransactionDate}
          />
        </View>

        <View style={styles.formGroup}>
          <DatePickerInput
            label={
              paymentCycle !== 'none'
                ? 'Jatuh Tempo Berikutnya'
                : 'Jatuh Tempo (Opsional)'
            }
            value={dueDate}
            onChange={setDueDate}
            placeholder="Pilih tanggal jatuh tempo"
            optional={paymentCycle === 'none'}
            minimumDate={transactionDate || undefined}
          />
          {paymentCycle !== 'none' ? (
            <Text style={styles.helperText}>
              Otomatis maju{' '}
              {paymentCycle === 'weekly' ? '+7 hari' : '+1 bulan'} setiap kali
              catat cicilan sebelum lunas.
            </Text>
          ) : null}
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Catatan (Opsional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={note}
            onChangeText={setNote}
            placeholder="Keterangan tambahan..."
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={3}
          />
        </View>

        {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
      </ModalForm>

      <ModalForm
        visible={selectedDebt !== null}
        title={
          selectedDebt
            ? `Pembayaran: ${selectedDebt.party_name}`
            : 'Riwayat Pembayaran'
        }
        onClose={() => setSelectedDebt(null)}
        onSubmit={
          selectedDebt && selectedDebt.status !== 'paid'
            ? () => void handleAddPayment()
            : undefined
        }
        submitLabel={paymentSubmitting ? 'Menyimpan...' : 'Catat Pembayaran'}
        submitDisabled={paymentSubmitting}
      >
        {selectedDebt ? (
          <View>
            <View style={styles.paymentSummaryBox}>
              <View style={styles.paymentSummaryRow}>
                <Text style={styles.summaryLabel}>Total</Text>
                <Text style={styles.paymentSummaryValue}>
                  {formatRupiah(selectedDebt.amount)}
                </Text>
              </View>
              <View style={styles.paymentSummaryRow}>
                <Text style={styles.summaryLabel}>Sudah Dibayar</Text>
                <Text
                  style={[styles.paymentSummaryValue, { color: colors.success }]}
                >
                  {formatRupiah(selectedDebt.total_paid)}
                </Text>
              </View>
              <View style={styles.paymentSummaryRow}>
                <Text style={styles.summaryLabel}>Sisa</Text>
                <Text
                  style={[styles.paymentSummaryValue, { color: colors.danger }]}
                >
                  {formatRupiah(selectedDebt.remaining_amount)}
                </Text>
              </View>
              {selectedDebt.payment_cycle &&
              selectedDebt.payment_cycle !== 'none' ? (
                <>
                  <View style={styles.paymentSummaryDivider} />
                  <View style={styles.paymentSummaryRow}>
                    <Text style={styles.summaryLabel}>Siklus Cicilan</Text>
                    <Text style={styles.paymentSummaryMeta}>
                      {selectedDebt.payment_cycle === 'weekly'
                        ? 'Mingguan'
                        : 'Bulanan'}
                      {selectedDebt.installment_amount &&
                      selectedDebt.installment_amount > 0
                        ? ` · ${formatRupiah(selectedDebt.installment_amount)}`
                        : ''}
                    </Text>
                  </View>
                  {selectedDebt.due_date && selectedDebt.status !== 'paid' ? (
                    <View style={styles.paymentSummaryRow}>
                      <Text style={styles.summaryLabel}>
                        Jatuh Tempo Berikutnya
                      </Text>
                      <Text style={styles.paymentSummaryMeta}>
                        {formatDisplayDate(selectedDebt.due_date)}
                      </Text>
                    </View>
                  ) : null}
                </>
              ) : null}
            </View>

            {paymentSuccessInfo ? (
              <View style={styles.paymentSuccessBanner}>
                <Ionicons
                  name="checkmark-circle"
                  size={16}
                  color={colors.success}
                />
                <Text style={styles.paymentSuccessText}>
                  {paymentSuccessInfo}
                </Text>
              </View>
            ) : null}

            {selectedDebt.status !== 'paid' ? (
              <View style={styles.paymentFormSection}>
                <View style={styles.formGroup}>
                  <RupiahInput
                    label="Nominal Bayar"
                    value={paymentAmount}
                    onChangeValue={setPaymentAmount}
                    placeholder="0"
                  />
                </View>

                <View style={styles.formGroup}>
                  <SourcePicker
                    sources={sources}
                    value={paymentSource}
                    onChange={setPaymentSource}
                    onSourcesChange={setSources}
                    labelStyle={styles.label}
                  />
                </View>

                <View style={styles.formGroup}>
                  <DatePickerInput
                    label="Tanggal Bayar"
                    value={paymentDate}
                    onChange={setPaymentDate}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Catatan (Opsional)</Text>
                  <TextInput
                    style={styles.input}
                    value={paymentNote}
                    onChangeText={setPaymentNote}
                    placeholder="Contoh: Transfer BCA..."
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                {paymentError ? (
                  <Text style={styles.errorText}>{paymentError}</Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.paymentLogSection}>
              <Text style={styles.paymentLogTitle}>
                Log Pembayaran ({payments.length})
              </Text>
              {payments.length === 0 ? (
                <Text style={styles.emptyLogText}>
                  Belum ada riwayat pembayaran.
                </Text>
              ) : (
                payments.map((p) => (
                  <View key={p.id} style={styles.paymentLogItem}>
                    <View style={styles.paymentLogInfo}>
                      <Text style={styles.paymentLogAmount}>
                        {formatRupiah(p.amount)}
                      </Text>
                      <Text style={styles.paymentLogDate}>
                        {formatDisplayDate(p.paid_at)}
                        {p.source ? ` · ${p.source}` : ''}
                      </Text>
                      {p.note ? (
                        <Text style={styles.paymentLogNote}>{p.note}</Text>
                      ) : null}
                    </View>
                    <Pressable
                      onPress={() => confirmDeletePayment(p)}
                      hitSlop={8}
                      style={styles.iconBtn}
                      accessibilityLabel="Hapus pembayaran"
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={colors.danger}
                      />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </View>
        ) : null}
      </ModalForm>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: 96,
    gap: spacing.md,
  },
  headerSection: {
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  summaryCard: {
    gap: spacing.md,
  },
  summaryTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  summaryLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  summaryValue: {
    ...typography.subtitle,
  },
  netRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  netLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  netValue: {
    ...typography.body,
    fontWeight: '600',
  },
  filterRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  debtCard: {
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flex: 1,
    gap: spacing.xs,
    marginRight: spacing.xs,
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  iconBtn: {
    padding: 4,
  },
  cardBody: {
    gap: 2,
  },
  partyName: {
    ...typography.subtitle,
    color: colors.textPrimary,
  },
  amountText: {
    fontSize: 18,
    fontWeight: '700',
  },
  subAmountText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  installmentHintText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  cardMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metaText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  noteText: {
    ...typography.caption,
    color: colors.textSecondary,
    backgroundColor: colors.background,
    padding: spacing.sm,
    borderRadius: radius.sm,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  formGroup: {
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  typeOption: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  typeOptionActiveDebt: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  typeOptionActiveReceivable: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeOptionText: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  typeOptionTextActive: {
    color: '#FFFFFF',
  },
  cycleSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  cycleOption: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cycleOptionActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  cycleOptionText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  cycleOptionTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  helperText: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  paymentActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: spacing.xs,
  },
  paymentActionText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  paymentSummaryBox: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  paymentSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentSummaryValue: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  paymentSummaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  paymentSummaryMeta: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.primary,
  },
  paymentSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.successSoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  paymentSuccessText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '600',
    flex: 1,
  },
  paymentFormSection: {
    marginBottom: spacing.md,
  },
  paymentLogSection: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  paymentLogTitle: {
    ...typography.subtitle,
    color: colors.textPrimary,
  },
  emptyLogText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  paymentLogItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    padding: spacing.sm,
    borderRadius: radius.sm,
  },
  paymentLogInfo: {
    flex: 1,
    gap: 2,
  },
  paymentLogAmount: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  paymentLogDate: {
    ...typography.caption,
    color: colors.textMuted,
  },
  paymentLogNote: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
