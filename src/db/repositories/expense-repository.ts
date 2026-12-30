import type { SQLiteDatabase } from 'expo-sqlite';
import type { CreateExpenseInput, Expense, ExpenseCategory } from '../../types/expense';
import { generateId, nowISO } from '../../utils';

export interface ExpenseFilter {
  category?: ExpenseCategory;
  month?: string; // YYYY-MM
  limit?: number;
}

export interface CategorySummary {
  category: ExpenseCategory;
  total: number;
  count: number;
}

export interface ExpenseMonthlySummary {
  month: string;
  totalMonth: number;
  totalToday: number;
  byCategory: CategorySummary[];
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

  if (filter?.month) {
    conditions.push('spent_at LIKE ?');
    params.push(`${filter.month}-%`);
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
      id, amount, category, source, spent_at, note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.amount,
      input.category,
      input.source ?? null,
      input.spent_at,
      input.note ?? null,
      now,
    ]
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

export async function getExpenseSummaryByMonth(
  db: SQLiteDatabase,
  month: string,
  todayDate: string
): Promise<ExpenseMonthlySummary> {
  const monthPattern = `${month}-%`;

  const monthRow = await db.getFirstAsync<{ total: number | null }>(
    'SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE spent_at LIKE ?',
    [monthPattern]
  );

  const todayRow = await db.getFirstAsync<{ total: number | null }>(
    'SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE spent_at = ?',
    [todayDate]
  );

  const byCategory = await db.getAllAsync<CategorySummary>(
    `SELECT category, COALESCE(SUM(amount), 0) as total, COUNT(*) as count
     FROM expenses
     WHERE spent_at LIKE ?
     GROUP BY category
     ORDER BY total DESC`,
    [monthPattern]
  );

  return {
    month,
    totalMonth: monthRow?.total ?? 0,
    totalToday: todayRow?.total ?? 0,
    byCategory,
  };
}
