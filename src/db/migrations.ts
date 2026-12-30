import type { SQLiteDatabase } from 'expo-sqlite';

export interface Migration {
  version: number;
  name: string;
  tables?: readonly string[];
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
    tables: ['debts', 'debt_payments'],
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
    tables: ['expenses'],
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
  {
    version: 3,
    name: 'create_subscriptions',
    tables: ['subscriptions'],
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS subscriptions (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          amount INTEGER NOT NULL,
          billing_cycle TEXT NOT NULL,
          next_due_date TEXT NOT NULL,
          category TEXT NULL,
          is_active INTEGER NOT NULL DEFAULT 1,
          reminder_days INTEGER NOT NULL DEFAULT 3,
          note TEXT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_subscriptions_due_date ON subscriptions(next_due_date);
        CREATE INDEX IF NOT EXISTS idx_subscriptions_active ON subscriptions(is_active);
      `);
    },
  },
  {
    version: 4,
    name: 'create_wishlists',
    tables: ['wishlists'],
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS wishlists (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          estimated_price INTEGER NOT NULL DEFAULT 0,
          product_url TEXT NULL,
          priority TEXT NOT NULL DEFAULT 'medium',
          cooldown_until TEXT NULL,
          status TEXT NOT NULL DEFAULT 'waiting',
          note TEXT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_wishlists_status ON wishlists(status);
        CREATE INDEX IF NOT EXISTS idx_wishlists_priority ON wishlists(priority);
      `);
    },
  },
  {
    version: 5,
    name: 'create_sinking_funds_and_transactions',
    tables: ['sinking_funds', 'sinking_fund_transactions'],
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS sinking_funds (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          target_amount INTEGER NOT NULL,
          current_amount INTEGER NOT NULL DEFAULT 0,
          target_date TEXT NULL,
          wishlist_id TEXT NULL REFERENCES wishlists(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sinking_fund_transactions (
          id TEXT PRIMARY KEY,
          fund_id TEXT NOT NULL REFERENCES sinking_funds(id) ON DELETE CASCADE,
          amount INTEGER NOT NULL,
          type TEXT NOT NULL,
          transacted_at TEXT NOT NULL,
          note TEXT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_sf_tx_fund_id ON sinking_fund_transactions(fund_id);
      `);
    },
  },
  {
    version: 6,
    name: 'add_sinking_fund_sources',
    tables: ['sinking_fund_sources'],
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE sinking_fund_transactions ADD COLUMN source TEXT NULL;

        CREATE TABLE IF NOT EXISTS sinking_fund_sources (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL
        );

        INSERT OR IGNORE INTO sinking_fund_sources (id, name, created_at) VALUES
          ('src-cash', 'Cash', datetime('now')),
          ('src-bca', 'BCA', datetime('now')),
          ('src-mandiri', 'Mandiri', datetime('now')),
          ('src-bri', 'BRI', datetime('now')),
          ('src-bni', 'BNI', datetime('now')),
          ('src-gopay', 'GoPay', datetime('now')),
          ('src-ovo', 'OVO', datetime('now')),
          ('src-dana', 'DANA', datetime('now')),
          ('src-shopeepay', 'ShopeePay', datetime('now'));
      `);
    },
  },
  {
    version: 7,
    name: 'add_finance_sources',
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE expenses ADD COLUMN source TEXT NULL;
        ALTER TABLE debts ADD COLUMN source TEXT NULL;
        ALTER TABLE debt_payments ADD COLUMN source TEXT NULL;
        ALTER TABLE subscriptions ADD COLUMN source TEXT NULL;
      `);
    },
  },
  {
    version: 8,
    name: 'create_jobs',
    tables: ['jobs'],
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS jobs (
          id TEXT PRIMARY KEY,
          company TEXT NOT NULL,
          position TEXT NOT NULL,
          platform_url TEXT NULL,
          work_mode TEXT NOT NULL DEFAULT 'onsite',
          location TEXT NULL,
          status TEXT NOT NULL DEFAULT 'saved',
          applied_date TEXT NULL,
          hr_contact TEXT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs (status);
        CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs (created_at);
      `);
    },
  },
  {
    version: 9,
    name: 'create_habits_and_logs',
    tables: ['habits', 'habit_logs'],
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS habits (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          frequency TEXT NOT NULL DEFAULT 'daily',
          is_archived INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS habit_logs (
          id TEXT PRIMARY KEY,
          habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
          completed_date TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_habits_archived ON habits (is_archived);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_habit_logs_unique ON habit_logs (habit_id, completed_date);
      `);
    },
  },
  {
    version: 10,
    name: 'create_maintenance_items_and_logs',
    tables: ['maintenance_items', 'maintenance_logs'],
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS maintenance_items (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'vehicle',
          current_km INTEGER NULL,
          last_service_km INTEGER NULL,
          interval_km INTEGER NULL,
          last_service_date TEXT NULL,
          interval_days INTEGER NULL,
          note TEXT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS maintenance_logs (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL REFERENCES maintenance_items(id) ON DELETE CASCADE,
          service_date TEXT NOT NULL,
          odometer_km INTEGER NULL,
          cost INTEGER NULL,
          note TEXT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_maintenance_logs_item_id ON maintenance_logs (item_id);
      `);
    },
  },
  {
    version: 11,
    name: 'create_notes',
    tables: ['notes'],
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS notes (
          id TEXT PRIMARY KEY,
          title TEXT NULL,
          content TEXT NOT NULL,
          is_pinned INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_notes_pinned_updated ON notes (is_pinned, updated_at);
      `);
    },
  },
  {
    version: 12,
    name: 'add_debt_payment_cycles',
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE debts ADD COLUMN payment_cycle TEXT NOT NULL DEFAULT 'none';
        ALTER TABLE debts ADD COLUMN installment_amount INTEGER NULL;
      `);
    },
  },
];

/**
 * Mengembalikan daftar unik nama tabel yang didefinisikan pada daftar migrasi
 * sesuai urutan registrasi migrasi.
 */
export function getMigrationTables(): string[] {
  const seen = new Set<string>();
  const tables: string[] = [];

  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  for (const migration of sorted) {
    for (const table of migration.tables ?? []) {
      if (!seen.has(table)) {
        seen.add(table);
        tables.push(table);
      }
    }
  }

  return tables;
}

/**
 * Mengembalikan versi skema terbaru dari daftar migrasi.
 */
export function getLatestSchemaVersion(): number {
  return migrations.reduce((max, m) => Math.max(max, m.version), 0);
}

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
