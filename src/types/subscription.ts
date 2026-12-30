export type BillingCycle = 'weekly' | 'monthly' | 'yearly';

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  billing_cycle: BillingCycle;
  next_due_date: string;
  category: string | null;
  source: string | null;
  is_active: number;
  reminder_days: number;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSubscriptionInput {
  name: string;
  amount: number;
  billing_cycle: BillingCycle;
  next_due_date: string;
  category?: string | null;
  source?: string | null;
  reminder_days?: number;
  note?: string | null;
}

export interface UpdateSubscriptionInput {
  name?: string;
  amount?: number;
  billing_cycle?: BillingCycle;
  next_due_date?: string;
  category?: string | null;
  source?: string | null;
  is_active?: number;
  reminder_days?: number;
  note?: string | null;
}

export const BILLING_CYCLES: { value: BillingCycle; label: string }[] = [
  { value: 'weekly', label: 'Mingguan' },
  { value: 'monthly', label: 'Bulanan' },
  { value: 'yearly', label: 'Tahunan' },
];
