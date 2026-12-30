export type DebtType = 'debt' | 'receivable';

export type DebtStatus = 'unpaid' | 'partial' | 'paid';

export type DebtPaymentCycle = 'none' | 'weekly' | 'monthly';

export const DEBT_PAYMENT_CYCLES: readonly {
  value: DebtPaymentCycle;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'none', label: 'Bebas / Sekali Bayar', shortLabel: 'Sekali Bayar' },
  { value: 'weekly', label: 'Mingguan', shortLabel: 'Mingguan' },
  { value: 'monthly', label: 'Bulanan', shortLabel: 'Bulanan' },
];

export interface Debt {
  id: string;
  party_name: string;
  amount: number;
  type: DebtType;
  source: string | null;
  transaction_date: string;
  due_date: string | null;
  payment_cycle: DebtPaymentCycle;
  installment_amount: number | null;
  note: string | null;
  status: DebtStatus;
  created_at: string;
  updated_at: string;
}

export interface DebtPayment {
  id: string;
  debt_id: string;
  amount: number;
  source: string | null;
  paid_at: string;
  note: string | null;
  created_at: string;
}

export interface CreateDebtInput {
  party_name: string;
  amount: number;
  type: DebtType;
  source?: string | null;
  transaction_date: string;
  due_date?: string | null;
  payment_cycle?: DebtPaymentCycle;
  installment_amount?: number | null;
  note?: string | null;
}

export interface UpdateDebtInput {
  party_name?: string;
  amount?: number;
  type?: DebtType;
  source?: string | null;
  transaction_date?: string;
  due_date?: string | null;
  payment_cycle?: DebtPaymentCycle;
  installment_amount?: number | null;
  note?: string | null;
  status?: DebtStatus;
}

export interface CreateDebtPaymentInput {
  debt_id: string;
  amount: number;
  source?: string | null;
  paid_at: string;
  note?: string | null;
}

export interface DebtWithSummary extends Debt {
  total_paid: number;
  remaining_amount: number;
}
