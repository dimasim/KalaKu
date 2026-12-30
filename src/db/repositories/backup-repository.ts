import type { SQLiteDatabase } from 'expo-sqlite';
import { getMigrationTables } from '../migrations';
import type {
  BackupRow,
  BackupTablesMap,
  BackupTableSummary,
  DatabaseBackupStats,
  KalaKuBackupPayload,
  RestoreBackupResult,
} from '../../types/backup';

const SQL_IDENTIFIER_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function assertValidIdentifier(identifier: string): string {
  if (!SQL_IDENTIFIER_REGEX.test(identifier)) {
    throw new Error(`Nama identifier SQL tidak valid: "${identifier}"`);
  }
  return identifier;
}

function quoteIdentifier(identifier: string): string {
  return `"${assertValidIdentifier(identifier)}"`;
}

interface SqliteMasterTableRow {
  name: string;
}

interface ForeignKeyRow {
  table: string;
}

interface TableInfoRow {
  name: string;
}

interface CountRow {
  count: number;
}

/**
 * Membaca `PRAGMA user_version` database saat ini.
 */
export async function getDatabaseSchemaVersion(
  db: SQLiteDatabase
): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version'
  );
  if (row === null) {
    throw new Error('Gagal membaca versi skema database (PRAGMA user_version).');
  }
  return row.user_version;
}

/**
 * Mengambil seluruh nama tabel pengguna yang aktif di database,
 * dimulai dari urutan tabel pada daftar migrasi lalu dilengkapi tabel lain bila ada,
 * dan diurutkan secara topologis (parent sebelum child) berdasarkan foreign key.
 */
export async function getExistingTableNames(
  db: SQLiteDatabase
): Promise<string[]> {
  const masterRows = await db.getAllAsync<SqliteMasterTableRow>(
    `SELECT name FROM sqlite_master
     WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
     ORDER BY name ASC`
  );

  const existingSet = new Set(
    masterRows
      .map((row) => row.name)
      .filter((name) => SQL_IDENTIFIER_REGEX.test(name))
  );

  const orderedCandidates: string[] = [];
  const seen = new Set<string>();

  for (const tableName of getMigrationTables()) {
    if (existingSet.has(tableName) && !seen.has(tableName)) {
      seen.add(tableName);
      orderedCandidates.push(tableName);
    }
  }

  for (const tableName of existingSet) {
    if (!seen.has(tableName)) {
      seen.add(tableName);
      orderedCandidates.push(tableName);
    }
  }

  return sortTablesByForeignKeys(db, orderedCandidates);
}

/**
 * Mengurutkan tabel agar tabel parent selalu berada sebelum tabel child
 * sehingga operasi INSERT (forward) dan DELETE (reverse) aman terhadap foreign key.
 */
async function sortTablesByForeignKeys(
  db: SQLiteDatabase,
  tables: string[]
): Promise<string[]> {
  const tableSet = new Set(tables);
  const indexMap = new Map<string, number>();
  tables.forEach((t, idx) => indexMap.set(t, idx));

  const childrenMap = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();

  for (const table of tables) {
    childrenMap.set(table, new Set());
    inDegree.set(table, 0);
  }

  for (const table of tables) {
    const fks = await db.getAllAsync<ForeignKeyRow>(
      `PRAGMA foreign_key_list(${quoteIdentifier(table)})`
    );
    for (const fk of fks) {
      const parent = fk.table;
      if (parent !== table && tableSet.has(parent)) {
        const parentChildren = childrenMap.get(parent);
        if (parentChildren && !parentChildren.has(table)) {
          parentChildren.add(table);
          inDegree.set(table, (inDegree.get(table) ?? 0) + 1);
        }
      }
    }
  }

  const queue = tables
    .filter((t) => (inDegree.get(t) ?? 0) === 0)
    .sort((a, b) => (indexMap.get(a) ?? 0) - (indexMap.get(b) ?? 0));

  const result: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    result.push(current);

    const children = childrenMap.get(current);
    if (!children) continue;

    for (const child of children) {
      const nextDegree = (inDegree.get(child) ?? 0) - 1;
      inDegree.set(child, nextDegree);
      if (nextDegree === 0) {
        queue.push(child);
        queue.sort((a, b) => (indexMap.get(a) ?? 0) - (indexMap.get(b) ?? 0));
      }
    }
  }

  // Fallback jika ada siklus foreign key yang tidak biasa
  if (result.length < tables.length) {
    for (const table of tables) {
      if (!result.includes(table)) {
        result.push(table);
      }
    }
  }

  return result;
}

/**
 * Mengambil peta nama kolom valid untuk setiap tabel dari `PRAGMA table_info`.
 */
export async function getTableColumnsMap(
  db: SQLiteDatabase,
  tableNames: readonly string[]
): Promise<Map<string, Set<string>>> {
  const map = new Map<string, Set<string>>();

  for (const tableName of tableNames) {
    const columns = await db.getAllAsync<TableInfoRow>(
      `PRAGMA table_info(${quoteIdentifier(tableName)})`
    );
    map.set(tableName, new Set(columns.map((col) => col.name)));
  }

  return map;
}

