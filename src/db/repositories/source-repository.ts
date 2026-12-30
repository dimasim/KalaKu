import type { SQLiteDatabase } from 'expo-sqlite';
import { generateId, nowISO } from '../../utils';

export async function getPaymentSources(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    'SELECT name FROM sinking_fund_sources ORDER BY name COLLATE NOCASE ASC'
  );
  return rows.map((r) => r.name);
}

export async function createPaymentSource(
  db: SQLiteDatabase,
  name: string
): Promise<string> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Nama bank / e-wallet tidak boleh kosong.');
  }

  const existing = await db.getFirstAsync<{ name: string }>(
    'SELECT name FROM sinking_fund_sources WHERE LOWER(name) = LOWER(?)',
    [trimmed]
  );
  if (existing) {
    return existing.name;
  }

  const id = generateId();
  const now = nowISO();
  await db.runAsync(
    'INSERT INTO sinking_fund_sources (id, name, created_at) VALUES (?, ?, ?)',
    [id, trimmed, now]
  );
  return trimmed;
}
