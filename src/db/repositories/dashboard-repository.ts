import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  DashboardPinnedNote,
  DashboardReadyWishlistItem,
} from '@/types/dashboard';
import type { DebtPaymentCycle, DebtStatus, DebtType } from '@/types/debt';
import type { JobStatus } from '@/types/job';
import type { BillingCycle } from '@/types/subscription';

export interface ExpenseSummaryRow {
  today_total: number;
  today_count: number;
  month_total: number;
}

export interface DueSubscriptionRow {
  id: string;
  name: string;
  amount: number;
  billing_cycle: BillingCycle;
  next_due_date: string;
  category: string | null;
  source: string | null;
}

export interface ActiveDebtTotalRow {
  type: DebtType;
  active_count: number;
  total_remaining: number;
}

export interface DueDebtRow {
  id: string;
  party_name: string;
  type: DebtType;
  amount: number;
  due_date: string;
  status: DebtStatus;
  payment_cycle: DebtPaymentCycle;
  installment_amount: number | null;
  remaining_amount: number;
}

export interface WishlistCountsRow {
  ready_count: number;
  waiting_count: number;
}

export interface SinkingFundSummaryRow {
  active_count: number;
  completed_count: number;
  total_saved: number;
  total_target: number;
}

export interface JobStatusCountRow {
  status: JobStatus;
  count: number;
}

/**
 * Q1 — Ringkasan pengeluaran hari ini & bulan berjalan dalam satu kali baca.
 */
export async function getExpenseSummaryRow(
  db: SQLiteDatabase,
  today: string,
  monthPattern: string
): Promise<ExpenseSummaryRow> {
  const row = await db.getFirstAsync<ExpenseSummaryRow>(
    `SELECT
       COALESCE(SUM(CASE WHEN spent_at = ? THEN amount ELSE 0 END), 0) AS today_total,
       COALESCE(SUM(CASE WHEN spent_at = ? THEN 1 ELSE 0 END), 0) AS today_count,
       COALESCE(SUM(amount), 0) AS month_total
     FROM expenses
     WHERE spent_at LIKE ?`,
    [today, today, monthPattern]
  );

  return (
    row ?? {
      today_total: 0,
      today_count: 0,
      month_total: 0,
    }
  );
}

/**
 * Q2 — Subscriptions aktif yang sudah lewat jatuh tempo atau jatuh tempo <= H+7.
 */
export async function getDueSubscriptionsRows(
  db: SQLiteDatabase,
  horizonDate: string
): Promise<DueSubscriptionRow[]> {
  return db.getAllAsync<DueSubscriptionRow>(
    `SELECT
       id, name, amount, billing_cycle, next_due_date, category, source
     FROM subscriptions
     WHERE is_active = 1
       AND next_due_date <= ?
     ORDER BY next_due_date ASC, amount DESC`,
    [horizonDate]
  );
}

/**
 * Q3a — Total sisa utang vs piutang aktif tanpa N+1 query.
 */
export async function getActiveDebtTotalsRows(
  db: SQLiteDatabase
): Promise<ActiveDebtTotalRow[]> {
  return db.getAllAsync<ActiveDebtTotalRow>(
    `SELECT
       d.type,
       COUNT(*) AS active_count,
       COALESCE(SUM(MAX(0, d.amount - COALESCE(p.total_paid, 0))), 0) AS total_remaining
     FROM debts d
     LEFT JOIN (
       SELECT debt_id, SUM(amount) AS total_paid
       FROM debt_payments
       GROUP BY debt_id
     ) p ON p.debt_id = d.id
     WHERE d.status IN ('unpaid', 'partial')
     GROUP BY d.type`
  );
}

/**
 * Q3b — Daftar utang/piutang aktif yang memiliki due_date <= H+7 atau overdue.
 */
export async function getDueDebtsRows(
  db: SQLiteDatabase,
  horizonDate: string
): Promise<DueDebtRow[]> {
  return db.getAllAsync<DueDebtRow>(
    `SELECT
       d.id,
       d.party_name,
       d.type,
       d.amount,
       d.due_date,
       d.status,
       d.payment_cycle,
       d.installment_amount,
       MAX(0, d.amount - COALESCE(p.total_paid, 0)) AS remaining_amount
     FROM debts d
     LEFT JOIN (
       SELECT debt_id, SUM(amount) AS total_paid
       FROM debt_payments
       GROUP BY debt_id
     ) p ON p.debt_id = d.id
     WHERE d.status IN ('unpaid', 'partial')
       AND d.due_date IS NOT NULL
       AND d.due_date <= ?
     ORDER BY d.due_date ASC, remaining_amount DESC`,
    [horizonDate]
  );
}

