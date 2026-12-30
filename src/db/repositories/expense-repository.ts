import type { SQLiteDatabase } from 'expo-sqlite';
import type { CreateExpenseInput, Expense, ExpenseCategory } from '../../types/expense';
import { generateId, nowISO } from '../../utils';

export interface ExpenseFilter {
  category?: ExpenseCategory;
  limit?: number;
}

export async function getRecentExpenses(
  db: SQLiteDatabase,
  filter?: ExpenseFilter
): Promise<Expense[]> {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter?.category) {
    conditions.push('category = ?');
    params.push(filter.category);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limitClause = filter?.limit ? `LIMIT ?` : '';
  if (filter?.limit) {
    params.push(filter.limit);
  }

  return db.getAllAsync<Expense>(
    `SELECT * FROM expenses ${where} ORDER BY spent_at DESC, created_at DESC ${limitClause}`,
    params
  );
}

export async function getExpenseById(
  db: SQLiteDatabase,
  id: string
): Promise<Expense | null> {
  return db.getFirstAsync<Expense>('SELECT * FROM expenses WHERE id = ?', [id]);
}

export async function createExpense(
  db: SQLiteDatabase,
  input: CreateExpenseInput
): Promise<Expense> {
  const id = generateId();
  const now = nowISO();

  await db.runAsync(
    `INSERT INTO expenses (
      id, amount, category, spent_at, note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    [id, input.amount, input.category, input.spent_at, input.note ?? null, now]
  );

  const created = await getExpenseById(db, id);
  if (!created) {
    throw new Error('Gagal menyimpan pengeluaran.');
  }
  return created;
}

export async function deleteExpense(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM expenses WHERE id = ?', [id]);
}
