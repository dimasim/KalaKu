import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';

import { Badge } from './badge';
import { Card } from './card';
import { ModalForm } from './modal-form';
import { getDatabaseBackupStats } from '@/db/repositories/backup-repository';
import {
  exportDatabaseBackup,
  pickAndParseBackupFile,
  restoreDatabaseBackup,
} from '@/services/backup-service';
import { colors, radius, spacing, typography } from '@/theme';
import type { DatabaseBackupStats, ParsedBackupPreview } from '@/types/backup';

const TABLE_LABELS: Record<string, string> = {
  debts: 'Utang & Piutang',
  debt_payments: 'Riwayat Cicilan',
  expenses: 'Pengeluaran Cepat',
  subscriptions: 'Subscriptions & Tagihan',
  wishlists: 'Wishlist',
  sinking_funds: 'Sinking Funds',
  sinking_fund_transactions: 'Transaksi Sinking Fund',
  sinking_fund_sources: 'Sumber Dana',
  jobs: 'Lamaran Kerja',
  habits: 'Habit',
  habit_logs: 'Log Habit',
  maintenance_items: 'Item Servis',
  maintenance_logs: 'Riwayat Servis',
  notes: 'Quick Notes',
};

function getTableLabel(tableName: string): string {
  return TABLE_LABELS[tableName] ?? tableName;
}

function formatReadableDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }

  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface FeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

export interface BackupRestoreCardProps {
  onRestoreSuccess?: () => void;
}