/**
 * Q6a — Jumlah wishlist berstatus 'ready' dan 'waiting'.
 */
export async function getWishlistCountsRow(
  db: SQLiteDatabase
): Promise<WishlistCountsRow> {
  const row = await db.getFirstAsync<WishlistCountsRow>(
    `SELECT
       COALESCE(SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END), 0) AS ready_count,
       COALESCE(SUM(CASE WHEN status = 'waiting' THEN 1 ELSE 0 END), 0) AS waiting_count
     FROM wishlists
     WHERE status IN ('ready', 'waiting')`
  );

  return (
    row ?? {
      ready_count: 0,
      waiting_count: 0,
    }
  );
}

/**
 * Q6b — Daftar teratas wishlist yang sudah 'ready' (Impulsive Cooler selesai).
 */
export async function getReadyWishlistRows(
  db: SQLiteDatabase,
  limit = 3
): Promise<DashboardReadyWishlistItem[]> {
  return db.getAllAsync<DashboardReadyWishlistItem>(
    `SELECT id, name, estimated_price, priority
     FROM wishlists
     WHERE status = 'ready'
     ORDER BY
       CASE priority
         WHEN 'high' THEN 0
         WHEN 'medium' THEN 1
         WHEN 'low' THEN 2
         ELSE 3
       END,
       updated_at DESC
     LIMIT ?`,
    [limit]
  );
}

/**
 * Q7 — Ringkasan progres agregat Sinking Funds.
 */
export async function getSinkingFundSummaryRow(
  db: SQLiteDatabase
): Promise<SinkingFundSummaryRow> {
  const row = await db.getFirstAsync<SinkingFundSummaryRow>(
    `SELECT
       COUNT(*) AS active_count,
       COALESCE(SUM(CASE WHEN current_amount >= target_amount AND target_amount > 0 THEN 1 ELSE 0 END), 0) AS completed_count,
       COALESCE(SUM(current_amount), 0) AS total_saved,
       COALESCE(SUM(target_amount), 0) AS total_target
     FROM sinking_funds`
  );

  return (
    row ?? {
      active_count: 0,
      completed_count: 0,
      total_saved: 0,
      total_target: 0,
    }
  );
}

/**
 * Q8 — Jumlah lamaran kerja per status.
 */
export async function getJobStatusCountsRows(
  db: SQLiteDatabase
): Promise<JobStatusCountRow[]> {
  return db.getAllAsync<JobStatusCountRow>(
    `SELECT status, COUNT(*) AS count
     FROM jobs
     GROUP BY status`
  );
}

/**
 * Q9 — Catatan cepat yang disematkan (is_pinned = 1).
 */
export async function getPinnedNotesRows(
  db: SQLiteDatabase,
  limit = 3
): Promise<DashboardPinnedNote[]> {
  return db.getAllAsync<DashboardPinnedNote>(
    `SELECT id, title, content, updated_at
     FROM notes
     WHERE is_pinned = 1
     ORDER BY updated_at DESC
     LIMIT ?`,
    [limit]
  );
}

/**
 * Mengecek secara ringan apakah sudah ada minimal 1 baris data buatan user
 * di salah satu tabel fitur utama (mengabaikan tabel seed `sinking_fund_sources`).
 */
export async function getHasAnyUserData(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ has_data: number }>(
    `SELECT (
       EXISTS(SELECT 1 FROM expenses LIMIT 1) OR
       EXISTS(SELECT 1 FROM debts LIMIT 1) OR
       EXISTS(SELECT 1 FROM subscriptions LIMIT 1) OR
       EXISTS(SELECT 1 FROM sinking_funds LIMIT 1) OR
       EXISTS(SELECT 1 FROM wishlists LIMIT 1) OR
       EXISTS(SELECT 1 FROM jobs LIMIT 1) OR
       EXISTS(SELECT 1 FROM habits LIMIT 1) OR
       EXISTS(SELECT 1 FROM maintenance_items LIMIT 1) OR
       EXISTS(SELECT 1 FROM notes LIMIT 1)
     ) AS has_data`
  );

  return Boolean(row && row.has_data === 1);
}
