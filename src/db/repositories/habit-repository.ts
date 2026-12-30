import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  CreateHabitInput,
  Habit,
  HabitFrequency,
  HabitLog,
  HabitWithStatus,
  UpdateHabitInput,
} from '@/types/habit';
import { nowISO, todayISODate, toISODate } from '@/utils/date';
import { generateId } from '@/utils/uuid';

function parseISODateLocal(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function shiftDays(isoDate: string, deltaDays: number): string {
  const date = parseISODateLocal(isoDate);
  date.setDate(date.getDate() + deltaDays);
  return toISODate(date);
}

function getWeekStartISO(isoDate: string): string {
  const date = parseISODateLocal(isoDate);
  const day = date.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMonday);
  return toISODate(date);
}

/**
 * Menghitung streak berturut-turut dari daftar tanggal selesai (`YYYY-MM-DD`).
 * Jika hari/minggu ini belum dicentang, streak tetap dihitung dari kemarin/minggu lalu.
 */
export function calculateStreak(
  completedDates: string[],
  frequency: HabitFrequency,
  referenceDate: string = todayISODate()
): number {
  if (completedDates.length === 0) return 0;

  if (frequency === 'weekly') {
    const weekSet = new Set(completedDates.map(getWeekStartISO));
    let cursor = getWeekStartISO(referenceDate);

    if (!weekSet.has(cursor)) {
      const prevWeek = shiftDays(cursor, -7);
      if (!weekSet.has(prevWeek)) return 0;
      cursor = prevWeek;
    }

    let streak = 0;
    while (weekSet.has(cursor)) {
      streak += 1;
      cursor = shiftDays(cursor, -7);
    }
    return streak;
  }

  const dateSet = new Set(completedDates);
  let cursor = referenceDate;

  if (!dateSet.has(cursor)) {
    const yesterday = shiftDays(cursor, -1);
    if (!dateSet.has(yesterday)) return 0;
    cursor = yesterday;
  }

  let streak = 0;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = shiftDays(cursor, -1);
  }
  return streak;
}

export async function listHabitsWithStatus(
  db: SQLiteDatabase,
  options?: { includeArchived?: boolean; date?: string }
): Promise<HabitWithStatus[]> {
  const targetDate = options?.date ?? todayISODate();
  const whereClause = options?.includeArchived ? '' : 'WHERE is_archived = 0';

  const habits = await db.getAllAsync<Habit>(
    `SELECT * FROM habits ${whereClause} ORDER BY is_archived ASC, created_at DESC`
  );

  if (habits.length === 0) return [];

  const logs = await db.getAllAsync<Pick<HabitLog, 'habit_id' | 'completed_date'>>(
    'SELECT habit_id, completed_date FROM habit_logs ORDER BY completed_date DESC'
  );

  const logsByHabit = new Map<string, string[]>();
  for (const log of logs) {
    const list = logsByHabit.get(log.habit_id);
    if (list) {
      list.push(log.completed_date);
    } else {
      logsByHabit.set(log.habit_id, [log.completed_date]);
    }
  }

  return habits.map((habit) => {
    const dates = logsByHabit.get(habit.id) ?? [];
    return {
      ...habit,
      completedToday: dates.includes(targetDate),
      currentStreak: calculateStreak(dates, habit.frequency, targetDate),
      totalCompletions: dates.length,
    };
  });
}

export async function createHabit(db: SQLiteDatabase, input: CreateHabitInput): Promise<Habit> {
  const now = nowISO();
  const habit: Habit = {
    id: generateId(),
    name: input.name.trim(),
    frequency: input.frequency ?? 'daily',
    is_archived: 0,
    created_at: now,
    updated_at: now,
  };

  await db.runAsync(
    `INSERT INTO habits (id, name, frequency, is_archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      habit.id,
      habit.name,
      habit.frequency,
      habit.is_archived,
      habit.created_at,
      habit.updated_at,
    ]
  );

  return habit;
}

export async function updateHabit(
  db: SQLiteDatabase,
  id: string,
  input: UpdateHabitInput
): Promise<Habit | null> {
  const existing = await db.getFirstAsync<Habit>('SELECT * FROM habits WHERE id = ?', [id]);
  if (!existing) return null;

  const updated: Habit = {
    ...existing,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    frequency: input.frequency ?? existing.frequency,
    is_archived: input.is_archived ?? existing.is_archived,
    updated_at: nowISO(),
  };

  await db.runAsync(
    `UPDATE habits
     SET name = ?, frequency = ?, is_archived = ?, updated_at = ?
     WHERE id = ?`,
    [updated.name, updated.frequency, updated.is_archived, updated.updated_at, id]
  );

  return updated;
}

export async function archiveHabit(
  db: SQLiteDatabase,
  id: string,
  archived = true
): Promise<void> {
  await db.runAsync(
    'UPDATE habits SET is_archived = ?, updated_at = ? WHERE id = ?',
    [archived ? 1 : 0, nowISO(), id]
  );
}

export async function deleteHabit(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM habits WHERE id = ?', [id]);
}

export async function toggleHabitCompletion(
  db: SQLiteDatabase,
  habitId: string,
  date: string = todayISODate()
): Promise<boolean> {
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM habit_logs WHERE habit_id = ? AND completed_date = ?',
    [habitId, date]
  );

  if (existing) {
    await db.runAsync('DELETE FROM habit_logs WHERE id = ?', [existing.id]);
    return false;
  }

  await db.runAsync(
    `INSERT INTO habit_logs (id, habit_id, completed_date, created_at)
     VALUES (?, ?, ?, ?)`,
    [generateId(), habitId, date, nowISO()]
  );
  return true;
}
