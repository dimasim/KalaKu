import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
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
} from '@/components';
import {
  createJob,
  deleteJob,
  listJobs,
  updateJob,
  updateJobStatus,
} from '@/db/repositories/job-repository';
import { colors, radius, spacing, typography } from '@/theme';
import type { Job, JobStatus, JobWorkMode } from '@/types/job';
import {
  formatDisplayDate,
  isLikelyUrl,
  isValidISODate,
  normalizeUrl,
} from '@/utils';

const STATUS_OPTIONS: { value: JobStatus; label: string; variant: BadgeVariant }[] = [
  { value: 'saved', label: 'Saved', variant: 'neutral' },
  { value: 'applied', label: 'Applied', variant: 'primary' },
  { value: 'hr_interview', label: 'HR Interview', variant: 'warning' },
  { value: 'technical_test', label: 'Tech Test', variant: 'warning' },
  { value: 'user_interview', label: 'User Interview', variant: 'warning' },
  { value: 'offering', label: 'Offering', variant: 'success' },
  { value: 'rejected', label: 'Rejected', variant: 'danger' },
];

const WORK_MODE_OPTIONS: { value: JobWorkMode; label: string }[] = [
  { value: 'onsite', label: 'Onsite' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'remote', label: 'Remote' },
];

function getStatusMeta(status: JobStatus): { label: string; variant: BadgeVariant } {
  return (
    STATUS_OPTIONS.find((item) => item.value === status) ?? {
      label: status,
      variant: 'neutral',
    }
  );
}

function getWorkModeLabel(mode: JobWorkMode): string {
  return WORK_MODE_OPTIONS.find((item) => item.value === mode)?.label ?? mode;
}

