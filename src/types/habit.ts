export type HabitFrequency = 'daily' | 'weekly';

export interface Habit {
  id: string;
  name: string;
  frequency: HabitFrequency;
  is_archived: number; // 0 = aktif, 1 = arsip
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  completed_date: string; // YYYY-MM-DD
  created_at: string;
}

export interface HabitWithStatus extends Habit {
  completedToday: boolean;
  currentStreak: number;
  totalCompletions: number;
}

export interface CreateHabitInput {
  name: string;
  frequency?: HabitFrequency;
}

export interface UpdateHabitInput {
  name?: string;
  frequency?: HabitFrequency;
  is_archived?: number;
}
