import type { HabitWithStatus } from './habit';
import type { Note } from './note';
import type { Wishlist } from './wishlist';

export interface DashboardExpenseSummary {
  todayTotal: number;
  todayCount: number;
  monthTotal: number;
  monthLabel: string;
}

export type DashboardAttentionKind = 'subscription' | 'debt' | 'maintenance';

export type DashboardAttentionRoute =
  | '/finance/subscriptions'
  | '/finance/debts'
  | '/daily/maintenance';

export interface DashboardAttentionItem {
  id: string;
  kind: DashboardAttentionKind;
  title: string;
  subtitle: string;
  amount?: number;
  badgeLabel: string;
  badgeVariant: 'danger' | 'warning';
  urgencyScore: number;
  targetRoute: DashboardAttentionRoute;
}

export interface DashboardHabitOverview {
  totalActive: number;
  completedToday: number;
  items: HabitWithStatus[];
}

export interface DashboardDebtOverview {
  activeDebtRemaining: number;
  activeDebtCount: number;
  activeReceivableRemaining: number;
  activeReceivableCount: number;
}

export interface DashboardSinkingFundOverview {
  activeCount: number;
  completedCount: number;
  totalSaved: number;
  totalTarget: number;
  progressRatio: number;
}

export type DashboardReadyWishlistItem = Pick<
  Wishlist,
  'id' | 'name' | 'estimated_price' | 'priority'
>;

export interface DashboardWishlistOverview {
  readyCount: number;
  waitingCount: number;
  readyItems: DashboardReadyWishlistItem[];
}

export interface DashboardJobOverview {
  totalActiveProcess: number;
  appliedCount: number;
  interviewTestCount: number;
  offeringCount: number;
  savedCount: number;
}

export type DashboardPinnedNote = Pick<
  Note,
  'id' | 'title' | 'content' | 'updated_at'
>;

export interface DashboardData {
  expenses: DashboardExpenseSummary;
  attentionItems: DashboardAttentionItem[];
  totalAttentionCount: number;
  habits: DashboardHabitOverview;
  debts: DashboardDebtOverview;
  sinkingFunds: DashboardSinkingFundOverview;
  wishlists: DashboardWishlistOverview;
  jobs: DashboardJobOverview;
  pinnedNotes: DashboardPinnedNote[];
  hasAnyUserData: boolean;
}
