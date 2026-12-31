import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  BillingCycle,
  CreateSubscriptionInput,
  Subscription,
  UpdateSubscriptionInput,
} from '../../types/subscription';
import { generateId, nowISO, todayISODate, toISODate } from '../../utils';
import { createExpense } from './expense-repository';

export interface SubscriptionFilter {
  isActive?: boolean;
}

export function advanceDueDate(isoDate: string, cycle: BillingCycle): string {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const month = Number(mStr) - 1;
  const day = Number(dStr);

  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) {
    return isoDate;
  }

  if (cycle === 'weekly') {
    return toISODate(new Date(year, month, day + 7));
  }

  const targetMonthStart =
    cycle === 'monthly'
      ? new Date(year, month + 1, 1)
      : new Date(year + 1, month, 1);
  const targetYear = targetMonthStart.getFullYear();
  const targetMonth = targetMonthStart.getMonth();
  const maxDayInTargetMonth = new Date(
    targetYear,
    targetMonth + 1,
    0
  ).getDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);

  return toISODate(new Date(targetYear, targetMonth, clampedDay));
}

export async function getSubscriptions(
  db: SQLiteDatabase,
  filter?: SubscriptionFilter
): Promise<Subscription[]> {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter?.isActive !== undefined) {
    conditions.push('is_active = ?');
    params.push(filter.isActive ? 1 : 0);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.getAllAsync<Subscription>(
    `SELECT * FROM subscriptions ${where} ORDER BY is_active DESC, next_due_date ASC, created_at DESC`,
    params
  );
}

export async function getSubscriptionById(
  db: SQLiteDatabase,
  id: string
): Promise<Subscription | null> {
  return db.getFirstAsync<Subscription>(
    'SELECT * FROM subscriptions WHERE id = ?',
    [id]
  );
}

export async function createSubscription(
  db: SQLiteDatabase,
  input: CreateSubscriptionInput
): Promise<Subscription> {
  const id = generateId();
  const now = nowISO();

  await db.runAsync(
    `INSERT INTO subscriptions (
      id, name, amount, billing_cycle, next_due_date,
      category, source, is_active, reminder_days, note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
    [
      id,
      input.name,
      input.amount,
      input.billing_cycle,
      input.next_due_date,
      input.category ?? null,
      input.source ?? null,
      input.reminder_days ?? 3,
      input.note ?? null,
      now,
      now,
    ]
  );

  const created = await getSubscriptionById(db, id);
  if (!created) {
    throw new Error('Gagal menyimpan langganan.');
  }
  return created;
}

export async function updateSubscription(
  db: SQLiteDatabase,
  id: string,
  input: UpdateSubscriptionInput
): Promise<Subscription> {
  const existing = await getSubscriptionById(db, id);
  if (!existing) {
    throw new Error('Langganan tidak ditemukan.');
  }

  const now = nowISO();
  await db.runAsync(
    `UPDATE subscriptions SET
      name = ?,
      amount = ?,
      billing_cycle = ?,
      next_due_date = ?,
      category = ?,
      source = ?,
      is_active = ?,
      reminder_days = ?,
      note = ?,
      updated_at = ?
     WHERE id = ?`,
    [
      input.name ?? existing.name,
      input.amount ?? existing.amount,
      input.billing_cycle ?? existing.billing_cycle,
      input.next_due_date ?? existing.next_due_date,
      input.category !== undefined ? input.category : existing.category,
      input.source !== undefined ? input.source : existing.source,
      input.is_active !== undefined ? input.is_active : existing.is_active,
      input.reminder_days ?? existing.reminder_days,
      input.note !== undefined ? input.note : existing.note,
      now,
      id,
    ]
  );

  const updated = await getSubscriptionById(db, id);
  if (!updated) {
    throw new Error('Gagal memperbarui langganan.');
  }
  return updated;
}

export async function toggleSubscriptionActive(
  db: SQLiteDatabase,
  id: string,
  isActive: boolean
): Promise<Subscription> {
  return updateSubscription(db, id, { is_active: isActive ? 1 : 0 });
}

export async function markSubscriptionPaid(
  db: SQLiteDatabase,
  id: string
): Promise<Subscription> {
  const existing = await getSubscriptionById(db, id);
  if (!existing) {
    throw new Error('Langganan tidak ditemukan.');
  }

  const nextDue = advanceDueDate(existing.next_due_date, existing.billing_cycle);
  const updated = await updateSubscription(db, id, { next_due_date: nextDue });

  await createExpense(db, {
    amount: existing.amount,
    category: 'tagihan',
    source: existing.source,
    spent_at: todayISODate(),
    note: existing.name,
  });

  return updated;
}

export async function deleteSubscription(
  db: SQLiteDatabase,
  id: string
): Promise<void> {
  await db.runAsync('DELETE FROM subscriptions WHERE id = ?', [id]);
}
