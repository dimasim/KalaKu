import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  CreateDebtInput,
  CreateDebtPaymentInput,
  Debt,
  DebtPayment,
  DebtStatus,
  DebtType,
  UpdateDebtInput,
} from '../../types/debt';
import { generateId, nowISO } from '../../utils';

export interface DebtFilter {
  type?: DebtType;
  status?: DebtStatus;
}

export async function getAllDebts(
  db: SQLiteDatabase,
  filter?: DebtFilter
): Promise<Debt[]> {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter?.type) {
    conditions.push('type = ?');
    params.push(filter.type);
  }

  if (filter?.status) {
    conditions.push('status = ?');
    params.push(filter.status);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.getAllAsync<Debt>(
    `SELECT * FROM debts ${where} ORDER BY transaction_date DESC, created_at DESC`,
    params
  );
}

export async function getDebtById(
  db: SQLiteDatabase,
  id: string
): Promise<Debt | null> {
  return db.getFirstAsync<Debt>('SELECT * FROM debts WHERE id = ?', [id]);
}

export async function createDebt(
  db: SQLiteDatabase,
  input: CreateDebtInput
): Promise<Debt> {
  const id = generateId();
  const now = nowISO();
  const paymentCycle = input.payment_cycle ?? 'none';
  const installmentAmount =
    paymentCycle === 'none'
      ? null
      : input.installment_amount && input.installment_amount > 0
        ? input.installment_amount
        : null;

  await db.runAsync(
    `INSERT INTO debts (
      id, party_name, amount, type, source, transaction_date, due_date,
      payment_cycle, installment_amount, note, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?, ?)`,
    [
      id,
      input.party_name,
      input.amount,
      input.type,
      input.source ?? null,
      input.transaction_date,
      input.due_date ?? null,
      paymentCycle,
      installmentAmount,
      input.note ?? null,
      now,
      now,
    ]
  );

  const created = await getDebtById(db, id);
  if (!created) {
    throw new Error('Gagal membuat data utang/piutang.');
  }
  return created;
}

export async function updateDebt(
  db: SQLiteDatabase,
  id: string,
  input: UpdateDebtInput
): Promise<Debt | null> {
  const existing = await getDebtById(db, id);
  if (!existing) {
    return null;
  }

  const nextCycle = input.payment_cycle ?? existing.payment_cycle ?? 'none';
  const rawInstallment =
    input.installment_amount !== undefined
      ? input.installment_amount
      : existing.installment_amount;
  const nextInstallmentAmount =
    nextCycle === 'none'
      ? null
      : rawInstallment && rawInstallment > 0
        ? rawInstallment
        : null;

  const now = nowISO();
  await db.runAsync(
    `UPDATE debts SET
      party_name = ?,
      amount = ?,
      type = ?,
      source = ?,
      transaction_date = ?,
      due_date = ?,
      payment_cycle = ?,
      installment_amount = ?,
      note = ?,
      status = ?,
      updated_at = ?
    WHERE id = ?`,
    [
      input.party_name ?? existing.party_name,
      input.amount ?? existing.amount,
      input.type ?? existing.type,
      input.source !== undefined ? input.source : existing.source,
      input.transaction_date ?? existing.transaction_date,
      input.due_date !== undefined ? input.due_date : existing.due_date,
      nextCycle,
      nextInstallmentAmount,
      input.note !== undefined ? input.note : existing.note,
      input.status ?? existing.status,
      now,
      id,
    ]
  );

  return getDebtById(db, id);
}

export async function deleteDebt(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM debts WHERE id = ?', [id]);
}

export async function getPaymentsByDebtId(
  db: SQLiteDatabase,
  debtId: string
): Promise<DebtPayment[]> {
  return db.getAllAsync<DebtPayment>(
    'SELECT * FROM debt_payments WHERE debt_id = ? ORDER BY paid_at DESC, created_at DESC',
    [debtId]
  );
}

export async function getTotalPaidByDebtId(
  db: SQLiteDatabase,
  debtId: string
): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(amount) AS total FROM debt_payments WHERE debt_id = ?',
    [debtId]
  );
  return row?.total ?? 0;
}

export async function createDebtPayment(
  db: SQLiteDatabase,
  input: CreateDebtPaymentInput
): Promise<DebtPayment> {
  const id = generateId();
  const now = nowISO();

  await db.runAsync(
    `INSERT INTO debt_payments (id, debt_id, amount, source, paid_at, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.debt_id,
      input.amount,
      input.source ?? null,
      input.paid_at,
      input.note ?? null,
      now,
    ]
  );

  const created = await db.getFirstAsync<DebtPayment>(
    'SELECT * FROM debt_payments WHERE id = ?',
    [id]
  );
  if (!created) {
    throw new Error('Gagal mencatat pembayaran utang/piutang.');
  }
  return created;
}

export async function deleteDebtPayment(
  db: SQLiteDatabase,
  paymentId: string
): Promise<void> {
  await db.runAsync('DELETE FROM debt_payments WHERE id = ?', [paymentId]);
}
