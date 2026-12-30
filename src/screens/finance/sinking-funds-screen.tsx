import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useSQLiteContext } from 'expo-sqlite';

import {
  Badge,
  Card,
  DatePickerInput,
  EmptyState,
  FilterChip,
  ModalForm,
  RupiahInput,
} from '@/components';
import {
  addSinkingFundTransaction,
  createSinkingFund,
  createSinkingFundSource,
  deleteSinkingFund,
  deleteSinkingFundTransaction,
  getSinkingFundSources,
  getSinkingFundTransactions,
  getSinkingFunds,
  updateSinkingFund,
} from '@/db/repositories/sinking-fund-repository';
import { getWishlists } from '@/db/repositories/wishlist-repository';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  SinkingFundTransaction,
  SinkingFundTransactionType,
  SinkingFundWithWishlist,
} from '@/types/sinking-fund';
import type { Wishlist } from '@/types/wishlist';
import { formatRupiah } from '@/utils/currency';
import { todayISODate } from '@/utils/date';

type FundFilter = 'all' | 'active' | 'completed';

const FUND_FILTERS: { value: FundFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'active', label: 'Berjalan' },
  { value: 'completed', label: 'Tercapai' },
];

export function SinkingFundsScreen() {
  const db = useSQLiteContext();

  const [funds, setFunds] = useState<SinkingFundWithWishlist[]>([]);
  const [wishlists, setWishlists] = useState<Wishlist[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FundFilter>('all');

  // Create/Edit Fund Modal
  const [fundModalVisible, setFundModalVisible] = useState(false);
  const [editingFund, setEditingFund] = useState<SinkingFundWithWishlist | null>(null);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState(0);
  const [targetDate, setTargetDate] = useState('');
  const [selectedWishlistId, setSelectedWishlistId] = useState<string | null>(null);
  const [savingFund, setSavingFund] = useState(false);

  // Detail & Transactions Modal
  const [detailFund, setDetailFund] = useState<SinkingFundWithWishlist | null>(null);
  const [transactions, setTransactions] = useState<SinkingFundTransaction[]>([]);
  const [txType, setTxType] = useState<SinkingFundTransactionType>('deposit');
  const [txAmount, setTxAmount] = useState(0);
  const [txSource, setTxSource] = useState<string | null>(null);
  const [addingSource, setAddingSource] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [txDate, setTxDate] = useState(todayISODate());
  const [txNote, setTxNote] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [fundRows, wishlistRows, sourceRows] = await Promise.all([
        getSinkingFunds(db),
        getWishlists(db),
        getSinkingFundSources(db),
      ]);
      setFunds(fundRows);
      setWishlists(wishlistRows.filter((w) => w.status !== 'cancelled'));
      setSources(sourceRows);
      setDetailFund((prev) =>
        prev ? fundRows.find((f) => f.id === prev.id) ?? null : null
      );
    } catch (error) {
      console.error('Gagal memuat sinking funds:', error);
      Alert.alert('Error', 'Gagal memuat data tabungan target.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [fundRows, wishlistRows, sourceRows] = await Promise.all([
          getSinkingFunds(db),
          getWishlists(db),
          getSinkingFundSources(db),
        ]);
        if (!active) return;
        setFunds(fundRows);
        setWishlists(wishlistRows.filter((w) => w.status !== 'cancelled'));
        setSources(sourceRows);
      } catch (error) {
        console.error('Gagal memuat sinking funds:', error);
        if (active) {
          Alert.alert('Error', 'Gagal memuat data tabungan target.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [db]);

  const loadTransactions = useCallback(
    async (fundId: string) => {
      try {
        const rows = await getSinkingFundTransactions(db, fundId);
        setTransactions(rows);
      } catch (error) {
        console.error('Gagal memuat transaksi sinking fund:', error);
        Alert.alert('Error', 'Gagal memuat riwayat transaksi.');
      }
    },
    [db]
  );

  const filteredFunds = useMemo(() => {
    return funds.filter((f) => {
      const isCompleted = f.current_amount >= f.target_amount && f.target_amount > 0;
      if (filter === 'active') return !isCompleted;
      if (filter === 'completed') return isCompleted;
      return true;
    });
  }, [funds, filter]);

  const summary = useMemo(() => {
    const totalCurrent = funds.reduce((sum, f) => sum + f.current_amount, 0);
    const totalTarget = funds.reduce((sum, f) => sum + f.target_amount, 0);
    const completedCount = funds.filter(
      (f) => f.target_amount > 0 && f.current_amount >= f.target_amount
    ).length;
    return { totalCurrent, totalTarget, completedCount };
  }, [funds]);

  const openCreateModal = () => {
    setEditingFund(null);
    setName('');
    setTargetAmount(0);
    setTargetDate('');
    setSelectedWishlistId(null);
    setFundModalVisible(true);
  };

  const openEditModal = (fund: SinkingFundWithWishlist) => {
    setEditingFund(fund);
    setName(fund.name);
    setTargetAmount(fund.target_amount);
    setTargetDate(fund.target_date ?? '');
    setSelectedWishlistId(fund.wishlist_id);
    setFundModalVisible(true);
  };

  const handleSaveFund = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('Validasi', 'Nama target tabungan wajib diisi.');
      return;
    }
    if (targetAmount <= 0) {
      Alert.alert('Validasi', 'Target nominal harus lebih dari 0.');
      return;
    }

    setSavingFund(true);
    try {
      const payload = {
        name: trimmedName,
        target_amount: targetAmount,
        target_date: targetDate.trim() ? targetDate.trim() : null,
        wishlist_id: selectedWishlistId,
      };

      if (editingFund) {
        await updateSinkingFund(db, editingFund.id, payload);
      } else {
        await createSinkingFund(db, payload);
      }

      setFundModalVisible(false);
      await loadData();
    } catch (error) {
      console.error('Gagal menyimpan sinking fund:', error);
      Alert.alert('Error', 'Gagal menyimpan target tabungan.');
    } finally {
      setSavingFund(false);
    }
  };

  const handleDeleteFund = (fund: SinkingFundWithWishlist) => {
    Alert.alert(
      'Hapus Target Tabungan',
      `Yakin ingin menghapus "${fund.name}" beserta seluruh riwayat transaksinya?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSinkingFund(db, fund.id);
              if (detailFund?.id === fund.id) {
                setDetailFund(null);
              }
              await loadData();
            } catch (error) {
              console.error('Gagal menghapus sinking fund:', error);
              Alert.alert('Error', 'Gagal menghapus target tabungan.');
            }
          },
        },
      ]
    );
  };

  const openDetailModal = async (
    fund: SinkingFundWithWishlist,
    initialType: SinkingFundTransactionType = 'deposit'
  ) => {
    setDetailFund(fund);
    setTxType(initialType);
    setTxAmount(0);
    setTxSource(null);
    setAddingSource(false);
    setNewSourceName('');
    setTxDate(todayISODate());
    setTxNote('');
    await loadTransactions(fund.id);
  };

  const handleAddSource = async () => {
    const trimmed = newSourceName.trim();
    if (!trimmed) {
      Alert.alert('Validasi', 'Nama bank / e-wallet wajib diisi.');
      return;
    }
    try {
      const createdName = await createSinkingFundSource(db, trimmed);
      const updatedSources = await getSinkingFundSources(db);
      setSources(updatedSources);
      setTxSource(createdName);
      setNewSourceName('');
      setAddingSource(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal menambah bank / e-wallet.';
      Alert.alert('Error', message);
    }
  };

  const handleAddTransaction = async () => {
    if (!detailFund) return;
    if (txAmount <= 0) {
      Alert.alert('Validasi', 'Nominal transaksi harus lebih dari 0.');
      return;
    }

    setSavingTx(true);
    try {
      await addSinkingFundTransaction(db, {
        fund_id: detailFund.id,
        amount: txAmount,
        type: txType,
        source: txSource,
        transacted_at: txDate.trim() || todayISODate(),
        note: txNote.trim() ? txNote.trim() : null,
      });

      setTxAmount(0);
      setTxNote('');
      await Promise.all([loadData(), loadTransactions(detailFund.id)]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal mencatat transaksi.';
      Alert.alert('Transaksi Gagal', message);
    } finally {
      setSavingTx(false);
    }
  };

  const handleDeleteTransaction = (tx: SinkingFundTransaction) => {
    if (!detailFund) return;
    Alert.alert(
      'Hapus Transaksi',
      `Hapus ${tx.type === 'deposit' ? 'setoran' : 'penarikan'} sebesar ${formatRupiah(tx.amount)}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSinkingFundTransaction(db, tx.id);
              await Promise.all([loadData(), loadTransactions(detailFund.id)]);
            } catch (error) {
              const message =
                error instanceof Error ? error.message : 'Gagal menghapus transaksi.';
              Alert.alert('Tidak Dapat Menghapus', message);
            }
          },
        },
      ]
    );
  };

  const renderProgress = (current: number, target: number) => {
    const ratio = target > 0 ? Math.min(1, Math.max(0, current / target)) : 0;
    const percent = Math.round(ratio * 100);
    const isDone = target > 0 && current >= target;

    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${percent}%`,
                backgroundColor: isDone ? colors.success : colors.primary,
              },
            ]}
          />
        </View>
        <Text style={styles.progressPercent}>{percent}%</Text>
      </View>
    );
  };

  const renderFundItem = ({ item }: { item: SinkingFundWithWishlist }) => {
    const isCompleted = item.target_amount > 0 && item.current_amount >= item.target_amount;

    return (
      <Card style={styles.fundCard}>
        <Pressable onPress={() => void openDetailModal(item)}>
          <View style={styles.fundHeader}>
            <View style={styles.fundTitleWrap}>
              <Text style={styles.fundName}>{item.name}</Text>
              {item.wishlist_name ? (
                <View style={styles.wishlistTag}>
                  <Ionicons name="heart-outline" size={12} color={colors.primary} />
                  <Text style={styles.wishlistTagText} numberOfLines={1}>
                    {item.wishlist_name}
                  </Text>
                </View>
              ) : null}
            </View>
            <Badge
              label={isCompleted ? 'Tercapai' : 'Berjalan'}
              variant={isCompleted ? 'success' : 'primary'}
            />
          </View>

          <View style={styles.amountRow}>
            <Text style={styles.currentAmount}>{formatRupiah(item.current_amount)}</Text>
            <Text style={styles.targetAmount}>
              dari {formatRupiah(item.target_amount)}
            </Text>
          </View>

          {renderProgress(item.current_amount, item.target_amount)}

          {item.target_date ? (
            <Text style={styles.targetDateText}>Target: {item.target_date}</Text>
          ) : null}
        </Pressable>

        <View style={styles.cardActions}>
          <View style={styles.txQuickActions}>
            <Pressable
              style={[styles.quickBtn, styles.depositBtn]}
              onPress={() => void openDetailModal(item, 'deposit')}
            >
              <Ionicons name="add-circle-outline" size={16} color={colors.success} />
              <Text style={[styles.quickBtnText, { color: colors.success }]}>Setor</Text>
            </Pressable>

            <Pressable
              style={[styles.quickBtn, styles.withdrawBtn]}
              onPress={() => void openDetailModal(item, 'withdraw')}
            >
              <Ionicons name="remove-circle-outline" size={16} color={colors.danger} />
              <Text style={[styles.quickBtnText, { color: colors.danger }]}>Tarik</Text>
            </Pressable>
          </View>

          <View style={styles.iconActions}>
            <Pressable style={styles.iconBtn} onPress={() => openEditModal(item)}>
              <Ionicons name="create-outline" size={18} color={colors.textSecondary} />
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => handleDeleteFund(item)}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </View>
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredFunds}
        keyExtractor={(item) => item.id}
        renderItem={renderFundItem}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <Card style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Total Tabungan Terkumpul</Text>
              <Text style={styles.summaryValue}>
                {formatRupiah(summary.totalCurrent)}
              </Text>
              <Text style={styles.summarySub}>
                Target keseluruhan: {formatRupiah(summary.totalTarget)} ·{' '}
                {summary.completedCount}/{funds.length} tercapai
              </Text>
            </Card>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {FUND_FILTERS.map((f) => (
                <FilterChip
                  key={f.value}
                  label={f.label}
                  selected={filter === f.value}
                  onPress={() => setFilter(f.value)}
                />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon="trending-up-outline"
              title="Belum ada target tabungan"
              description="Buat sinking fund untuk dana darurat, servis motor, atau barang dari Wishlist."
              actionLabel="Tambah Target"
              onAction={openCreateModal}
            />
          )
        }
      />

      <Pressable style={styles.fab} onPress={openCreateModal}>
        <Ionicons name="add" size={28} color={colors.white} />
      </Pressable>

      {/* Modal Tambah / Edit Sinking Fund */}
      <ModalForm
        visible={fundModalVisible}
        title={editingFund ? 'Edit Target Tabungan' : 'Tambah Target Tabungan'}
        onClose={() => setFundModalVisible(false)}
        onSubmit={handleSaveFund}
        submitLabel={savingFund ? 'Menyimpan...' : 'Simpan'}
      >
        <Text style={styles.fieldLabel}>Nama Target</Text>
        <TextInput
          style={styles.input}
          placeholder="Contoh: Servis Motor / Dana Darurat"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.fieldLabel}>Target Nominal</Text>
        <RupiahInput value={targetAmount} onChangeValue={setTargetAmount} />

        <Text style={styles.fieldLabel}>Tanggal Target (Opsional)</Text>
        <DatePickerInput
          value={targetDate}
          onChange={setTargetDate}
          placeholder="YYYY-MM-DD"
        />

        <Text style={styles.fieldLabel}>Tautkan ke Wishlist (Opsional)</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.wishlistPickerRow}
        >
          <FilterChip
            label="Tanpa Wishlist"
            selected={selectedWishlistId === null}
            onPress={() => setSelectedWishlistId(null)}
          />
          {wishlists.map((w) => (
            <FilterChip
              key={w.id}
              label={w.name}
              selected={selectedWishlistId === w.id}
              onPress={() => {
                setSelectedWishlistId(w.id);
                if (!name.trim()) {
                  setName(w.name);
                }
                if (targetAmount === 0 && w.estimated_price > 0) {
                  setTargetAmount(w.estimated_price);
                }
              }}
            />
          ))}
        </ScrollView>
      </ModalForm>

      {/* Modal Detail & Transaksi Setor/Tarik */}
      <ModalForm
        visible={detailFund !== null}
        title={detailFund?.name ?? 'Detail Tabungan'}
        onClose={() => setDetailFund(null)}
        onSubmit={handleAddTransaction}
        submitLabel={savingTx ? 'Menyimpan...' : 'Catat Transaksi'}
      >
        {detailFund ? (
          <View>
            <Card style={styles.detailSummary}>
              <View style={styles.amountRow}>
                <Text style={styles.currentAmount}>
                  {formatRupiah(detailFund.current_amount)}
                </Text>
                <Text style={styles.targetAmount}>
                  / {formatRupiah(detailFund.target_amount)}
                </Text>
              </View>
              {renderProgress(detailFund.current_amount, detailFund.target_amount)}
            </Card>

            <Text style={styles.sectionTitle}>Catat Setor / Tarik</Text>
            <View style={styles.typeToggleRow}>
              <Pressable
                style={[
                  styles.typeBtn,
                  txType === 'deposit' && styles.typeBtnDepositActive,
                ]}
                onPress={() => setTxType('deposit')}
              >
                <Text
                  style={[
                    styles.typeBtnText,
                    txType === 'deposit' && { color: colors.success },
                  ]}
                >
                  + Setor Dana
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.typeBtn,
                  txType === 'withdraw' && styles.typeBtnWithdrawActive,
                ]}
                onPress={() => setTxType('withdraw')}
              >
                <Text
                  style={[
                    styles.typeBtnText,
                    txType === 'withdraw' && { color: colors.danger },
                  ]}
                >
                  - Tarik Dana
                </Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Nominal</Text>
            <RupiahInput value={txAmount} onChangeValue={setTxAmount} />

            <Text style={styles.fieldLabel}>Bank / E-Wallet (Opsional)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.wishlistPickerRow}
            >
              <FilterChip
                label="Tidak Ada"
                selected={txSource === null && !addingSource}
                onPress={() => {
                  setTxSource(null);
                  setAddingSource(false);
                }}
              />
              {sources.map((src) => (
                <FilterChip
                  key={src}
                  label={src}
                  selected={txSource === src}
                  onPress={() => {
                    setTxSource(src);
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
                  style={[styles.input, styles.addSourceInput]}
                  placeholder="Nama bank / e-wallet (mis. SeaBank)"
                  placeholderTextColor={colors.textMuted}
                  value={newSourceName}
                  onChangeText={setNewSourceName}
                />
                <Pressable style={styles.addSourceBtn} onPress={() => void handleAddSource()}>
                  <Text style={styles.addSourceBtnText}>Simpan</Text>
                </Pressable>
              </View>
            ) : null}

            <Text style={styles.fieldLabel}>Tanggal</Text>
            <DatePickerInput value={txDate} onChange={setTxDate} />

            <Text style={styles.fieldLabel}>Catatan (Opsional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Sisihan gaji bulan ini"
              placeholderTextColor={colors.textMuted}
              value={txNote}
              onChangeText={setTxNote}
            />

            <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>
              Riwayat Transaksi ({transactions.length})
            </Text>
            {transactions.length === 0 ? (
              <Text style={styles.emptyTxText}>Belum ada transaksi.</Text>
            ) : (
              transactions.map((tx) => {
                const isDeposit = tx.type === 'deposit';
                return (
                  <View key={tx.id} style={styles.txItem}>
                    <View style={styles.txInfo}>
                      <Text
                        style={[
                          styles.txAmount,
                          { color: isDeposit ? colors.success : colors.danger },
                        ]}
                      >
                        {isDeposit ? '+' : '-'} {formatRupiah(tx.amount)}
                      </Text>
                      <Text style={styles.txMeta}>
                        {tx.transacted_at}
                        {tx.source ? ` · ${tx.source}` : ''}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </Text>
                    </View>
                    <Pressable
                      style={styles.iconBtn}
                      onPress={() => handleDeleteTransaction(tx)}
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    </Pressable>
                  </View>
                );
              })
            )}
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
  },
  headerWrap: {
    marginBottom: spacing.md,
  },
  summaryCard: {
    marginBottom: spacing.md,
  },
  summaryLabel: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  summarySub: {
    ...typography.body,
    fontSize: 13,
    marginTop: spacing.xs,
  },
  filterRow: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  fundCard: {
    marginBottom: spacing.md,
  },
  fundHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  fundTitleWrap: {
    flex: 1,
  },
  fundName: {
    ...typography.subtitle,
  },
  wishlistTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  wishlistTagText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '500',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  currentAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  targetAmount: {
    ...typography.body,
    fontSize: 13,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  progressTrack: {
    flex: 1,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  progressPercent: {
    ...typography.caption,
    minWidth: 36,
    textAlign: 'right',
  },
  targetDateText: {
    ...typography.caption,
    marginTop: spacing.sm,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  txQuickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  depositBtn: {
    backgroundColor: colors.successSoft,
  },
  withdrawBtn: {
    backgroundColor: colors.dangerSoft,
  },
  quickBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  iconBtn: {
    padding: spacing.xs,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  fieldLabel: {
    ...typography.caption,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  wishlistPickerRow: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  detailSummary: {
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceMuted,
  },
  sectionTitle: {
    ...typography.subtitle,
    fontSize: 14,
    marginBottom: spacing.xs,
  },
  typeToggleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  typeBtnDepositActive: {
    borderColor: colors.success,
    backgroundColor: colors.successSoft,
  },
  typeBtnWithdrawActive: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerSoft,
  },
  typeBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  emptyTxText: {
    ...typography.body,
    fontStyle: 'italic',
    marginTop: spacing.xs,
  },
  txItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  txInfo: {
    flex: 1,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
  txMeta: {
    ...typography.caption,
    marginTop: 2,
  },
  addSourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  addSourceInput: {
    flex: 1,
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
