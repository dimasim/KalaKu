import type { SQLiteDatabase } from 'expo-sqlite';
import {
  createDebtPayment,
  deleteDebtPayment,
  getAllDebts,
  getDebtById,
  getTotalPaidByDebtId,
  updateDebt,
  type DebtFilter,
} from '../db/repositories/debt-repository';
import { createExpense } from '../db/repositories/expense-repository';
import type {
  CreateDebtPaymentInput,
  DebtPayment,
  DebtPaymentCycle,
  DebtStatus,
  DebtWithSummary,
} from '../types/debt';
import { formatRupiah } from '../utils/currency';
import { toISODate } from '../utils/date';

export function computeDebtStatus(
  totalAmount: number,
  totalPaid: number
): DebtStatus {
  if (totalPaid <= 0) {
    return 'unpaid';
  }
  if (totalPaid >= totalAmount) {
    return 'paid';
  }
  return 'partial';
}

export function computeRemainingAmount(
  totalAmount: number,
  totalPaid: number
): number {
  return Math.max(0, totalAmount - totalPaid);
}

/**
 * Memajukan tanggal jatuh tempo sebesar +7 hari (weekly) atau +1 bulan (monthly)
 * dengan pembatasan akhir bulan (mis. 31 Jan -> 28/29 Feb).
 */
export function advanceDebtDueDate(
  isoDate: string,
  cycle: DebtPaymentCycle
): string {
  if (cycle === 'none') {
    return isoDate;
  }

  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const day = Number(dStr);

  if (
    Number.isNaN(year) ||
    Number.isNaN(monthIndex) ||
    Number.isNaN(day)
  ) {
    return isoDate;
  }

  if (cycle === 'weekly') {
    return toISODate(new Date(year, monthIndex, day + 7));
  }

  const targetMonthStart = new Date(year, monthIndex + 1, 1);
  const targetYear = targetMonthStart.getFullYear();
  const targetMonth = targetMonthStart.getMonth();
  const maxDayInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);

  return toISODate(new Date(targetYear, targetMonth, clampedDay));
}

/**
 * Menghitung saran nominal pembayaran cicilan berdasarkan sisa utang
 * dan pengaturan `installment_amount` per periode.
 */
export function getSuggestedDebtPaymentAmount(
  debt: Pick<
    DebtWithSummary,
    'remaining_amount' | 'payment_cycle' | 'installment_amount'
  >
): number {
  if (debt.remaining_amount <= 0) {
    return 0;
  }
  if (
    debt.payment_cycle !== 'none' &&
    debt.installment_amount !== null &&
    debt.installment_amount > 0
  ) {
    return Math.min(debt.installment_amount, debt.remaining_amount);
  }
  return debt.remaining_amount;
}

export async function syncDebtStatus(
  db: SQLiteDatabase,
  debtId: string
): Promise<DebtWithSummary | null> {
  const debt = await getDebtById(db, debtId);
  if (!debt) {
    return null;
  }

  const totalPaid = await getTotalPaidByDebtId(db, debtId);
  const nextStatus = computeDebtStatus(debt.amount, totalPaid);

  const updated =
    nextStatus !== debt.status
      ? (await updateDebt(db, debtId, { status: nextStatus })) ?? debt
      : debt;

  return {
    ...updated,
    total_paid: totalPaid,
    remaining_amount: computeRemainingAmount(updated.amount, totalPaid),
  };
}

export async function getDebtWithSummary(
  db: SQLiteDatabase,
  debtId: string
): Promise<DebtWithSummary | null> {
  const debt = await getDebtById(db, debtId);
  if (!debt) {
    return null;
  }

  const totalPaid = await getTotalPaidByDebtId(db, debtId);
  return {
    ...debt,
    total_paid: totalPaid,
    remaining_amount: computeRemainingAmount(debt.amount, totalPaid),
  };
}

export async function listDebtsWithSummary(
  db: SQLiteDatabase,
  filter?: DebtFilter
): Promise<DebtWithSummary[]> {
  const debts = await getAllDebts(db, filter);
  return Promise.all(
    debts.map(async (debt) => {
      const totalPaid = await getTotalPaidByDebtId(db, debt.id);
      return {
        ...debt,
        total_paid: totalPaid,
        remaining_amount: computeRemainingAmount(debt.amount, totalPaid),
      };
    })
  );
}

export async function recordDebtPayment(
  db: SQLiteDatabase,
  input: CreateDebtPaymentInput
): Promise<{
  payment: DebtPayment;
  debt: DebtWithSummary | null;
  advancedDueDate: string | null;
}> {
  if (input.amount <= 0) {
    throw new Error('Nominal pembayaran harus lebih dari Rp 0.');
  }

  const current = await getDebtWithSummary(db, input.debt_id);
  if (!current) {
    throw new Error('Catatan utang/piutang tidak ditemukan.');
  }
  if (input.amount > current.remaining_amount) {
    throw new Error(
      `Nominal pembayaran melebihi sisa tagihan (${formatRupiah(current.remaining_amount)}).`
    );
  }

  const payment = await createDebtPayment(db, input);
  let debt = await syncDebtStatus(db, input.debt_id);
  let advancedDueDate: string | null = null;

  if (
    debt &&
    debt.status !== 'paid' &&
    debt.payment_cycle !== 'none' &&
    debt.due_date
  ) {
    const nextDueDate = advanceDebtDueDate(debt.due_date, debt.payment_cycle);
    if (nextDueDate !== debt.due_date) {
      const updated = await updateDebt(db, debt.id, { due_date: nextDueDate });
      if (updated) {
        debt = {
          ...updated,
          total_paid: debt.total_paid,
          remaining_amount: debt.remaining_amount,
        };
        advancedDueDate = nextDueDate;
      }
    }
  }

  if (debt && debt.type === 'debt') {
    const note = input.note
      ? `Cicilan utang (${debt.party_name}): ${input.note}`
      : `Cicilan utang: ${debt.party_name}`;
    await createExpense(db, {
      amount: input.amount,
      category: 'tagihan',
      source: input.source ?? debt.source ?? null,
      spent_at: input.paid_at,
      note,
    });
  }

  return { payment, debt, advancedDueDate };
}

export async function removeDebtPayment(
  db: SQLiteDatabase,
  paymentId: string,
  debtId: string
): Promise<DebtWithSummary | null> {
  await deleteDebtPayment(db, paymentId);
  return syncDebtStatus(db, debtId);
}
