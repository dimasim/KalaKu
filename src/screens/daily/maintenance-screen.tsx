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
  type BadgeVariant,
  Card,
  DatePickerInput,
  EmptyState,
  FilterChip,
  ModalForm,
  RupiahInput,
} from '@/components';
import {
  createMaintenanceItem,
  deleteMaintenanceItem,
  deleteMaintenanceLog,
  listMaintenanceItems,
  listMaintenanceLogs,
  recordMaintenanceService,
  updateCurrentKm,
  updateMaintenanceItem,
} from '@/db/repositories/maintenance-repository';
import {
  attachMaintenanceStatus,
  formatKm,
} from '@/services/maintenance-service';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  MaintenanceCategory,
  MaintenanceItemWithStatus,
  MaintenanceLog,
  MaintenanceStatus,
} from '@/types/maintenance';
import { formatRupiah } from '@/utils/currency';
import {
  formatDisplayDate,
  isValidISODate,
  todayISODate,
} from '@/utils/date';

type CategoryFilter = 'all' | MaintenanceCategory;

const CATEGORY_OPTIONS: {
  value: MaintenanceCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'vehicle', label: 'Kendaraan', icon: 'bicycle-outline' },
  { value: 'home', label: 'Rumah', icon: 'home-outline' },
  { value: 'electronics', label: 'Elektronik', icon: 'hardware-chip-outline' },
  { value: 'other', label: 'Lainnya', icon: 'construct-outline' },
];

const CATEGORY_FILTERS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'vehicle', label: 'Kendaraan' },
  { value: 'home', label: 'Rumah' },
  { value: 'electronics', label: 'Elektronik' },
  { value: 'other', label: 'Lainnya' },
];

const STATUS_BADGE_VARIANT: Record<MaintenanceStatus, BadgeVariant> = {
  safe: 'success',
  soon: 'warning',
  due: 'danger',
};

const STATUS_BAR_COLOR: Record<MaintenanceStatus, string> = {
  safe: colors.success,
  soon: colors.warning,
  due: colors.danger,
};

