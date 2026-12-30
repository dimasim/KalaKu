import type {
  MaintenanceItem,
  MaintenanceItemWithStatus,
  MaintenanceStatus,
  MaintenanceStatusInfo,
} from '@/types/maintenance';
import { todayISODate, toISODate } from '@/utils/date';

const SOON_THRESHOLD_RATIO = 0.85;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const STATUS_PRIORITY: Record<MaintenanceStatus, number> = {
  due: 0,
  soon: 1,
  safe: 2,
};

const STATUS_LABELS: Record<MaintenanceStatus, string> = {
  safe: 'Aman',
  soon: 'Segera',
  due: 'Waktunya Servis',
};

function parseLocalDate(isoDate: string): Date | null {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return null;
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function diffDays(fromISO: string, toISO: string): number | null {
  const from = parseLocalDate(fromISO);
  const to = parseLocalDate(toISO);
  if (!from || !to) return null;
  return Math.floor((to.getTime() - from.getTime()) / MS_PER_DAY);
}

function addDaysISO(fromISO: string, days: number): string | null {
  const from = parseLocalDate(fromISO);
  if (!from) return null;
  from.setDate(from.getDate() + days);
  return toISODate(from);
}

function statusFromRatio(ratio: number, remaining: number): MaintenanceStatus {
  if (remaining <= 0) return 'due';
  if (ratio >= SOON_THRESHOLD_RATIO) return 'soon';
  return 'safe';
}

function pickMoreUrgent(
  a: MaintenanceStatus | null,
  b: MaintenanceStatus | null
): MaintenanceStatus {
  if (!a && !b) return 'safe';
  if (!a) return b as MaintenanceStatus;
  if (!b) return a;
  return STATUS_PRIORITY[a] <= STATUS_PRIORITY[b] ? a : b;
}

export function formatKm(km: number): string {
  return `${Math.round(km)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')} km`;
}

/**
 * Menghitung status perawatan (Aman / Segera / Waktunya Servis) berdasarkan
 * pemakaian KM dan/atau selisih hari sejak servis terakhir.
 */
export function calculateMaintenanceStatus(
  item: MaintenanceItem,
  referenceDate: string = todayISODate()
): MaintenanceStatusInfo {
  let kmUsed: number | null = null;
  let kmRemaining: number | null = null;
  let nextServiceKm: number | null = null;
  let kmRatio = 0;
  let kmStatus: MaintenanceStatus | null = null;

  if (
    item.interval_km !== null &&
    item.interval_km > 0 &&
    item.last_service_km !== null
  ) {
    nextServiceKm = item.last_service_km + item.interval_km;
    if (item.current_km !== null) {
      kmUsed = Math.max(0, item.current_km - item.last_service_km);
      kmRemaining = item.interval_km - kmUsed;
      kmRatio = Math.min(1.2, kmUsed / item.interval_km);
      kmStatus = statusFromRatio(kmRatio, kmRemaining);
    }
  }

  let daysElapsed: number | null = null;
  let daysRemaining: number | null = null;
  let nextServiceDate: string | null = null;
  let daysRatio = 0;
  let daysStatus: MaintenanceStatus | null = null;

  if (
    item.interval_days !== null &&
    item.interval_days > 0 &&
    item.last_service_date !== null
  ) {
    nextServiceDate = addDaysISO(item.last_service_date, item.interval_days);
    const diff = diffDays(item.last_service_date, referenceDate);
    if (diff !== null) {
      daysElapsed = Math.max(0, diff);
      daysRemaining = item.interval_days - daysElapsed;
      daysRatio = Math.min(1.2, daysElapsed / item.interval_days);
      daysStatus = statusFromRatio(daysRatio, daysRemaining);
    }
  }

  const status = pickMoreUrgent(kmStatus, daysStatus);
  const progressRatio = Math.min(1, Math.max(0, Math.max(kmRatio, daysRatio)));

  const parts: string[] = [];
  if (kmRemaining !== null) {
    parts.push(
      kmRemaining <= 0
        ? `Lewat ${formatKm(Math.abs(kmRemaining))}`
        : `Sisa ${formatKm(kmRemaining)}`
    );
  } else if (nextServiceKm !== null) {
    parts.push(`Target ${formatKm(nextServiceKm)}`);
  }

  if (daysRemaining !== null) {
    parts.push(
      daysRemaining <= 0
        ? `Lewat ${Math.abs(daysRemaining)} hari`
        : `${daysRemaining} hari lagi`
    );
  }

  const summaryText =
    parts.length > 0 ? parts.join(' • ') : 'Atur KM atau interval hari';

  return {
    status,
    label: STATUS_LABELS[status],
    kmUsed,
    kmRemaining,
    nextServiceKm,
    daysElapsed,
    daysRemaining,
    nextServiceDate,
    progressRatio,
    summaryText,
  };
}

export function attachMaintenanceStatus(
  items: MaintenanceItem[],
  referenceDate: string = todayISODate()
): MaintenanceItemWithStatus[] {
  return items
    .map((item) => ({
      ...item,
      statusInfo: calculateMaintenanceStatus(item, referenceDate),
    }))
    .sort((a, b) => {
      const pDiff =
        STATUS_PRIORITY[a.statusInfo.status] -
        STATUS_PRIORITY[b.statusInfo.status];
      if (pDiff !== 0) return pDiff;
      return b.statusInfo.progressRatio - a.statusInfo.progressRatio;
    });
}
