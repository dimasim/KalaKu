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
