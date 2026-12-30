import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getActiveDebtTotalsRows,
  getDueDebtsRows,
  getDueSubscriptionsRows,
  getExpenseSummaryRow,
  getHasAnyUserData,
  getJobStatusCountsRows,
  getPinnedNotesRows,
  getReadyWishlistRows,
  getSinkingFundSummaryRow,
  getWishlistCountsRow,
} from '@/db/repositories/dashboard-repository';
import { listHabitsWithStatus } from '@/db/repositories/habit-repository';
import { listMaintenanceItems } from '@/db/repositories/maintenance-repository';
import { syncExpiredCooldowns } from '@/db/repositories/wishlist-repository';
import { attachMaintenanceStatus } from '@/services/maintenance-service';
import type {
  DashboardAttentionItem,
  DashboardData,
  DashboardDebtOverview,
  DashboardJobOverview,
  DashboardPinnedNote,
} from '@/types/dashboard';
import type { DebtPaymentCycle } from '@/types/debt';
import type { JobStatus } from '@/types/job';
import type { BillingCycle } from '@/types/subscription';
import { todayISODate, toISODate } from '@/utils/date';

const MAX_ATTENTION_ITEMS = 6;
const MAX_HABIT_ITEMS = 5;
const MAX_READY_WISHLIST_ITEMS = 3;
const MAX_PINNED_NOTES = 3;
const ATTENTION_HORIZON_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const SHORT_MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const FULL_MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  weekly: 'Mingguan',
  monthly: 'Bulanan',
  yearly: 'Tahunan',
};

const DEBT_CYCLE_LABELS: Record<Exclude<DebtPaymentCycle, 'none'>, string> = {
  weekly: 'Mingguan',
  monthly: 'Bulanan',
};

function parseLocalISODate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

function addDaysLocalISO(isoDate: string, deltaDays: number): string {
  const date = parseLocalISODate(isoDate);
  date.setDate(date.getDate() + deltaDays);
  return toISODate(date);
}

