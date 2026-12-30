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
  DebtStatus,
  DebtWithSummary,
} from '../types/debt';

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
): Promise<{ payment: DebtPayment; debt: DebtWithSummary | null }> {
  const payment = await createDebtPayment(db, input);
  const debt = await syncDebtStatus(db, input.debt_id);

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

  return { payment, debt };
}

export async function removeDebtPayment(
  db: SQLiteDatabase,
  paymentId: string,
  debtId: string
): Promise<DebtWithSummary | null> {
  await deleteDebtPayment(db, paymentId);
  return syncDebtStatus(db, debtId);
}
