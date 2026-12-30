export type SinkingFundTransactionType = 'deposit' | 'withdraw';

export interface SinkingFund {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  wishlist_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface SinkingFundWithWishlist extends SinkingFund {
  wishlist_name: string | null;
}

export interface CreateSinkingFundInput {
  name: string;
  target_amount: number;
  target_date?: string | null;
  wishlist_id?: string | null;
}

export interface UpdateSinkingFundInput {
  name?: string;
  target_amount?: number;
  target_date?: string | null;
  wishlist_id?: string | null;
}

export interface SinkingFundTransaction {
  id: string;
  fund_id: string;
  amount: number;
  type: SinkingFundTransactionType;
  source: string | null;
  transacted_at: string;
  note: string | null;
  created_at: string;
}

export interface CreateSinkingFundTransactionInput {
  fund_id: string;
  amount: number;
  type: SinkingFundTransactionType;
  source?: string | null;
  transacted_at: string;
  note?: string | null;
}
