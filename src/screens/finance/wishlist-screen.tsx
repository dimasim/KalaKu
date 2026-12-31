import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Card, EmptyState, FilterChip, RupiahInput } from '@/components';
import {
  createWishlist,
  deleteWishlist,
  getWishlists,
  updateWishlist,
} from '@/db/repositories/wishlist-repository';
import { colors, radius, spacing } from '@/theme';
import type {
  Wishlist,
  WishlistPriority,
  WishlistStatus,
} from '@/types/wishlist';
import { formatRupiah, isLikelyUrl, normalizeUrl } from '@/utils';

type PriorityFilter = 'all' | WishlistPriority;
type StatusFilter = 'all' | WishlistStatus;

const PRIORITY_OPTIONS: { value: WishlistPriority; label: string }[] = [
  { value: 'high', label: 'Tinggi' },
  { value: 'medium', label: 'Sedang' },
  { value: 'low', label: 'Rendah' },
];

const STATUS_OPTIONS: { value: WishlistStatus; label: string }[] = [
  { value: 'waiting', label: 'Menunggu' },
  { value: 'ready', label: 'Siap Beli' },
  { value: 'purchased', label: 'Dibeli' },
  { value: 'cancelled', label: 'Dibatalkan' },
];

const PRIORITY_META: Record<
  WishlistPriority,
  { label: string; color: string; bg: string }
> = {
  high: { label: 'Tinggi', color: colors.danger, bg: `${colors.danger}18` },
  medium: { label: 'Sedang', color: colors.warning, bg: `${colors.warning}18` },
  low: { label: 'Rendah', color: colors.textSecondary, bg: colors.surfaceMuted },
};

const STATUS_META: Record<
  WishlistStatus,
  { label: string; color: string; bg: string }
> = {
  waiting: { label: 'Menunggu', color: colors.warning, bg: `${colors.warning}18` },
  ready: { label: 'Siap Beli', color: colors.success, bg: `${colors.success}18` },
  purchased: { label: 'Dibeli', color: colors.primary, bg: `${colors.primary}18` },
  cancelled: { label: 'Dibatalkan', color: colors.textMuted, bg: colors.surfaceMuted },
};

type CooldownHours = 0 | 24 | 48 | 72;

const COOLDOWN_OPTIONS: { value: CooldownHours; label: string }[] = [
  { value: 24, label: '24 Jam' },
  { value: 48, label: '48 Jam' },
  { value: 72, label: '72 Jam' },
  { value: 0, label: 'Tanpa Tunggu' },
];