/**
 * Membaca ringkasan jumlah baris per tabel untuk ditampilkan di UI.
 */
export async function getDatabaseBackupStats(
  db: SQLiteDatabase
): Promise<DatabaseBackupStats> {
  const schemaVersion = await getDatabaseSchemaVersion(db);
  const orderedTables = await getExistingTableNames(db);
  const tableSummaries: BackupTableSummary[] = [];
  let totalRows = 0;

  for (const tableName of orderedTables) {
    const row = await db.getFirstAsync<CountRow>(
      `SELECT COUNT(*) AS count FROM ${quoteIdentifier(tableName)}`
    );
    const rowCount = row?.count ?? 0;
    totalRows += rowCount;
    tableSummaries.push({ tableName, rowCount });
  }

  return {
    schemaVersion,
    totalRows,
    tableSummaries,
  };
}

/**
 * Membaca seluruh isi tabel secara atomik dalam 1 transaksi untuk keperluan export JSON.
 */
export async function readAllTablesForBackup(db: SQLiteDatabase): Promise<{
  schemaVersion: number;
  tables: BackupTablesMap;
  orderedTables: string[];
}> {
  let schemaVersion = 0;
  let orderedTables: string[] = [];
  const tables: BackupTablesMap = {};

  await db.withTransactionAsync(async () => {
    schemaVersion = await getDatabaseSchemaVersion(db);
    orderedTables = await getExistingTableNames(db);

    for (const tableName of orderedTables) {
      const rows = await db.getAllAsync<BackupRow>(
        `SELECT * FROM ${quoteIdentifier(tableName)}`
      );
      tables[tableName] = rows;
    }
  });

  return {
    schemaVersion,
    tables,
    orderedTables,
  };
}

/**
 * Memulihkan seluruh data dari payload JSON dalam 1 transaksi SQLite.
 * Jika terjadi kegagalan di tengah proses, seluruh perubahan otomatis di-rollback.
 */
export async function restoreTablesInTransaction(
  db: SQLiteDatabase,
  payload: KalaKuBackupPayload
): Promise<RestoreBackupResult> {
  const currentSchemaVersion = await getDatabaseSchemaVersion(db);
  if (payload.schema_version > currentSchemaVersion) {
    throw new Error(
      `Versi skema backup (v${payload.schema_version}) lebih baru dari aplikasi saat ini (v${currentSchemaVersion}).`
    );
  }

  const orderedTables = await getExistingTableNames(db);
  const orderedSet = new Set(orderedTables);
  const columnsMap = await getTableColumnsMap(db, orderedTables);

  for (const [tableName, rows] of Object.entries(payload.tables)) {
    if (!orderedSet.has(tableName)) {
      throw new Error(
        `Tabel "${tableName}" tidak ditemukan pada skema database saat ini.`
      );
    }

    const validColumns = columnsMap.get(tableName);
    if (!validColumns) {
      throw new Error(`Kolom tabel "${tableName}" tidak dapat dibaca.`);
    }

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const keys = Object.keys(row);
      if (keys.length === 0) {
        throw new Error(
          `Baris ke-${i + 1} pada tabel "${tableName}" tidak memiliki kolom.`
        );
      }
      for (const key of keys) {
        if (!validColumns.has(key)) {
          throw new Error(
            `Kolom "${key}" tidak dikenal pada tabel "${tableName}".`
          );
        }
      }
    }
  }

  let restoredRows = 0;
  const tableSummaries: BackupTableSummary[] = [];

  await db.withTransactionAsync(async () => {
    // Hapus data dari tabel child ke parent agar foreign key tetap terjaga.
    // Untuk restore dari skema versi lebih lama, tabel baru yang tidak ada di backup tetap dipertahankan (mis. seed default).
    const deleteOrder = [...orderedTables].reverse();
    for (const tableName of deleteOrder) {
      if (
        payload.schema_version === currentSchemaVersion ||
        tableName in payload.tables
      ) {
        await db.runAsync(`DELETE FROM ${quoteIdentifier(tableName)}`);
      }
    }

    // Masukkan data dari tabel parent ke child
    for (const tableName of orderedTables) {
      if (!(tableName in payload.tables)) {
        continue;
      }
      const rows = payload.tables[tableName] ?? [];
      for (const row of rows) {
        const columns = Object.keys(row);
        const quotedColumns = columns.map(quoteIdentifier).join(', ');
        const placeholders = columns.map(() => '?').join(', ');
        const values = columns.map((col) => row[col]);

        await db.runAsync(
          `INSERT INTO ${quoteIdentifier(tableName)} (${quotedColumns}) VALUES (${placeholders})`,
          values
        );
      }
      restoredRows += rows.length;
      tableSummaries.push({ tableName, rowCount: rows.length });
    }
  });

  return {
    schemaVersion: currentSchemaVersion,
    restoredRows,
    tableSummaries,
  };
}