export function JobsScreen() {
  const db = useSQLiteContext();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Form modal state
  const [formVisible, setFormVisible] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [company, setCompany] = useState('');
  const [position, setPosition] = useState('');
  const [platformUrl, setPlatformUrl] = useState('');
  const [workMode, setWorkMode] = useState<JobWorkMode>('onsite');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<JobStatus>('saved');
  const [appliedDate, setAppliedDate] = useState('');
  const [hrContact, setHrContact] = useState('');

  // Quick status modal state
  const [statusModalJob, setStatusModalJob] = useState<Job | null>(null);

  const loadJobs = useCallback(async () => {
    try {
      const data = await listJobs(db, {
        status: statusFilter,
        search: searchQuery,
      });
      setJobs(data);
    } catch (error) {
      Alert.alert(
        'Gagal memuat data',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat membaca daftar lamaran.'
      );
    } finally {
      setLoading(false);
    }
  }, [db, statusFilter, searchQuery]);

  useFocusEffect(
    useCallback(() => {
      void loadJobs();
    }, [loadJobs])
  );

  const openCreateModal = () => {
    setEditingJob(null);
    setCompany('');
    setPosition('');
    setPlatformUrl('');
    setWorkMode('onsite');
    setLocation('');
    setStatus('saved');
    setAppliedDate('');
    setHrContact('');
    setFormVisible(true);
  };

  const openEditModal = (job: Job) => {
    setEditingJob(job);
    setCompany(job.company);
    setPosition(job.position);
    setPlatformUrl(job.platform_url ?? '');
    setWorkMode(job.work_mode);
    setLocation(job.location ?? '');
    setStatus(job.status);
    setAppliedDate(job.applied_date ?? '');
    setHrContact(job.hr_contact ?? '');
    setFormVisible(true);
  };

  const handleSave = async () => {
    if (!company.trim()) {
      Alert.alert('Validasi', 'Nama perusahaan wajib diisi.');
      return;
    }
    if (!position.trim()) {
      Alert.alert('Validasi', 'Posisi yang dilamar wajib diisi.');
      return;
    }

    const rawUrl = platformUrl.trim();
    if (rawUrl && !isLikelyUrl(rawUrl)) {
      Alert.alert(
        'Validasi',
        'Format link loker tidak valid. Contoh: https://linkedin.com/jobs/...'
      );
      return;
    }
    const normalizedUrl = rawUrl ? normalizeUrl(rawUrl) : null;
    if (appliedDate && !isValidISODate(appliedDate)) {
      Alert.alert('Validasi', 'Tanggal apply tidak valid.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingJob) {
        await updateJob(db, editingJob.id, {
          company,
          position,
          platform_url: normalizedUrl,
          work_mode: workMode,
          location: location || null,
          status,
          applied_date: appliedDate || null,
          hr_contact: hrContact || null,
        });
      } else {
        await createJob(db, {
          company,
          position,
          platform_url: normalizedUrl,
          work_mode: workMode,
          location: location || null,
          status,
          applied_date: appliedDate || null,
          hr_contact: hrContact || null,
        });
      }
      setFormVisible(false);
      await loadJobs();
    } catch (error) {
      Alert.alert(
        'Gagal menyimpan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan lamaran.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (job: Job, nextStatus: JobStatus) => {
    try {
      await updateJobStatus(db, job.id, nextStatus);
      setStatusModalJob(null);
      await loadJobs();
    } catch (error) {
      Alert.alert(
        'Gagal ubah status',
        error instanceof Error ? error.message : 'Tidak dapat memperbarui status lamaran.'
      );
    }
  };

  const handleDelete = (job: Job) => {
    Alert.alert(
      'Hapus Lamaran',
      `Hapus lamaran ${job.position} di ${job.company}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteJob(db, job.id);
              await loadJobs();
            } catch (error) {
              Alert.alert(
                'Gagal menghapus',
                error instanceof Error ? error.message : 'Tidak dapat menghapus lamaran.'
              );
            }
          },
        },
      ]
    );
  };

  const handleOpenLink = async (url: string) => {
    const normalized = normalizeUrl(url);
    try {
      await Linking.openURL(normalized);
    } catch {
      Alert.alert('Link tidak valid', 'Tidak dapat membuka URL loker tersebut.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Search & Add Header */}
      <View style={styles.header}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari perusahaan atau posisi..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable style={styles.addButton} onPress={openCreateModal}>
          <Ionicons name="add" size={22} color={colors.white} />
        </Pressable>
      </View>

      {/* Status Filter Chips */}
      <View style={styles.filterWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContent}>
          <FilterChip
            label="Semua"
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
      </View>

      {/* Job List */}
      <ScrollView
        style={styles.list}
        contentContainerStyle={jobs.length === 0 ? styles.emptyContainer : styles.listContent}>
        {loading ? null : jobs.length === 0 ? (
          <EmptyState
            icon="briefcase-outline"
            title={
              searchQuery.trim() || statusFilter !== 'all'
                ? 'Tidak ada lamaran cocok'
                : 'Belum ada lamaran'
            }
            description={
              searchQuery.trim() || statusFilter !== 'all'
                ? 'Coba ubah kata kunci pencarian atau filter status.'
                : 'Catat lowongan yang kamu simpan atau lamar agar progresnya mudah dipantau.'
            }
            actionLabel={
              searchQuery.trim() || statusFilter !== 'all'
                ? 'Reset Filter'
                : 'Tambah Lamaran'
            }
            onAction={
              searchQuery.trim() || statusFilter !== 'all'
                ? () => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }
                : openCreateModal
            }
          />
        ) : (
          jobs.map((job) => {
            const statusMeta = getStatusMeta(job.status);
            return (
              <Card key={job.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.cardTitleGroup}>
                    <Text style={styles.positionText}>{job.position}</Text>
                    <Text style={styles.companyText}>{job.company}</Text>
                  </View>
                  <Pressable onPress={() => setStatusModalJob(job)}>
                    <Badge label={statusMeta.label} variant={statusMeta.variant} />
                  </Pressable>
                </View>

                <View style={styles.metaRow}>
                  <Badge label={getWorkModeLabel(job.work_mode)} variant="neutral" />
                  {job.location ? (
                    <View style={styles.metaItem}>
                      <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                      <Text style={styles.metaText}>{job.location}</Text>
                    </View>
                  ) : null}
                  {job.applied_date ? (
                    <View style={styles.metaItem}>
                      <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                      <Text style={styles.metaText}>{formatDisplayDate(job.applied_date)}</Text>
                    </View>
                  ) : null}
                </View>

                {job.hr_contact ? (
                  <Text style={styles.notesText} numberOfLines={2}>
                    {job.hr_contact}
                  </Text>
                ) : null}

                <View style={styles.cardActions}>
                  <View style={styles.leftActions}>
                    <Pressable
                      style={styles.actionBtn}
                      onPress={() => setStatusModalJob(job)}>
                      <Ionicons name="swap-horizontal-outline" size={16} color={colors.primary} />
                      <Text style={styles.actionText}>Ubah Status</Text>
                    </Pressable>
                    {job.platform_url ? (
                      <Pressable
                        style={styles.actionBtn}
                        onPress={() => void handleOpenLink(job.platform_url!)}>
                        <Ionicons name="open-outline" size={16} color={colors.primary} />
                        <Text style={styles.actionText}>Link</Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <View style={styles.rightActions}>
                    <Pressable style={styles.iconBtn} onPress={() => openEditModal(job)}>
                      <Ionicons name="create-outline" size={18} color={colors.textSecondary} />
                    </Pressable>
                    <Pressable style={styles.iconBtn} onPress={() => handleDelete(job)}>
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Create / Edit Modal */}
      <ModalForm
        visible={formVisible}
        title={editingJob ? 'Edit Lamaran' : 'Tambah Lamaran'}
        onClose={() => setFormVisible(false)}
        onSubmit={handleSave}
        submitLabel={editingJob ? 'Simpan' : 'Tambah'}
        submitDisabled={submitting}>
        <View style={styles.field}>
          <Text style={styles.label}>Nama Perusahaan *</Text>
          <TextInput
            value={company}
            onChangeText={setCompany}
            placeholder="Contoh: PT Teknologi Nusantara"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Posisi *</Text>
          <TextInput
            value={position}
            onChangeText={setPosition}
            placeholder="Contoh: React Native Developer"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Sistem Kerja</Text>
          <View style={styles.chipGroup}>
            {WORK_MODE_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.value}
                label={opt.label}
                selected={workMode === opt.value}
                onPress={() => setWorkMode(opt.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Lokasi</Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="Contoh: Jakarta Selatan"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Status Lamaran</Text>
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
        </View>

        <DatePickerInput
          label="Tanggal Apply"
          value={appliedDate}
          onChange={setAppliedDate}
          placeholder="Pilih tanggal apply (opsional)"
          optional
        />

        <View style={styles.field}>
          <Text style={styles.label}>Platform / Link Loker</Text>
          <TextInput
            value={platformUrl}
            onChangeText={setPlatformUrl}
            placeholder="https://linkedin.com/jobs/..."
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            keyboardType="url"
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Kontak HR / Catatan</Text>
          <TextInput
            value={hrContact}
            onChangeText={setHrContact}
            placeholder="Nama HR, email, atau catatan interview..."
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={3}
            style={[styles.input, styles.textArea]}
          />
        </View>
      </ModalForm>

      {/* Quick Status Change Modal */}
      <ModalForm
        visible={statusModalJob !== null}
        title="Ubah Status Lamaran"
        onClose={() => setStatusModalJob(null)}>
        {statusModalJob ? (
          <View style={styles.statusModalBody}>
            <Text style={styles.statusModalSubtitle}>
              {statusModalJob.position} — {statusModalJob.company}
            </Text>
            <View style={styles.chipGroup}>
              {STATUS_OPTIONS.map((opt) => (
                <FilterChip
                  key={opt.value}
                  label={opt.label}
                  selected={statusModalJob.status === opt.value}
                  onPress={() => void handleQuickStatusChange(statusModalJob, opt.value)}
                />
              ))}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterWrapper: {
    paddingBottom: spacing.sm,
  },
  filterContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  emptyContainer: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
  },
  card: {
    gap: spacing.sm,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  cardTitleGroup: {
    flex: 1,
    gap: 2,
  },
  positionText: {
    ...typography.subtitle,
    color: colors.textPrimary,
  },
  companyText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  notesText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.xs,
  },
  actionText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconBtn: {
    padding: spacing.xs,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body,
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statusModalBody: {
    gap: spacing.md,
  },
  statusModalSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
