export type SQLiteCellValue = string | number | null;

export type BackupRow = Record<string, SQLiteCellValue>;

export type BackupTablesMap = Record<string, BackupRow[]>;

export interface KalaKuBackupPayload {
  app: 'KalaKu';
  schema_version: number;
  exported_at: string;
  tables: BackupTablesMap;
}

export interface BackupTableSummary {
  tableName: string;
  rowCount: number;
}

export interface DatabaseBackupStats {
  schemaVersion: number;
  totalRows: number;
  tableSummaries: BackupTableSummary[];
}

export interface ExportBackupResult {
  fileUri: string;
  fileName: string;
  schemaVersion: number;
  exportedAt: string;
  totalRows: number;
  tableSummaries: BackupTableSummary[];
  shared: boolean;
}

export interface ParsedBackupPreview {
  fileName: string;
  payload: KalaKuBackupPayload;
  currentSchemaVersion: number;
  totalRows: number;
  tableSummaries: BackupTableSummary[];
}

export interface RestoreBackupResult {
  schemaVersion: number;
  restoredRows: number;
  tableSummaries: BackupTableSummary[];
}
