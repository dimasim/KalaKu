import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  CreateWishlistInput,
  UpdateWishlistInput,
  Wishlist,
  WishlistPriority,
  WishlistStatus,
} from '../../types/wishlist';
import { generateId, nowISO } from '../../utils';

export interface WishlistFilter {
  priority?: WishlistPriority;
  status?: WishlistStatus;
}

export async function syncExpiredCooldowns(db: SQLiteDatabase): Promise<void> {
  const now = nowISO();
  await db.runAsync(
    `UPDATE wishlists
     SET status = 'ready', updated_at = ?
     WHERE status = 'waiting'
       AND cooldown_until IS NOT NULL
       AND cooldown_until <= ?`,
    [now, now]
  );
}

export async function getWishlists(
  db: SQLiteDatabase,
  filter?: WishlistFilter
): Promise<Wishlist[]> {
  await syncExpiredCooldowns(db);

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter?.priority) {
    conditions.push('priority = ?');
    params.push(filter.priority);
  }

  if (filter?.status) {
    conditions.push('status = ?');
    params.push(filter.status);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.getAllAsync<Wishlist>(
    `SELECT * FROM wishlists ${where}
     ORDER BY
       CASE status
         WHEN 'ready' THEN 0
         WHEN 'waiting' THEN 1
         WHEN 'purchased' THEN 2
         WHEN 'cancelled' THEN 3
         ELSE 4
       END,
       CASE priority
         WHEN 'high' THEN 0
         WHEN 'medium' THEN 1
         WHEN 'low' THEN 2
         ELSE 3
       END,
       created_at DESC`,
    params
  );
}

export async function getWishlistById(
  db: SQLiteDatabase,
  id: string
): Promise<Wishlist | null> {
  return db.getFirstAsync<Wishlist>('SELECT * FROM wishlists WHERE id = ?', [id]);
}

export async function createWishlist(
  db: SQLiteDatabase,
  input: CreateWishlistInput
): Promise<Wishlist> {
  const id = generateId();
  const now = nowISO();
  const estimatedPrice = input.estimated_price ?? 0;
  const priority: WishlistPriority = input.priority ?? 'medium';
  const status: WishlistStatus = input.status ?? 'waiting';

  await db.runAsync(
    `INSERT INTO wishlists (
      id, name, estimated_price, product_url, priority,
      cooldown_until, status, note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name,
      estimatedPrice,
      input.product_url ?? null,
      priority,
      input.cooldown_until ?? null,
      status,
      input.note ?? null,
      now,
      now,
    ]
  );

  return {
    id,
    name: input.name,
    estimated_price: estimatedPrice,
    product_url: input.product_url ?? null,
    priority,
    cooldown_until: input.cooldown_until ?? null,
    status,
    note: input.note ?? null,
    created_at: now,
    updated_at: now,
  };
}

export async function updateWishlist(
  db: SQLiteDatabase,
  id: string,
  input: UpdateWishlistInput
): Promise<void> {
  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  if (input.name !== undefined) {
    fields.push('name = ?');
    params.push(input.name);
  }
  if (input.estimated_price !== undefined) {
    fields.push('estimated_price = ?');
    params.push(input.estimated_price);
  }
  if (input.product_url !== undefined) {
    fields.push('product_url = ?');
    params.push(input.product_url);
  }
  if (input.priority !== undefined) {
    fields.push('priority = ?');
    params.push(input.priority);
  }
  if (input.cooldown_until !== undefined) {
    fields.push('cooldown_until = ?');
    params.push(input.cooldown_until);
  }
  if (input.status !== undefined) {
    fields.push('status = ?');
    params.push(input.status);
  }
  if (input.note !== undefined) {
    fields.push('note = ?');
    params.push(input.note);
  }

  if (fields.length === 0) return;

  fields.push('updated_at = ?');
  params.push(nowISO());
  params.push(id);

  await db.runAsync(`UPDATE wishlists SET ${fields.join(', ')} WHERE id = ?`, params);
}

export async function deleteWishlist(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM wishlists WHERE id = ?', [id]);
}