function parseOptionalInt(text: string): number | null {
  const digits = text.replace(/[^\d]/g, '');
  if (!digits) return null;
  const parsed = Number.parseInt(digits, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function getCategoryMeta(category: MaintenanceCategory) {
  return (
    CATEGORY_OPTIONS.find((opt) => opt.value === category) ?? CATEGORY_OPTIONS[3]
  );
}

export function MaintenanceScreen() {
  const db = useSQLiteContext();
  const [items, setItems] = useState<MaintenanceItemWithStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  // Create/Edit item modal state
  const [itemModalVisible, setItemModalVisible] = useState(false);
  const [editingItem, setEditingItem] =
    useState<MaintenanceItemWithStatus | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MaintenanceCategory>('vehicle');
  const [currentKmText, setCurrentKmText] = useState('');
  const [lastServiceKmText, setLastServiceKmText] = useState('');
  const [intervalKmText, setIntervalKmText] = useState('');
  const [lastServiceDate, setLastServiceDate] = useState('');
  const [intervalDaysText, setIntervalDaysText] = useState('');
  const [note, setNote] = useState('');

  // Quick KM update modal state
  const [kmModalVisible, setKmModalVisible] = useState(false);
  const [kmTargetItem, setKmTargetItem] =
    useState<MaintenanceItemWithStatus | null>(null);
  const [quickKmText, setQuickKmText] = useState('');

  // Record service modal state
  const [serviceModalVisible, setServiceModalVisible] = useState(false);
  const [serviceTargetItem, setServiceTargetItem] =
    useState<MaintenanceItemWithStatus | null>(null);
  const [serviceDate, setServiceDate] = useState(todayISODate());
  const [serviceKmText, setServiceKmText] = useState('');
  const [serviceCost, setServiceCost] = useState(0);
  const [serviceNote, setServiceNote] = useState('');

  // Service history modal state
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [historyItem, setHistoryItem] =
    useState<MaintenanceItemWithStatus | null>(null);
  const [historyLogs, setHistoryLogs] = useState<MaintenanceLog[]>([]);

  const loadItems = useCallback(async () => {
    try {
      const raw = await listMaintenanceItems(db);
      setItems(attachMaintenanceStatus(raw));
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void loadItems();
    }, [loadItems])
  );

  const displayedItems =
    categoryFilter === 'all'
      ? items
      : items.filter((item) => item.category === categoryFilter);

  const dueCount = items.filter((i) => i.statusInfo.status === 'due').length;
  const soonCount = items.filter((i) => i.statusInfo.status === 'soon').length;
  const safeCount = items.filter((i) => i.statusInfo.status === 'safe').length;

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setCategory('vehicle');
    setCurrentKmText('');
    setLastServiceKmText('');
    setIntervalKmText('2000');
    setLastServiceDate(todayISODate());
    setIntervalDaysText('60');
    setNote('');
    setItemModalVisible(true);
  };

  const openEditModal = (item: MaintenanceItemWithStatus) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setCurrentKmText(item.current_km !== null ? String(item.current_km) : '');
    setLastServiceKmText(
      item.last_service_km !== null ? String(item.last_service_km) : ''
    );
    setIntervalKmText(
      item.interval_km !== null ? String(item.interval_km) : ''
    );
    setLastServiceDate(item.last_service_date ?? '');
    setIntervalDaysText(
      item.interval_days !== null ? String(item.interval_days) : ''
    );
    setNote(item.note ?? '');
    setItemModalVisible(true);
  };

  const handleSaveItem = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('Validasi', 'Nama barang/kendaraan tidak boleh kosong.');
      return;
    }

    const currentKm = parseOptionalInt(currentKmText);
    const lastServiceKm = parseOptionalInt(lastServiceKmText);
    const intervalKm = parseOptionalInt(intervalKmText);
    const intervalDays = parseOptionalInt(intervalDaysText);

    if (intervalKm !== null && intervalKm <= 0) {
      Alert.alert('Validasi', 'Interval KM harus lebih dari 0.');
      return;
    }
    if (intervalDays !== null && intervalDays <= 0) {
      Alert.alert('Validasi', 'Interval hari harus lebih dari 0.');
      return;
    }
    if (
      currentKm !== null &&
      lastServiceKm !== null &&
      currentKm < lastServiceKm
    ) {
      Alert.alert(
        'Validasi',
        'Odometer saat ini tidak boleh lebih kecil dari KM servis terakhir.'
      );
      return;
    }
    if (lastServiceDate && !isValidISODate(lastServiceDate)) {
      Alert.alert('Validasi', 'Tanggal servis terakhir tidak valid.');
      return;
    }

    const payload = {
      name: trimmedName,
      category,
      current_km: currentKm,
      last_service_km: lastServiceKm,
      interval_km: intervalKm,
      last_service_date: lastServiceDate || null,
      interval_days: intervalDays,
      note: note.trim() || null,
    };

    setSubmitting(true);
    try {
      if (editingItem) {
        await updateMaintenanceItem(db, editingItem.id, payload);
      } else {
        await createMaintenanceItem(db, payload);
      }

      setItemModalVisible(false);
      await loadItems();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItem = (item: MaintenanceItemWithStatus) => {
    Alert.alert(
      'Hapus Item Perawatan',
      `Hapus "${item.name}" beserta seluruh riwayat servisnya?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteMaintenanceItem(db, item.id);
            await loadItems();
          },
        },
      ]
    );
  };

  const openQuickKmModal = (item: MaintenanceItemWithStatus) => {
    setKmTargetItem(item);
    setQuickKmText(item.current_km !== null ? String(item.current_km) : '');
    setKmModalVisible(true);
  };

  const handleSaveQuickKm = async () => {
    if (!kmTargetItem) return;
    const parsed = parseOptionalInt(quickKmText);
    if (parsed === null) {
      Alert.alert('Validasi', 'Masukkan angka odometer KM yang valid.');
      return;
    }
    if (
      kmTargetItem.last_service_km !== null &&
      parsed < kmTargetItem.last_service_km
    ) {
      Alert.alert(
        'Validasi',
        `Odometer saat ini tidak boleh lebih kecil dari KM servis terakhir (${formatKm(kmTargetItem.last_service_km)}).`
      );
      return;
    }
    setSubmitting(true);
    try {
      await updateCurrentKm(db, kmTargetItem.id, parsed);
      setKmModalVisible(false);
      await loadItems();
    } finally {
      setSubmitting(false);
    }
  };

  const openRecordServiceModal = (item: MaintenanceItemWithStatus) => {
    setServiceTargetItem(item);
    setServiceDate(todayISODate());
    setServiceKmText(
      item.current_km !== null ? String(item.current_km) : ''
    );
    setServiceCost(0);
    setServiceNote('');
    setServiceModalVisible(true);
  };

  const handleSaveService = async () => {
    if (!serviceTargetItem) return;
    if (!serviceDate || !isValidISODate(serviceDate)) {
      Alert.alert('Validasi', 'Tanggal servis harus diisi dengan benar.');
      return;
    }
    const odometerKm = parseOptionalInt(serviceKmText);
    if (
      odometerKm !== null &&
      serviceTargetItem.last_service_km !== null &&
      odometerKm < serviceTargetItem.last_service_km
    ) {
      Alert.alert(
        'Validasi',
        `Odometer saat servis tidak boleh lebih kecil dari KM servis sebelumnya (${formatKm(serviceTargetItem.last_service_km)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      await recordMaintenanceService(db, {
        item_id: serviceTargetItem.id,
        service_date: serviceDate,
        odometer_km: odometerKm,
        cost: serviceCost > 0 ? serviceCost : null,
        note: serviceNote.trim() || null,
      });

      setServiceModalVisible(false);
      await loadItems();
    } finally {
      setSubmitting(false);
    }
  };

  const openHistoryModal = async (item: MaintenanceItemWithStatus) => {
    setHistoryItem(item);
    const logs = await listMaintenanceLogs(db, item.id);
    setHistoryLogs(logs);
    setHistoryModalVisible(true);
  };

  const handleDeleteLog = (log: MaintenanceLog) => {
    if (!historyItem) return;
    Alert.alert(
      'Hapus Riwayat Servis',
      `Hapus catatan servis tanggal ${formatDisplayDate(log.service_date)}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteMaintenanceLog(db, log.id);
            const logs = await listMaintenanceLogs(db, historyItem.id);
            setHistoryLogs(logs);
            await loadItems();
          },
        },
      ]
    );
  };

  const totalHistoryCost = historyLogs.reduce(
    (sum, log) => sum + (log.cost ?? 0),
    0
  );

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View>
              <Text style={styles.summaryTitle}>Servis & Perawatan</Text>
              <Text style={styles.summarySubtitle}>
                {items.length} item dipantau
              </Text>
            </View>
            <Pressable style={styles.addButton} onPress={openCreateModal}>
              <Ionicons name="add" size={18} color={colors.white} />
              <Text style={styles.addButtonText}>Tambah</Text>
            </Pressable>
          </View>

          <View style={styles.statusSummaryRow}>
            <View style={[styles.statusStatBox, styles.statusDueBox]}>
              <Text style={[styles.statusStatValue, { color: colors.danger }]}>
                {dueCount}
              </Text>
              <Text style={styles.statusStatLabel}>Waktunya</Text>
            </View>
            <View style={[styles.statusStatBox, styles.statusSoonBox]}>
              <Text style={[styles.statusStatValue, { color: colors.warning }]}>
                {soonCount}
              </Text>
              <Text style={styles.statusStatLabel}>Segera</Text>
            </View>
            <View style={[styles.statusStatBox, styles.statusSafeBox]}>
              <Text style={[styles.statusStatValue, { color: colors.success }]}>
                {safeCount}
              </Text>
              <Text style={styles.statusStatLabel}>Aman</Text>
            </View>
          </View>
        </Card>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORY_FILTERS.map((opt) => (
            <FilterChip
              key={opt.value}
              label={opt.label}
              selected={categoryFilter === opt.value}
              onPress={() => setCategoryFilter(opt.value)}
            />
          ))}
        </ScrollView>

        {loading ? null : displayedItems.length === 0 ? (
          <EmptyState
            icon="construct-outline"
            title={
              items.length === 0
                ? 'Belum ada item perawatan'
                : 'Tidak ada item di kategori ini'
            }
            description={
              items.length === 0
                ? 'Tambahkan motor, mobil, AC, atau perangkat lain untuk memantau jadwal ganti oli dan servis berkala.'
                : 'Coba pilih kategori lain atau tampilkan semua item perawatan.'
            }
            actionLabel={
              items.length === 0 ? 'Tambah Item' : 'Tampilkan Semua'
            }
            onAction={
              items.length === 0
                ? openCreateModal
                : () => setCategoryFilter('all')
            }
          />
        ) : (
          <View style={styles.list}>
            {displayedItems.map((item) => {
              const catMeta = getCategoryMeta(item.category);
              const { statusInfo } = item;
              const barColor = STATUS_BAR_COLOR[statusInfo.status];

              return (
                <Card key={item.id} style={styles.itemCard}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemTitleRow}>
                      <View style={styles.categoryIconBox}>
                        <Ionicons
                          name={catMeta.icon}
                          size={18}
                          color={colors.primary}
                        />
                      </View>
                      <View style={styles.itemTitleInfo}>
                        <Text style={styles.itemName}>{item.name}</Text>
                        <Text style={styles.itemCategory}>{catMeta.label}</Text>
                      </View>
                    </View>

                    <View style={styles.headerActions}>
                      <Pressable
                        onPress={() => openEditModal(item)}
                        hitSlop={8}
                        style={styles.iconAction}
                      >
                        <Ionicons
                          name="create-outline"
                          size={18}
                          color={colors.textSecondary}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => handleDeleteItem(item)}
                        hitSlop={8}
                        style={styles.iconAction}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={18}
                          color={colors.danger}
                        />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.statusRow}>
                    <Badge
                      label={statusInfo.label}
                      variant={STATUS_BADGE_VARIANT[statusInfo.status]}
                    />
                    <Text style={styles.summaryText}>
                      {statusInfo.summaryText}
                    </Text>
                  </View>

                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.round(statusInfo.progressRatio * 100)}%`,
                          backgroundColor: barColor,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.metaGrid}>
                    {item.current_km !== null ? (
                      <Text style={styles.metaText}>
                        Odometer: {formatKm(item.current_km)}
                      </Text>
                    ) : null}
                    {item.last_service_km !== null ? (
                      <Text style={styles.metaText}>
                        Servis terakhir: {formatKm(item.last_service_km)}
                      </Text>
                    ) : null}
                    {item.last_service_date ? (
                      <Text style={styles.metaText}>
                        Tgl terakhir: {formatDisplayDate(item.last_service_date)}
                      </Text>
                    ) : null}
                    {statusInfo.nextServiceKm !== null ? (
                      <Text style={styles.metaText}>
                        Target berikutnya: {formatKm(statusInfo.nextServiceKm)}
                      </Text>
                    ) : null}
                    {statusInfo.nextServiceDate !== null ? (
                      <Text style={styles.metaText}>
                        Target tgl: {formatDisplayDate(statusInfo.nextServiceDate)}
                      </Text>
                    ) : null}
                  </View>

                  {item.note ? (
                    <Text style={styles.noteText}>{item.note}</Text>
                  ) : null}

                  <View style={styles.actionRow}>
                    <Pressable
                      style={[styles.actionBtn, styles.actionBtnSecondary]}
                      onPress={() => openQuickKmModal(item)}
                    >
                      <Ionicons
                        name="speedometer-outline"
                        size={15}
                        color={colors.primary}
                      />
                      <Text style={styles.actionBtnSecondaryText}>
                        Update KM
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[styles.actionBtn, styles.actionBtnPrimary]}
                      onPress={() => openRecordServiceModal(item)}
                    >
                      <Ionicons
                        name="checkmark-done-outline"
                        size={15}
                        color={colors.white}
                      />
                      <Text style={styles.actionBtnPrimaryText}>
                        Catat Servis
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[styles.actionBtn, styles.actionBtnGhost]}
                      onPress={() => openHistoryModal(item)}
                    >
                      <Ionicons
                        name="time-outline"
                        size={15}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.actionBtnGhostText}>Riwayat</Text>
                    </Pressable>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modal Tambah / Edit Item */}
      <ModalForm
        visible={itemModalVisible}
        title={editingItem ? 'Edit Item Perawatan' : 'Tambah Item Perawatan'}
        onClose={() => setItemModalVisible(false)}
        onSubmit={handleSaveItem}
        submitLabel={
          submitting ? 'Menyimpan...' : editingItem ? 'Simpan' : 'Tambah'
        }
        submitDisabled={submitting}
      >
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Nama Item / Kendaraan *</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Contoh: Motor Vario - Oli Mesin"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Kategori</Text>
          <View style={styles.chipGroup}>
            {CATEGORY_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.value}
                label={opt.label}
                selected={category === opt.value}
                onPress={() => setCategory(opt.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.twoColRow}>
          <View style={[styles.fieldGroup, styles.halfCol]}>
            <Text style={styles.fieldLabel}>Odometer Saat Ini (KM)</Text>
            <TextInput
              style={styles.input}
              value={currentKmText}
              onChangeText={setCurrentKmText}
              placeholder="Contoh: 15400"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
            />
          </View>

          <View style={[styles.fieldGroup, styles.halfCol]}>
            <Text style={styles.fieldLabel}>KM Servis Terakhir</Text>
            <TextInput
              style={styles.input}
              value={lastServiceKmText}
              onChangeText={setLastServiceKmText}
              placeholder="Contoh: 14000"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
            />
          </View>
        </View>

        <View style={styles.twoColRow}>
          <View style={[styles.fieldGroup, styles.halfCol]}>
            <Text style={styles.fieldLabel}>Interval KM</Text>
            <TextInput
              style={styles.input}
              value={intervalKmText}
              onChangeText={setIntervalKmText}
              placeholder="Contoh: 2000"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
            />
          </View>

          <View style={[styles.fieldGroup, styles.halfCol]}>
            <Text style={styles.fieldLabel}>Interval Hari</Text>
            <TextInput
              style={styles.input}
              value={intervalDaysText}
              onChangeText={setIntervalDaysText}
              placeholder="Contoh: 60"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
            />
          </View>
        </View>

        <DatePickerInput
          label="Tanggal Servis Terakhir"
          value={lastServiceDate}
          onChange={setLastServiceDate}
          optional
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Catatan (Opsional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={note}
            onChangeText={setNote}
            placeholder="Merek oli, bengkel langganan, ukuran part..."
            placeholderTextColor={colors.textMuted}
            multiline
          />
        </View>
      </ModalForm>

      {/* Modal Update KM Cepat */}
      <ModalForm
        visible={kmModalVisible}
        title="Update Odometer (KM)"
        onClose={() => setKmModalVisible(false)}
        onSubmit={handleSaveQuickKm}
        submitLabel={submitting ? 'Menyimpan...' : 'Simpan KM'}
        submitDisabled={submitting}
      >
        {kmTargetItem ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.modalItemTitle}>{kmTargetItem.name}</Text>
            {kmTargetItem.last_service_km !== null ? (
              <Text style={styles.modalHelperText}>
                Servis terakhir: {formatKm(kmTargetItem.last_service_km)}
              </Text>
            ) : null}
            <Text style={[styles.fieldLabel, { marginTop: spacing.sm }]}>
              Odometer Saat Ini (KM) *
            </Text>
            <TextInput
              style={styles.input}
              value={quickKmText}
              onChangeText={setQuickKmText}
              placeholder="Masukkan KM terbaru"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              autoFocus
            />
          </View>
        ) : null}
      </ModalForm>

      {/* Modal Catat Servis */}
      <ModalForm
        visible={serviceModalVisible}
        title="Catat Servis / Ganti Oli"
        onClose={() => setServiceModalVisible(false)}
        onSubmit={handleSaveService}
        submitLabel={submitting ? 'Menyimpan...' : 'Simpan Servis'}
        submitDisabled={submitting}
      >
        {serviceTargetItem ? (
          <View style={styles.modalFormBody}>
            <Text style={styles.modalItemTitle}>{serviceTargetItem.name}</Text>

            <DatePickerInput
              label="Tanggal Servis *"
              value={serviceDate}
              onChange={setServiceDate}
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Odometer Saat Servis (KM)</Text>
              <TextInput
                style={styles.input}
                value={serviceKmText}
                onChangeText={setServiceKmText}
                placeholder="Contoh: 16000"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
              />
            </View>

            <RupiahInput
              label="Biaya Servis (Opsional)"
              value={serviceCost}
              onChangeValue={setServiceCost}
              placeholder="0"
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Catatan Servis (Opsional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={serviceNote}
                onChangeText={setServiceNote}
                placeholder="Contoh: Ganti oli MPX2 + cek kampas rem"
                placeholderTextColor={colors.textMuted}
                multiline
              />
            </View>
          </View>
        ) : null}
      </ModalForm>

      {/* Modal Riwayat Servis */}
      <ModalForm
        visible={historyModalVisible}
        title={historyItem ? `Riwayat: ${historyItem.name}` : 'Riwayat Servis'}
        onClose={() => setHistoryModalVisible(false)}
      >
        <View style={styles.historyContainer}>
          <View style={styles.historySummaryBar}>
            <Text style={styles.historySummaryText}>
              Total {historyLogs.length} servis
            </Text>
            <Text style={styles.historyTotalCost}>
              Total biaya: {formatRupiah(totalHistoryCost)}
            </Text>
          </View>

          {historyLogs.length === 0 ? (
            <EmptyState
              icon="time-outline"
              title="Belum ada riwayat servis"
              description="Gunakan tombol Catat Servis untuk mencatat servis pertama dan mereset jadwal berikutnya."
            />
          ) : (
            historyLogs.map((log) => (
              <View key={log.id} style={styles.logItem}>
                <View style={styles.logTopRow}>
                  <Text style={styles.logDate}>{formatDisplayDate(log.service_date)}</Text>
                  <View style={styles.logRightRow}>
                    {log.cost !== null && log.cost > 0 ? (
                      <Text style={styles.logCost}>
                        {formatRupiah(log.cost)}
                      </Text>
                    ) : null}
                    <Pressable
                      onPress={() => handleDeleteLog(log)}
                      hitSlop={8}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={colors.danger}
                      />
                    </Pressable>
                  </View>
                </View>

                {log.odometer_km !== null ? (
                  <Text style={styles.logKm}>
                    Odometer: {formatKm(log.odometer_km)}
                  </Text>
                ) : null}

                {log.note ? (
                  <Text style={styles.logNote}>{log.note}</Text>
                ) : null}
              </View>
            ))
          )}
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
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  summaryCard: {
    gap: spacing.md,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  summaryTitle: {
    ...typography.title,
  },
  summarySubtitle: {
    ...typography.body,
    color: colors.textMuted,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  addButtonText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '600',
  },
  statusSummaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statusStatBox: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  statusDueBox: {
    backgroundColor: colors.dangerSoft,
  },
  statusSoonBox: {
    backgroundColor: colors.warningSoft,
  },
  statusSafeBox: {
    backgroundColor: colors.successSoft,
  },
  statusStatValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  statusStatLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  filterRow: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  list: {
    gap: spacing.md,
  },
  itemCard: {
    gap: spacing.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  categoryIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitleInfo: {
    flex: 1,
  },
  itemName: {
    ...typography.subtitle,
  },
  itemCategory: {
    ...typography.caption,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconAction: {
    padding: spacing.xs,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryText: {
    ...typography.caption,
    color: colors.textSecondary,
    flexShrink: 1,
    textAlign: 'right',
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  metaText: {
    fontSize: 12,
    color: colors.textSecondary,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  noteText: {
    ...typography.body,
    fontSize: 13,
    color: colors.textMuted,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  actionBtnSecondary: {
    backgroundColor: colors.primarySoft,
  },
  actionBtnSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  actionBtnPrimary: {
    backgroundColor: colors.primary,
  },
  actionBtnPrimaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.white,
  },
  actionBtnGhost: {
    backgroundColor: colors.surfaceMuted,
  },
  actionBtnGhostText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  halfCol: {
    flex: 1,
  },
  modalItemTitle: {
    ...typography.subtitle,
  },
  modalHelperText: {
    ...typography.body,
    color: colors.textMuted,
  },
  modalFormBody: {
    gap: spacing.md,
  },
  historyContainer: {
    gap: spacing.md,
  },
  historySummaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  historySummaryText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  historyTotalCost: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  logItem: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  logTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logDate: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  logRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logCost: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  logKm: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  logNote: {
    ...typography.body,
    fontSize: 13,
  },
});