export function BackupRestoreCard({
  onRestoreSuccess,
}: BackupRestoreCardProps = {}) {
  const db = useSQLiteContext();

  const [stats, setStats] = useState<DatabaseBackupStats | null>(null);
  const [exporting, setExporting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const [pendingRestore, setPendingRestore] =
    useState<ParsedBackupPreview | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const nextStats = await getDatabaseBackupStats(db);
      setStats(nextStats);
    } catch (error) {
      console.error('Gagal memuat statistik database:', error);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void loadStats();
    }, [loadStats])
  );

  const busy = exporting || picking || restoring;

  const handleExport = async () => {
    if (busy) return;
    setFeedback(null);
    setExporting(true);

    try {
      const result = await exportDatabaseBackup(db);
      const deliveryNote = result.shared
        ? `File ${result.fileName} siap disimpan atau dibagikan.`
        : `Backup disimpan sebagai ${result.fileName}.`;
      setFeedback({
        type: 'success',
        text: `Export berhasil (${result.totalRows} baris dari ${result.tableSummaries.length} tabel). ${deliveryNote}`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat mengekspor data.';
      setFeedback({ type: 'error', text: message });
      Alert.alert('Export Gagal', message);
    } finally {
      setExporting(false);
    }
  };

  const handlePickImport = async () => {
    if (busy) return;
    setFeedback(null);
    setPicking(true);

    try {
      const preview = await pickAndParseBackupFile(db);
      if (preview) {
        setPendingRestore(preview);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal membaca file backup JSON.';
      setFeedback({ type: 'error', text: message });
      Alert.alert('File Backup Tidak Valid', message);
    } finally {
      setPicking(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || restoring) return;
    setRestoring(true);
    setFeedback(null);

    try {
      const result = await restoreDatabaseBackup(db, pendingRestore.payload);
      setPendingRestore(null);
      await loadStats();
      onRestoreSuccess?.();
      setFeedback({
        type: 'success',
        text: `Restore berhasil! ${result.restoredRows} baris dari ${result.tableSummaries.length} tabel telah dipulihkan.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat memulihkan data.';
      setPendingRestore(null);
      await loadStats();
      setFeedback({
        type: 'error',
        text: `Restore dibatalkan (rollback otomatis): ${message}`,
      });
      Alert.alert(
        'Restore Gagal',
        `Data lama tetap aman karena transaksi dibatalkan otomatis.\n\nDetail: ${message}`
      );
    } finally {
      setRestoring(false);
    }
  };

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View style={styles.iconBox}>
              <Ionicons
                name="cloud-offline-outline"
                size={22}
                color={colors.primary}
              />
            </View>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>Backup & Restore JSON</Text>
              <Text style={styles.subtitle}>
                Cadangkan & pulihkan seluruh data SQLite secara lokal.
              </Text>
            </View>
          </View>
          {stats ? (
            <Badge label={`Skema v${stats.schemaVersion}`} variant="primary" />
          ) : null}
        </View>

        <View style={styles.statsBar}>
          <Ionicons
            name="layers-outline"
            size={16}
            color={colors.textSecondary}
          />
          <Text style={styles.statsText}>
            {stats
              ? `${stats.totalRows} baris data tersimpan di ${stats.tableSummaries.length} tabel`
              : 'Memuat ringkasan data lokal...'}
          </Text>
        </View>

        {feedback ? (
          <View
            style={[
              styles.feedbackBox,
              feedback.type === 'success'
                ? styles.feedbackSuccess
                : styles.feedbackError,
            ]}
          >
            <Ionicons
              name={
                feedback.type === 'success'
                  ? 'checkmark-circle-outline'
                  : 'alert-circle-outline'
              }
              size={18}
              color={
                feedback.type === 'success' ? colors.success : colors.danger
              }
            />
            <Text
              style={[
                styles.feedbackText,
                {
                  color:
                    feedback.type === 'success'
                      ? colors.success
                      : colors.danger,
                },
              ]}
            >
              {feedback.text}
            </Text>
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Export JSON"
            disabled={busy}
            onPress={() => void handleExport()}
            style={({ pressed }) => [
              styles.actionButton,
              styles.exportButton,
              busy && styles.actionDisabled,
              pressed && !busy && styles.actionPressed,
            ]}
          >
            {exporting ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Ionicons name="share-outline" size={18} color={colors.white} />
            )}
            <Text style={styles.exportButtonText}>
              {exporting ? 'Mengekspor...' : 'Export JSON'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Import JSON"
            disabled={busy}
            onPress={() => void handlePickImport()}
            style={({ pressed }) => [
              styles.actionButton,
              styles.importButton,
              busy && styles.actionDisabled,
              pressed && !busy && styles.actionPressed,
            ]}
          >
            {picking ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons
                name="folder-open-outline"
                size={18}
                color={colors.primary}
              />
            )}
            <Text style={styles.importButtonText}>
              {picking ? 'Membaca...' : 'Import JSON'}
            </Text>
          </Pressable>
        </View>
      </Card>

      <ModalForm
        visible={pendingRestore !== null}
        title="Konfirmasi Restore Backup"
        onClose={() => {
          if (!restoring) setPendingRestore(null);
        }}
        onSubmit={() => void handleConfirmRestore()}
        submitLabel={restoring ? 'Memulihkan...' : 'Timpa & Pulihkan'}
        submitDisabled={restoring}
      >
        {pendingRestore ? (
          <View style={styles.modalContent}>
            <View style={styles.metaBox}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Nama File</Text>
                <Text style={styles.metaValue} numberOfLines={1}>
                  {pendingRestore.fileName}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Tanggal Export</Text>
                <Text style={styles.metaValue}>
                  {formatReadableDateTime(pendingRestore.payload.exported_at)}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Versi Skema</Text>
                <Text style={styles.metaValue}>
                  v{pendingRestore.payload.schema_version} (aplikasi v
                  {pendingRestore.currentSchemaVersion})
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Total Data</Text>
                <Text style={styles.metaValue}>
                  {pendingRestore.totalRows} baris (
                  {pendingRestore.tableSummaries.length} tabel)
                </Text>
              </View>
            </View>

            <View style={styles.tableBreakdown}>
              <Text style={styles.breakdownTitle}>Rincian Tabel Backup</Text>
              {pendingRestore.tableSummaries.map((item) => (
                <View key={item.tableName} style={styles.breakdownRow}>
                  <Text style={styles.breakdownName}>
                    {getTableLabel(item.tableName)}
                  </Text>
                  <Text style={styles.breakdownCount}>
                    {item.rowCount} baris
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.warningBox}>
              <Ionicons
                name="warning-outline"
                size={20}
                color={colors.danger}
              />
              <Text style={styles.warningText}>
                Semua data saat ini akan ditimpa dengan data dari file backup.
                Jika proses gagal, perubahan dibatalkan otomatis (rollback).
              </Text>
            </View>
          </View>
        ) : null}
      </ModalForm>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.subtitle,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  statsText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  feedbackSuccess: {
    backgroundColor: colors.successSoft,
  },
  feedbackError: {
    backgroundColor: colors.dangerSoft,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  exportButton: {
    backgroundColor: colors.primary,
  },
  importButton: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  actionDisabled: {
    opacity: 0.6,
  },
  actionPressed: {
    opacity: 0.85,
  },
  exportButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  importButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  modalContent: {
    gap: spacing.md,
  },
  metaBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  metaLabel: {
    fontSize: 12,
    color: colors.textMuted,
  },
  metaValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  tableBreakdown: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  breakdownTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: spacing.xs,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  breakdownName: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  breakdownCount: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.danger,
  },
});