function formatCountdown(cooldownUntil: string | null, nowMs: number): string | null {
  if (!cooldownUntil) return null;
  const targetMs = new Date(cooldownUntil).getTime();
  if (Number.isNaN(targetMs)) return null;
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return 'Siap Beli';

  const totalMinutes = Math.ceil(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `Sisa ${days}h ${hours}j`;
  if (hours > 0) return `Sisa ${hours}j ${minutes}m`;
  return `Sisa ${minutes}m`;
}

export function WishlistScreen() {
  const db = useSQLiteContext();

  const [items, setItems] = useState<Wishlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<Wishlist | null>(null);

  const [name, setName] = useState('');
  const [estimatedPrice, setEstimatedPrice] = useState(0);
  const [productUrl, setProductUrl] = useState('');
  const [priority, setPriority] = useState<WishlistPriority>('medium');
  const [status, setStatus] = useState<WishlistStatus>('waiting');
  const [cooldownHours, setCooldownHours] = useState<CooldownHours>(24);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadData = useCallback(async () => {
    try {
      const data = await getWishlists(db);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  useEffect(() => {
    const interval = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      const hasExpired = items.some(
        (item) =>
          item.status === 'waiting' &&
          item.cooldown_until !== null &&
          new Date(item.cooldown_until).getTime() <= current
      );
      if (hasExpired) {
        void loadData();
      }
    }, 30_000);
    return () => clearInterval(interval);
  }, [items, loadData]);

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setEstimatedPrice(0);
    setProductUrl('');
    setPriority('medium');
    setStatus('waiting');
    setCooldownHours(24);
    setNote('');
    setModalVisible(true);
  };

  const openEditModal = (item: Wishlist) => {
    setEditingItem(item);
    setName(item.name);
    setEstimatedPrice(item.estimated_price);
    setProductUrl(item.product_url ?? '');
    setPriority(item.priority);
    setStatus(item.status);
    setNote(item.note ?? '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('Validasi', 'Nama barang wajib diisi.');
      return;
    }

    const rawUrl = productUrl.trim();
    if (rawUrl && !isLikelyUrl(rawUrl)) {
      Alert.alert(
        'Validasi',
        'Format link produk tidak valid. Contoh: https://tokopedia.com/...'
      );
      return;
    }
    const trimmedUrl = rawUrl ? normalizeUrl(rawUrl) : null;
    const trimmedNote = note.trim() || null;

    setSubmitting(true);
    try {
      if (editingItem) {
        const nextCooldownUntil =
          status === 'waiting'
            ? editingItem.cooldown_until &&
              new Date(editingItem.cooldown_until).getTime() > Date.now()
              ? editingItem.cooldown_until
              : new Date(Date.now() + 24 * 3_600_000).toISOString()
            : null;
        await updateWishlist(db, editingItem.id, {
          name: trimmedName,
          estimated_price: estimatedPrice,
          product_url: trimmedUrl,
          priority,
          status,
          cooldown_until: nextCooldownUntil,
          note: trimmedNote,
        });
      } else {
        const cooldownUntil =
          cooldownHours > 0
            ? new Date(Date.now() + cooldownHours * 3_600_000).toISOString()
            : null;
        await createWishlist(db, {
          name: trimmedName,
          estimated_price: estimatedPrice,
          product_url: trimmedUrl,
          priority,
          cooldown_until: cooldownUntil,
          status: cooldownHours > 0 ? 'waiting' : 'ready',
          note: trimmedNote,
        });
      }
      setModalVisible(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (item: Wishlist) => {
    Alert.alert(
      'Hapus Wishlist',
      `Yakin ingin menghapus "${item.name}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteWishlist(db, item.id);
            await loadData();
          },
        },
      ]
    );
  };

  const handleMarkPurchased = (item: Wishlist) => {
    Alert.alert(
      'Tandai Dibeli',
      `Tandai "${item.name}" sebagai sudah dibeli?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Dibeli',
          onPress: async () => {
            await updateWishlist(db, item.id, { status: 'purchased' });
            await loadData();
          },
        },
      ]
    );
  };

  const handleOpenUrl = async (url: string) => {
    const normalized = normalizeUrl(url);
    try {
      await Linking.openURL(normalized);
    } catch {
      Alert.alert('Link Tidak Valid', 'Tidak dapat membuka tautan produk ini.');
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (priorityFilter !== 'all' && item.priority !== priorityFilter) {
        return false;
      }
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [items, priorityFilter, statusFilter]);

  const activeItems = useMemo(
    () =>
      items.filter(
        (item) => item.status === 'waiting' || item.status === 'ready'
      ),
    [items]
  );
  const totalEstimated = useMemo(
    () => activeItems.reduce((sum, item) => sum + item.estimated_price, 0),
    [activeItems]
  );
  const hasActiveFilter = statusFilter !== 'all' || priorityFilter !== 'all';

  const renderItem = ({ item }: { item: Wishlist }) => {
    const priorityMeta = PRIORITY_META[item.priority];
    const statusMeta = STATUS_META[item.status];
    const countdownText =
      item.status === 'waiting'
        ? formatCountdown(item.cooldown_until, nowMs)
        : null;

    return (
      <Card style={styles.itemCard}>
        <Pressable
          onPress={() => openEditModal(item)}
          style={styles.itemHeader}
        >
          <View style={styles.itemTitleWrap}>
            <Text style={styles.itemName} numberOfLines={2}>
              {item.name}
            </Text>
            <Text style={styles.itemPrice}>
              {formatRupiah(item.estimated_price)}
            </Text>
          </View>
          <View style={styles.badgesColumn}>
            <View style={[styles.badge, { backgroundColor: statusMeta.bg }]}>
              <Text style={[styles.badgeText, { color: statusMeta.color }]}>
                {statusMeta.label}
              </Text>
            </View>
            <View style={[styles.badge, { backgroundColor: priorityMeta.bg }]}>
              <Text style={[styles.badgeText, { color: priorityMeta.color }]}>
                {priorityMeta.label}
              </Text>
            </View>
          </View>
        </Pressable>

        {countdownText ? (
          <View style={styles.countdownRow}>
            <Ionicons
              name="hourglass-outline"
              size={14}
              color={colors.warning}
            />
            <Text style={styles.countdownText}>
              Masa tunggu: {countdownText}
            </Text>
          </View>
        ) : null}

        {item.note ? (
          <Text style={styles.itemNote} numberOfLines={2}>
            {item.note}
          </Text>
        ) : null}

        <View style={styles.itemFooter}>
          <View style={styles.footerLeft}>
            {item.product_url ? (
              <Pressable
                onPress={() => void handleOpenUrl(item.product_url!)}
                style={styles.linkButton}
              >
                <Ionicons
                  name="link-outline"
                  size={14}
                  color={colors.primary}
                />
                <Text style={styles.linkText} numberOfLines={1}>
                  Buka Link
                </Text>
              </Pressable>
            ) : null}

            {item.status === 'ready' ? (
              <Pressable
                onPress={() => handleMarkPurchased(item)}
                style={styles.buyButton}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={14}
                  color="#FFFFFF"
                />
                <Text style={styles.buyButtonText}>Tandai Dibeli</Text>
              </Pressable>
            ) : item.status === 'waiting' ? (
              <View style={styles.buyButtonDisabled}>
                <Ionicons
                  name="lock-closed-outline"
                  size={13}
                  color={colors.textMuted}
                />
                <Text style={styles.buyButtonDisabledText}>Beli</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => openEditModal(item)}
              style={styles.iconAction}
              hitSlop={8}
            >
              <Ionicons
                name="create-outline"
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
            <Pressable
              onPress={() => handleDelete(item)}
              style={styles.iconAction}
              hitSlop={8}
            >
              <Ionicons
                name="trash-outline"
                size={18}
                color={colors.danger}
              />
            </Pressable>
          </View>
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      <Card style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.summaryLabel}>Estimasi Wishlist Aktif</Text>
            <Text style={styles.summaryValue}>
              {formatRupiah(totalEstimated)}
            </Text>
          </View>
          <View style={styles.summaryCountBadge}>
            <Text style={styles.summaryCountText}>
              {activeItems.length} item
            </Text>
          </View>
        </View>
      </Card>

      <View style={styles.filtersSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <FilterChip
            label="Semua Status"
            selected={statusFilter === 'all'}
            onPress={() => setStatusFilter('all')}
          />
          {STATUS_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.value}
              label={opt.label}
              selected={statusFilter === opt.value}
              onPress={() => setStatusFilter(opt.value)}
            />
          ))}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <FilterChip
            label="Semua Prioritas"
            selected={priorityFilter === 'all'}
            onPress={() => setPriorityFilter('all')}
          />
          {PRIORITY_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.value}
              label={opt.label}
              selected={priorityFilter === opt.value}
              onPress={() => setPriorityFilter(opt.value)}
            />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={
          filteredItems.length === 0 ? styles.emptyList : styles.listContent
        }
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon="gift-outline"
              title={
                items.length === 0
                  ? 'Wishlist masih kosong'
                  : 'Tidak ada wishlist cocok'
              }
              description={
                items.length === 0
                  ? 'Catat barang yang ingin dibeli beserta estimasi harga dan prioritasnya.'
                  : 'Tidak ada item yang sesuai dengan filter status atau prioritas saat ini.'
              }
              actionLabel={
                items.length === 0
                  ? 'Tambah Wishlist'
                  : hasActiveFilter
                    ? 'Reset Filter'
                    : undefined
              }
              onAction={
                items.length === 0
                  ? openCreateModal
                  : hasActiveFilter
                    ? () => {
                        setStatusFilter('all');
                        setPriorityFilter('all');
                      }
                    : undefined
              }
            />
          )
        }
      />

      <Pressable style={styles.fab} onPress={openCreateModal}>
        <Ionicons name="add" size={26} color="#FFFFFF" />
      </Pressable>

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setModalVisible(false)} hitSlop={8}>
              <Text style={styles.modalCancel}>Batal</Text>
            </Pressable>
            <Text style={styles.modalTitle}>
              {editingItem ? 'Edit Wishlist' : 'Tambah Wishlist'}
            </Text>
            <Pressable
              onPress={() => void handleSave()}
              disabled={submitting}
              hitSlop={8}
            >
              <Text
                style={[
                  styles.modalSave,
                  submitting && styles.modalSaveDisabled,
                ]}
              >
                Simpan
              </Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.modalBody}
            contentContainerStyle={styles.modalBodyContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.fieldLabel}>Nama Barang *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Contoh: Mechanical Keyboard"
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.fieldLabel}>Estimasi Harga</Text>
            <RupiahInput
              value={estimatedPrice}
              onChangeValue={setEstimatedPrice}
              placeholder="0"
            />

            <Text style={styles.fieldLabel}>Link Produk (opsional)</Text>
            <TextInput
              style={styles.input}
              value={productUrl}
              onChangeText={setProductUrl}
              placeholder="https://..."
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="url"
            />

            <Text style={styles.fieldLabel}>Prioritas</Text>
            <View style={styles.chipGroup}>
              {PRIORITY_OPTIONS.map((opt) => (
                <FilterChip
                  key={opt.value}
                  label={opt.label}
                  selected={priority === opt.value}
                  onPress={() => setPriority(opt.value)}
                />
              ))}
            </View>

            {editingItem ? (
              <>
                <Text style={styles.fieldLabel}>Status</Text>
                <View style={styles.chipGroup}>
                  {STATUS_OPTIONS.map((opt) => (
                    <FilterChip
                      key={opt.value}
                      label={opt.label}
                      selected={status === opt.value}
                      onPress={() => setStatus(opt.value)}
                    />
                  ))}
                </View>
              </>
            ) : (
              <>
                <Text style={styles.fieldLabel}>
                  Masa Tunggu (Impulsive Cooler)
                </Text>
                <View style={styles.chipGroup}>
                  {COOLDOWN_OPTIONS.map((opt) => (
                    <FilterChip
                      key={opt.value}
                      label={opt.label}
                      selected={cooldownHours === opt.value}
                      onPress={() => setCooldownHours(opt.value)}
                    />
                  ))}
                </View>
              </>
            )}

            <Text style={styles.fieldLabel}>Catatan / Alasan Beli</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={note}
              onChangeText={setNote}
              placeholder="Kenapa ingin membeli barang ini?"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </ScrollView>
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
  summaryCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  summaryCountBadge: {
    backgroundColor: `${colors.primary}15`,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  summaryCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  filtersSection: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  filterRow: {
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: 96,
    gap: spacing.sm,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: 80,
  },
  itemCard: {
    gap: spacing.xs,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  itemTitleWrap: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  badgesColumn: {
    alignItems: 'flex-end',
    gap: 4,
  },
  badge: {
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  countdownText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.warning,
  },
  itemNote: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  buyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  buyButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  buyButtonDisabled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  buyButtonDisabledText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconAction: {
    padding: 2,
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
  modalContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  modalCancel: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalSave: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  modalSaveDisabled: {
    opacity: 0.5,
  },
  modalBody: {
    flex: 1,
  },
  modalBodyContent: {
    padding: spacing.md,
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 15,
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 88,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
