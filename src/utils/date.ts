/**
 * Utilitas tanggal terpusat.
 *
 * - Penyimpanan selalu memakai ISO-8601 (`YYYY-MM-DD` atau timestamp penuh).
 * - Tampilan UI selalu memakai format Indonesia yang konsisten
 *   (mis. `31 Des 2026`, `31 Des 2026, 08.14`, `Desember 2026`) tanpa bergantung
 *   pada dukungan `Intl` di engine JS (Hermes) agar hasilnya sama di semua perangkat.
 */

export const SHORT_MONTH_NAMES_ID = [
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

export const FULL_MONTH_NAMES_ID = [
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

export const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Mengembalikan timestamp ISO-8601 lengkap (UTC) untuk created_at / updated_at.
 */
export function nowISO(): string {
  return new Date().toISOString();
}

/**
 * Mengembalikan tanggal ISO-8601 (YYYY-MM-DD) dalam zona waktu lokal.
 */
export function toISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Alias untuk tanggal hari ini dalam format YYYY-MM-DD.
 */
export function todayISODate(): string {
  return toISODate(new Date());
}

/**
 * Mengecek apakah string adalah tanggal kalender valid berformat `YYYY-MM-DD`
 * (menolak tanggal mustahil seperti `2026-02-30`).
 */
export function isValidISODate(value: string | null | undefined): value is string {
  if (!value) return false;
  const match = ISO_DATE_REGEX.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/**
 * Mengubah `YYYY-MM-DD` menjadi objek `Date` lokal (tengah malam waktu lokal).
 * Mengembalikan `null` bila format tidak valid.
 */
export function parseISODateLocal(value: string): Date | null {
  if (!isValidISODate(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Mengubah string tanggal ISO (tanggal saja atau timestamp penuh) menjadi `Date`.
 * Tanggal saja (`YYYY-MM-DD`) diperlakukan sebagai tanggal lokal, bukan UTC.
 */
function parseAnyISO(value: string): Date | null {
  const localDate = parseISODateLocal(value);
  if (localDate) return localDate;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Selisih hari kalender antara dua tanggal `YYYY-MM-DD` (to - from).
 */
export function diffISODays(fromISO: string, toISO: string): number | null {
  const from = parseISODateLocal(fromISO);
  const to = parseISODateLocal(toISO);
  if (!from || !to) return null;
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

/**
 * Format tampilan tanggal standar: `31 Des 2026`.
 * Menerima `YYYY-MM-DD` maupun timestamp ISO penuh. Input tidak valid dikembalikan apa adanya.
 */
export function formatDisplayDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = parseAnyISO(value);
  if (!date) return value;
  return `${date.getDate()} ${SHORT_MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Format tampilan tanggal + jam lokal: `31 Des 2026, 08.14`.
 */
export function formatDisplayDateTime(value: string | null | undefined): string {
  if (!value) return '';
  const date = parseAnyISO(value);
  if (!date) return value;
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formatDisplayDate(toISODate(date))}, ${hours}.${minutes}`;
}

/**
 * Format tampilan tanggal pendek tanpa tahun: `31 Des`.
 */
export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = parseAnyISO(value);
  if (!date) return value;
  return `${date.getDate()} ${SHORT_MONTH_NAMES_ID[date.getMonth()]}`;
}

/**
 * Format tampilan tanggal lengkap dengan nama hari: `Kamis, 31 Des 2026`.
 */
export function formatFullDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = parseAnyISO(value);
  if (!date) return value;
  return `${DAY_NAMES_ID[date.getDay()]}, ${formatDisplayDate(toISODate(date))}`;
}

/**
 * Format bulan + tahun: `Desember 2026`. Menerima `YYYY-MM` atau `YYYY-MM-DD`.
 */
export function formatMonthYear(value: string): string {
  const [yearStr, monthStr] = value.split('-');
  const monthName = FULL_MONTH_NAMES_ID[Number(monthStr) - 1];
  if (!monthName || !yearStr) return value;
  return `${monthName} ${yearStr}`;
}
