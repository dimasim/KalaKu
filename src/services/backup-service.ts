import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import {
  readAllTablesForBackup,
  restoreTablesInTransaction,
  validateBackupPayloadJson,
} from '../db/repositories/backup-repository';
import type {
  BackupTableSummary,
  ExportBackupResult,
  KalaKuBackupPayload,
  ParsedBackupPreview,
  RestoreBackupResult,
} from '../types/backup';
import { nowISO } from '../utils/date';
import { rescheduleSubscriptionNotifications } from './subscription-notifications';

function formatBackupTimestamp(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}-${hours}${minutes}${seconds}`;
}

function triggerWebJsonDownload(fileName: string, jsonContent: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    throw new Error('Unduhan file tidak didukung di lingkungan browser ini.');
  }

  const blob = new Blob([jsonContent], { type: 'application/json' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
}

/**
 * Mengekspor seluruh tabel SQLite menjadi 1 file JSON terstruktur
 * lengkap dengan `schema_version` dan `exported_at`, lalu membagikannya.
 */
export async function exportDatabaseBackup(
  db: SQLiteDatabase
): Promise<ExportBackupResult> {
  const { schemaVersion, tables, orderedTables } =
    await readAllTablesForBackup(db);

  const exportedAt = nowISO();
  const fileName = `kalaku-backup-${formatBackupTimestamp(new Date())}.json`;

  const payload: KalaKuBackupPayload = {
    app: 'KalaKu',
    schema_version: schemaVersion,
    exported_at: exportedAt,
    tables,
  };

  const tableSummaries: BackupTableSummary[] = orderedTables.map(
    (tableName) => ({
      tableName,
      rowCount: tables[tableName]?.length ?? 0,
    })
  );
  const totalRows = tableSummaries.reduce(
    (sum, item) => sum + item.rowCount,
    0
  );

  const jsonContent = JSON.stringify(payload, null, 2);

  if (Platform.OS === 'web') {
    triggerWebJsonDownload(fileName, jsonContent);
    return {
      fileUri: fileName,
      fileName,
      schemaVersion,
      exportedAt,
      totalRows,
      tableSummaries,
      shared: false,
    };
  }

  const canShare = await Sharing.isAvailableAsync();
  const targetDir = canShare ? Paths.cache : Paths.document;
  const backupFile = new File(targetDir, fileName);
  backupFile.create({ overwrite: true });
  await backupFile.write(jsonContent);

  if (canShare) {
    await Sharing.shareAsync(backupFile.uri, {
      dialogTitle: 'Simpan atau Bagikan Backup KalaKu',
      mimeType: 'application/json',
      UTI: 'public.json',
    });
  }

  return {
    fileUri: backupFile.uri,
    fileName,
    schemaVersion,
    exportedAt,
    totalRows,
    tableSummaries,
    shared: canShare,
  };
}

/**
 * Memvalidasi isi string JSON backup terhadap skema database saat ini
 * sebelum ditampilkan ke dialog konfirmasi timpa data.
 */
export async function validateAndPreviewBackupJson(
  db: SQLiteDatabase,
  rawJson: string,
  fileName: string
): Promise<ParsedBackupPreview> {
  return validateBackupPayloadJson(db, rawJson, fileName);
}

/**
 * Membuka pemilih file dokumen untuk memilih backup `.json`,
 * membacanya, lalu memvalidasi struktur dan `schema_version`-nya.
 * Mengembalikan `null` bila pengguna membatalkan pemilihan file.
 */
export async function pickAndParseBackupFile(
  db: SQLiteDatabase
): Promise<ParsedBackupPreview | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  let rawText: string;

  if (Platform.OS === 'web') {
    if (asset.file) {
      rawText = await asset.file.text();
    } else {
      const response = await fetch(asset.uri);
      rawText = await response.text();
    }
  } else {
    const file = new File(asset.uri);
    rawText = await file.text();
  }

  return validateAndPreviewBackupJson(db, rawText, asset.name);
}

/**
 * Menjalankan restore backup dalam 1 transaksi database (rollback otomatis bila gagal),
 * lalu menyelaraskan ulang jadwal notifikasi lokal langganan.
 */
export async function restoreDatabaseBackup(
  db: SQLiteDatabase,
  payload: KalaKuBackupPayload
): Promise<RestoreBackupResult> {
  const result = await restoreTablesInTransaction(db, payload);

  try {
    await rescheduleSubscriptionNotifications(db);
  } catch (error) {
    console.warn('Gagal menjadwalkan ulang notifikasi setelah restore:', error);
  }

  return result;
}
