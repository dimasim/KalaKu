import type { SQLiteDatabase } from 'expo-sqlite';

export interface Migration {
  version: number;
  name: string;
  up: (db: SQLiteDatabase) => Promise<void>;
}

/**
 * Daftar migrasi skema database secara berurutan.
 * Tiap modul menambahkan migrasi baru ke array ini dengan `version` unik yang meningkat.
 */
export const migrations: Migration[] = [];

/**
 * Menjalankan migrasi yang belum diterapkan berdasarkan `PRAGMA user_version`.
 */
export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (row === null) {
    throw new Error('Gagal membaca versi skema database (PRAGMA user_version).');
  }

  const currentVersion = row.user_version;
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  const pending = sorted.filter((m) => m.version > currentVersion);

  if (pending.length === 0) {
    return;
  }

  await db.withTransactionAsync(async () => {
    for (const migration of pending) {
      await migration.up(db);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    }
  });
}
