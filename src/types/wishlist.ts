export type WishlistPriority = 'low' | 'medium' | 'high';

export type WishlistStatus = 'waiting' | 'ready' | 'purchased' | 'cancelled';

export interface Wishlist {
  id: string;
  name: string;
  estimated_price: number;
  product_url: string | null;
  priority: WishlistPriority;
  cooldown_until: string | null;
  status: WishlistStatus;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateWishlistInput {
  name: string;
  estimated_price?: number;
  product_url?: string | null;
  priority?: WishlistPriority;
  cooldown_until?: string | null;
  status?: WishlistStatus;
  note?: string | null;
}

export interface UpdateWishlistInput {
  name?: string;
  estimated_price?: number;
  product_url?: string | null;
  priority?: WishlistPriority;
  cooldown_until?: string | null;
  status?: WishlistStatus;
  note?: string | null;
}