function diffDaysLocal(fromISO: string, toISO: string): number {
  const from = parseLocalISODate(fromISO);
  const to = parseLocalISODate(toISO);
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

export function getTimeGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

export function formatFullIndonesianDate(
  isoDate: string = todayISODate()
): string {
  const date = parseLocalISODate(isoDate);
  const dayName = DAY_NAMES_ID[date.getDay()] ?? '';
  const day = date.getDate();
  const monthName = SHORT_MONTH_NAMES_ID[date.getMonth()] ?? '';
  const year = date.getFullYear();
  return `${dayName}, ${day} ${monthName} ${year}`;
}

export function formatShortIndonesianDate(isoDate: string): string {
  const date = parseLocalISODate(isoDate);
  const day = date.getDate();
  const monthName = SHORT_MONTH_NAMES_ID[date.getMonth()] ?? '';
  return `${day} ${monthName}`;
}

export function formatMonthYearIndonesian(isoDate: string): string {
  const date = parseLocalISODate(isoDate);
  const monthName = FULL_MONTH_NAMES_ID[date.getMonth()] ?? '';
  return `${monthName} ${date.getFullYear()}`;
}

export function getPinnedNotePreview(
  note: DashboardPinnedNote,
  maxLength = 80
): string {
  const title = note.title?.trim();
  const firstContentLine =
    note.content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? '';

  const raw = title && title.length > 0 ? title : firstContentLine || 'Catatan';
  if (raw.length <= maxLength) {
    return raw;
  }
  return `${raw.slice(0, maxLength - 1).trimEnd()}…`;
}

function buildDueBadgeAndScore(daysUntilDue: number): {
  badgeLabel: string;
  badgeVariant: 'danger' | 'warning';
  urgencyScore: number;
} {
  if (daysUntilDue < 0) {
    const overdueDays = Math.abs(daysUntilDue);
    return {
      badgeLabel: `Lewat ${overdueDays} hr`,
      badgeVariant: 'danger',
      urgencyScore: -100 + daysUntilDue,
    };
  }

  if (daysUntilDue === 0) {
    return {
      badgeLabel: 'Hari ini!',
      badgeVariant: 'danger',
      urgencyScore: 0,
    };
  }

  return {
    badgeLabel: `H-${daysUntilDue}`,
    badgeVariant: 'warning',
    urgencyScore: 10 + daysUntilDue,
  };
}

export async function loadDashboardData(
  db: SQLiteDatabase,
  referenceDate: string = todayISODate()
): Promise<DashboardData> {
  await syncExpiredCooldowns(db);

  const monthPattern = `${referenceDate.slice(0, 7)}-%`;
  const horizonDate = addDaysLocalISO(referenceDate, ATTENTION_HORIZON_DAYS);

  const [
    expenseRow,
    dueSubscriptions,
    activeDebtRows,
    dueDebts,
    maintenanceItems,
    activeHabits,
    wishlistCounts,
    readyWishlists,
    sinkingFundRow,
    jobStatusRows,
    pinnedNotes,
    hasAnyUserData,
  ] = await Promise.all([
    getExpenseSummaryRow(db, referenceDate, monthPattern),
    getDueSubscriptionsRows(db, horizonDate),
    getActiveDebtTotalsRows(db),
    getDueDebtsRows(db, horizonDate),
    listMaintenanceItems(db),
    listHabitsWithStatus(db, { includeArchived: false, date: referenceDate }),
    getWishlistCountsRow(db),
    getReadyWishlistRows(db, MAX_READY_WISHLIST_ITEMS),
    getSinkingFundSummaryRow(db),
    getJobStatusCountsRows(db),
    getPinnedNotesRows(db, MAX_PINNED_NOTES),
    getHasAnyUserData(db),
  ]);

  const allAttentionItems: DashboardAttentionItem[] = [];

  for (const sub of dueSubscriptions) {
    const daysUntilDue = diffDaysLocal(referenceDate, sub.next_due_date);
    const { badgeLabel, badgeVariant, urgencyScore } =
      buildDueBadgeAndScore(daysUntilDue);
    const cycleLabel = BILLING_CYCLE_LABELS[sub.billing_cycle] ?? sub.billing_cycle;

    allAttentionItems.push({
      id: `sub-${sub.id}`,
      kind: 'subscription',
      title: sub.name,
      subtitle: `${cycleLabel} • Jatuh tempo ${formatShortIndonesianDate(sub.next_due_date)}`,
      amount: sub.amount,
      badgeLabel,
      badgeVariant,
      urgencyScore,
      targetRoute: '/finance/subscriptions',
    });
  }

  for (const debt of dueDebts) {
    if (debt.remaining_amount <= 0) continue;

    const daysUntilDue = diffDaysLocal(referenceDate, debt.due_date);
    const { badgeLabel, badgeVariant, urgencyScore } =
      buildDueBadgeAndScore(daysUntilDue);
    const kindLabel = debt.type === 'debt' ? 'Utang' : 'Piutang';
    const cycleSuffix =
      debt.payment_cycle && debt.payment_cycle !== 'none'
        ? ` (${DEBT_CYCLE_LABELS[debt.payment_cycle]})`
        : '';
    const dueAmount =
      debt.payment_cycle &&
      debt.payment_cycle !== 'none' &&
      debt.installment_amount !== null &&
      debt.installment_amount > 0
        ? Math.min(debt.installment_amount, debt.remaining_amount)
        : debt.remaining_amount;

    allAttentionItems.push({
      id: `debt-${debt.id}`,
      kind: 'debt',
      title: debt.party_name,
      subtitle: `${kindLabel}${cycleSuffix} • Jatuh tempo ${formatShortIndonesianDate(debt.due_date)}`,
      amount: dueAmount,
      badgeLabel,
      badgeVariant,
      urgencyScore,
      targetRoute: '/finance/debts',
    });
  }

  const maintenanceWithStatus = attachMaintenanceStatus(
    maintenanceItems,
    referenceDate
  );

  for (const item of maintenanceWithStatus) {
    const { status, summaryText, progressRatio } = item.statusInfo;
    if (status !== 'due' && status !== 'soon') continue;

    if (status === 'due') {
      allAttentionItems.push({
        id: `maint-${item.id}`,
        kind: 'maintenance',
        title: item.name,
        subtitle: summaryText,
        badgeLabel: 'Servis!',
        badgeVariant: 'danger',
        urgencyScore: -50 - progressRatio,
        targetRoute: '/daily/maintenance',
      });
    } else {
      allAttentionItems.push({
        id: `maint-${item.id}`,
        kind: 'maintenance',
        title: item.name,
        subtitle: summaryText,
        badgeLabel: 'Segera',
        badgeVariant: 'warning',
        urgencyScore: 14 - progressRatio,
        targetRoute: '/daily/maintenance',
      });
    }
  }

  allAttentionItems.sort((a, b) => {
    if (a.urgencyScore !== b.urgencyScore) {
      return a.urgencyScore - b.urgencyScore;
    }
    return (b.amount ?? 0) - (a.amount ?? 0);
  });

  const sortedHabits = [...activeHabits].sort((a, b) => {
    if (a.completedToday !== b.completedToday) {
      return a.completedToday ? 1 : -1;
    }
    if (b.currentStreak !== a.currentStreak) {
      return b.currentStreak - a.currentStreak;
    }
    return b.created_at.localeCompare(a.created_at);
  });

  const completedTodayCount = activeHabits.filter((h) => h.completedToday).length;

  const debtOverview: DashboardDebtOverview = {
    activeDebtRemaining: 0,
    activeDebtCount: 0,
    activeReceivableRemaining: 0,
    activeReceivableCount: 0,
  };

  for (const row of activeDebtRows) {
    if (row.type === 'debt') {
      debtOverview.activeDebtRemaining = row.total_remaining;
      debtOverview.activeDebtCount = row.active_count;
    } else if (row.type === 'receivable') {
      debtOverview.activeReceivableRemaining = row.total_remaining;
      debtOverview.activeReceivableCount = row.active_count;
    }
  }

  const sfProgressRatio =
    sinkingFundRow.total_target > 0
      ? Math.min(
          1,
          Math.max(0, sinkingFundRow.total_saved / sinkingFundRow.total_target)
        )
      : 0;

  const jobCountsMap = new Map<JobStatus, number>();
  for (const row of jobStatusRows) {
    jobCountsMap.set(row.status, row.count);
  }

  const appliedCount = jobCountsMap.get('applied') ?? 0;
  const interviewTestCount =
    (jobCountsMap.get('hr_interview') ?? 0) +
    (jobCountsMap.get('technical_test') ?? 0) +
    (jobCountsMap.get('user_interview') ?? 0);
  const offeringCount = jobCountsMap.get('offering') ?? 0;
  const savedCount = jobCountsMap.get('saved') ?? 0;

  const jobOverview: DashboardJobOverview = {
    totalActiveProcess: appliedCount + interviewTestCount + offeringCount,
    appliedCount,
    interviewTestCount,
    offeringCount,
    savedCount,
  };

  return {
    expenses: {
      todayTotal: expenseRow.today_total,
      todayCount: expenseRow.today_count,
      monthTotal: expenseRow.month_total,
      monthLabel: formatMonthYearIndonesian(referenceDate),
    },
    attentionItems: allAttentionItems.slice(0, MAX_ATTENTION_ITEMS),
    totalAttentionCount: allAttentionItems.length,
    habits: {
      totalActive: activeHabits.length,
      completedToday: completedTodayCount,
      items: sortedHabits.slice(0, MAX_HABIT_ITEMS),
    },
    debts: debtOverview,
    sinkingFunds: {
      activeCount: sinkingFundRow.active_count,
      completedCount: sinkingFundRow.completed_count,
      totalSaved: sinkingFundRow.total_saved,
      totalTarget: sinkingFundRow.total_target,
      progressRatio: sfProgressRatio,
    },
    wishlists: {
      readyCount: wishlistCounts.ready_count,
      waitingCount: wishlistCounts.waiting_count,
      readyItems: readyWishlists,
    },
    jobs: jobOverview,
    pinnedNotes,
    hasAnyUserData,
  };
}
