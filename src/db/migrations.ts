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
export const migrations: Migration[] = [
  {
    version: 1,
    name: 'create_debts_and_debt_payments',
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS debts (
          id TEXT PRIMARY KEY,
          party_name TEXT NOT NULL,
          amount INTEGER NOT NULL,
          type TEXT NOT NULL,
          transaction_date TEXT NOT NULL,
          due_date TEXT NULL,
          note TEXT NULL,
          status TEXT NOT NULL DEFAULT 'unpaid',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_debts_status ON debts(status);
        CREATE INDEX IF NOT EXISTS idx_debts_due_date ON debts(due_date);
        CREATE INDEX IF NOT EXISTS idx_debts_type ON debts(type);

        CREATE TABLE IF NOT EXISTS debt_payments (
          id TEXT PRIMARY KEY,
          debt_id TEXT NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
          amount INTEGER NOT NULL,
          paid_at TEXT NOT NULL,
          note TEXT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_debt_payments_debt_id ON debt_payments(debt_id);
      `);
    },
  },
  {
    version: 2,
    name: 'create_expenses',
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS expenses (
          id TEXT PRIMARY KEY,
          amount INTEGER NOT NULL,
          category TEXT NOT NULL,
          spent_at TEXT NOT NULL,
          note TEXT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_expenses_spent_at ON expenses(spent_at);
        CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
      `);
    },
  },
];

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
