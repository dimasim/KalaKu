import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import {
  getDatabaseSchemaVersion,
  getExistingTableNames,
  getTableColumnsMap,
  readAllTablesForBackup,
  restoreTablesInTransaction,
} from '../db/repositories/backup-repository';
import type {
  BackupRow,
  BackupTablesMap,
  BackupTableSummary,
  ExportBackupResult,
  KalaKuBackupPayload,
  ParsedBackupPreview,
  RestoreBackupResult,
  SQLiteCellValue,
} from '../types/backup';
import { nowISO } from '../utils/date';
import { rescheduleSubscriptionNotifications } from './subscription-notifications';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidSQLiteCellValue(value: unknown): value is SQLiteCellValue {
  if (value === null || typeof value === 'string') {
    return true;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value);
  }
  return false;
}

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
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('File yang dipilih bukan format JSON yang valid.');
  }

  if (!isPlainObject(parsed)) {
    throw new Error('Struktur root file backup harus berupa objek JSON.');
  }

  if (parsed.app !== undefined && parsed.app !== 'KalaKu') {
    throw new Error('File JSON ini bukan file backup aplikasi KalaKu.');
  }

  const schemaVersion = parsed.schema_version;
  if (
    typeof schemaVersion !== 'number' ||
    !Number.isInteger(schemaVersion) ||
    schemaVersion < 1
  ) {
    throw new Error(
      'Field `schema_version` tidak valid atau tidak ditemukan pada file backup.'
    );
  }

  const currentSchemaVersion = await getDatabaseSchemaVersion(db);
  if (schemaVersion > currentSchemaVersion) {
    throw new Error(
      `Versi skema backup (v${schemaVersion}) lebih baru dari versi aplikasi saat ini (v${currentSchemaVersion}). Perbarui aplikasi terlebih dahulu.`
    );
  }

  const exportedAt = parsed.exported_at;
  if (typeof exportedAt !== 'string' || exportedAt.trim().length === 0) {
    throw new Error(
      'Field `exported_at` tidak valid atau tidak ditemukan pada file backup.'
    );
  }

  const rawTables = parsed.tables;
  if (!isPlainObject(rawTables)) {
    throw new Error(
      'Field `tables` tidak valid atau tidak ditemukan pada file backup.'
    );
  }

  const knownTables = await getExistingTableNames(db);
  const knownTableSet = new Set(knownTables);
  const columnsMap = await getTableColumnsMap(db, knownTables);

  const tableKeys = Object.keys(rawTables);
  if (tableKeys.length === 0) {
    throw new Error('File backup tidak memiliki data tabel apa pun.');
  }

  if (schemaVersion === currentSchemaVersion) {
    for (const requiredTable of knownTables) {
      if (!(requiredTable in rawTables)) {
        throw new Error(
          `File backup tidak lengkap: tabel "${requiredTable}" tidak ditemukan.`
        );
      }
    }
  }

  const normalizedTables: BackupTablesMap = {};
  const tableSummaries: BackupTableSummary[] = [];
  let totalRows = 0;

  for (const tableName of tableKeys) {
    if (!knownTableSet.has(tableName)) {
      throw new Error(
        `Tabel "${tableName}" tidak dikenal pada skema database saat ini.`
      );
    }

    const rawRows = rawTables[tableName];
    if (!Array.isArray(rawRows)) {
      throw new Error(`Data tabel "${tableName}" harus berupa array.`);
    }

    const validColumns = columnsMap.get(tableName);
    if (!validColumns) {
      throw new Error(`Gagal membaca struktur kolom tabel "${tableName}".`);
    }

    const normalizedRows: BackupRow[] = [];

    for (let index = 0; index < rawRows.length; index += 1) {
      const item = rawRows[index];
      if (!isPlainObject(item)) {
        throw new Error(
          `Baris ke-${index + 1} pada tabel "${tableName}" harus berupa objek.`
        );
      }

      const rowKeys = Object.keys(item);
      if (rowKeys.length === 0) {
        throw new Error(
          `Baris ke-${index + 1} pada tabel "${tableName}" kosong.`
        );
      }

      const normalizedRow: BackupRow = {};
      for (const key of rowKeys) {
        if (!validColumns.has(key)) {
          throw new Error(
            `Kolom "${key}" tidak ditemukan pada tabel "${tableName}".`
          );
        }

        const cellValue = item[key];
        if (!isValidSQLiteCellValue(cellValue)) {
          throw new Error(
            `Nilai kolom "${key}" pada tabel "${tableName}" baris ke-${index + 1} tidak valid.`
          );
        }

        normalizedRow[key] = cellValue;
      }

      normalizedRows.push(normalizedRow);
    }

    normalizedTables[tableName] = normalizedRows;
    tableSummaries.push({ tableName, rowCount: normalizedRows.length });
    totalRows += normalizedRows.length;
  }

  return {
    fileName,
    currentSchemaVersion,
    totalRows,
    tableSummaries,
    payload: {
      app: 'KalaKu',
      schema_version: schemaVersion,
      exported_at: exportedAt,
      tables: normalizedTables,
    },
  };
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
