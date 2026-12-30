import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  CreateSinkingFundInput,
  CreateSinkingFundTransactionInput,
  SinkingFund,
  SinkingFundTransaction,
  SinkingFundWithWishlist,
  UpdateSinkingFundInput,
} from '../../types/sinking-fund';
import { generateId, nowISO } from '../../utils';

export async function getSinkingFunds(
  db: SQLiteDatabase
): Promise<SinkingFundWithWishlist[]> {
  return db.getAllAsync<SinkingFundWithWishlist>(
    `SELECT sf.*, w.name AS wishlist_name
     FROM sinking_funds sf
     LEFT JOIN wishlists w ON sf.wishlist_id = w.id
     ORDER BY sf.created_at DESC`
  );
}

export async function getSinkingFundById(
  db: SQLiteDatabase,
  id: string
): Promise<SinkingFundWithWishlist | null> {
  return db.getFirstAsync<SinkingFundWithWishlist>(
    `SELECT sf.*, w.name AS wishlist_name
     FROM sinking_funds sf
     LEFT JOIN wishlists w ON sf.wishlist_id = w.id
     WHERE sf.id = ?`,
    [id]
  );
}

export async function createSinkingFund(
  db: SQLiteDatabase,
  input: CreateSinkingFundInput
): Promise<SinkingFund> {
  const id = generateId();
  const now = nowISO();

  await db.runAsync(
    `INSERT INTO sinking_funds (
      id, name, target_amount, current_amount, target_date, wishlist_id, created_at, updated_at
    ) VALUES (?, ?, ?, 0, ?, ?, ?, ?)`,
    [
      id,
      input.name,
      input.target_amount,
      input.target_date ?? null,
      input.wishlist_id ?? null,
      now,
      now,
    ]
  );

  const created = await db.getFirstAsync<SinkingFund>(
    'SELECT * FROM sinking_funds WHERE id = ?',
    [id]
  );
  if (!created) {
    throw new Error('Gagal membuat sinking fund.');
  }
  return created;
}

export async function updateSinkingFund(
  db: SQLiteDatabase,
  id: string,
  input: UpdateSinkingFundInput
): Promise<SinkingFund> {
  const existing = await db.getFirstAsync<SinkingFund>(
    'SELECT * FROM sinking_funds WHERE id = ?',
    [id]
  );
  if (!existing) {
    throw new Error(`Sinking fund dengan id ${id} tidak ditemukan.`);
  }

  const now = nowISO();
  const name = input.name ?? existing.name;
  const targetAmount = input.target_amount ?? existing.target_amount;
  const targetDate =
    input.target_date !== undefined ? input.target_date : existing.target_date;
  const wishlistId =
    input.wishlist_id !== undefined ? input.wishlist_id : existing.wishlist_id;

  await db.runAsync(
    `UPDATE sinking_funds
     SET name = ?, target_amount = ?, target_date = ?, wishlist_id = ?, updated_at = ?
     WHERE id = ?`,
    [name, targetAmount, targetDate, wishlistId, now, id]
  );

  const updated = await db.getFirstAsync<SinkingFund>(
    'SELECT * FROM sinking_funds WHERE id = ?',
    [id]
  );
  if (!updated) {
    throw new Error('Gagal memperbarui sinking fund.');
  }
  return updated;
}

export async function deleteSinkingFund(
  db: SQLiteDatabase,
  id: string
): Promise<void> {
  await db.runAsync('DELETE FROM sinking_funds WHERE id = ?', [id]);
}

export async function getSinkingFundTransactions(
  db: SQLiteDatabase,
  fundId: string
): Promise<SinkingFundTransaction[]> {
  return db.getAllAsync<SinkingFundTransaction>(
    `SELECT * FROM sinking_fund_transactions
     WHERE fund_id = ?
     ORDER BY transacted_at DESC, created_at DESC`,
    [fundId]
  );
}

export async function addSinkingFundTransaction(
  db: SQLiteDatabase,
  input: CreateSinkingFundTransactionInput
): Promise<SinkingFundTransaction> {
  if (input.amount <= 0) {
    throw new Error('Nominal transaksi harus lebih dari 0.');
  }

  const id = generateId();
  const now = nowISO();

  await db.withTransactionAsync(async () => {
    const fund = await db.getFirstAsync<SinkingFund>(
      'SELECT * FROM sinking_funds WHERE id = ?',
      [input.fund_id]
    );
    if (!fund) {
      throw new Error('Sinking fund tidak ditemukan.');
    }

    const newAmount =
      input.type === 'deposit'
        ? fund.current_amount + input.amount
        : fund.current_amount - input.amount;

    if (newAmount < 0) {
      throw new Error('Saldo tabungan tidak mencukupi untuk penarikan ini.');
    }

    await db.runAsync(
      `INSERT INTO sinking_fund_transactions (
        id, fund_id, amount, type, source, transacted_at, note, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.fund_id,
        input.amount,
        input.type,
        input.source ?? null,
        input.transacted_at,
        input.note ?? null,
        now,
      ]
    );

    await db.runAsync(
      `UPDATE sinking_funds
       SET current_amount = ?, updated_at = ?
       WHERE id = ?`,
      [newAmount, now, input.fund_id]
    );
  });

  const created = await db.getFirstAsync<SinkingFundTransaction>(
    'SELECT * FROM sinking_fund_transactions WHERE id = ?',
    [id]
  );
  if (!created) {
    throw new Error('Gagal mencatat transaksi sinking fund.');
  }
  return created;
}

export async function deleteSinkingFundTransaction(
  db: SQLiteDatabase,
  transactionId: string
): Promise<void> {
  const now = nowISO();

  await db.withTransactionAsync(async () => {
    const tx = await db.getFirstAsync<SinkingFundTransaction>(
      'SELECT * FROM sinking_fund_transactions WHERE id = ?',
      [transactionId]
    );
    if (!tx) {
      throw new Error('Transaksi tidak ditemukan.');
    }

    const fund = await db.getFirstAsync<SinkingFund>(
      'SELECT * FROM sinking_funds WHERE id = ?',
      [tx.fund_id]
    );
    if (!fund) {
      throw new Error('Sinking fund tidak ditemukan.');
    }

    const newAmount =
      tx.type === 'deposit'
        ? fund.current_amount - tx.amount
        : fund.current_amount + tx.amount;

    if (newAmount < 0) {
      throw new Error('Menghapus setoran ini akan membuat saldo tabungan menjadi minus.');
    }

    await db.runAsync('DELETE FROM sinking_fund_transactions WHERE id = ?', [
      transactionId,
    ]);

    await db.runAsync(
      `UPDATE sinking_funds
       SET current_amount = ?, updated_at = ?
       WHERE id = ?`,
      [newAmount, now, tx.fund_id]
    );
  });
}

export async function getSinkingFundSources(
  db: SQLiteDatabase
): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    'SELECT name FROM sinking_fund_sources ORDER BY name COLLATE NOCASE ASC'
  );
  return rows.map((r) => r.name);
}

export async function createSinkingFundSource(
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
