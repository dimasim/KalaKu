import type { SQLiteDatabase } from 'expo-sqlite';
import { runMigrations } from './migrations';

export const DATABASE_NAME = 'kalaku.db';

/**
 * Inisialisasi koneksi SQLite saat aplikasi dimulai.
 * Mengaktifkan WAL mode dan foreign keys sebelum menjalankan migrasi skema.
 */
export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await runMigrations(db);
}
