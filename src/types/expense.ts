export type ExpenseCategory =
  | 'makan'
  | 'transport'
  | 'belanja'
  | 'tagihan'
  | 'hiburan'
  | 'kesehatan'
  | 'lainnya';

export interface Expense {
  id: string;
  amount: number;
  category: ExpenseCategory;
  source: string | null;
  spent_at: string;
  note: string | null;
  created_at: string;
}

export interface CreateExpenseInput {
  amount: number;
  category: ExpenseCategory;
  source?: string | null;
  spent_at: string;
  note?: string | null;
}

export const EXPENSE_CATEGORIES: {
  value: ExpenseCategory;
  label: string;
  icon: string;
}[] = [
  { value: 'makan', label: 'Makan', icon: 'restaurant-outline' },
  { value: 'transport', label: 'Transport', icon: 'car-outline' },
  { value: 'belanja', label: 'Belanja', icon: 'bag-handle-outline' },
  { value: 'tagihan', label: 'Tagihan', icon: 'receipt-outline' },
  { value: 'hiburan', label: 'Hiburan', icon: 'game-controller-outline' },
  { value: 'kesehatan', label: 'Kesehatan', icon: 'medkit-outline' },
  { value: 'lainnya', label: 'Lainnya', icon: 'ellipsis-horizontal-circle-outline' },
];
