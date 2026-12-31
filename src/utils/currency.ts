const MAX_RUPIAH_DIGITS = 13;

/**
 * Memformat angka bulat menjadi string Rupiah (contoh: 150000 -> "Rp 150.000").
 */
export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safeAmount);
  const isNegative = rounded < 0;
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return isNegative ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

/**
 * Mengubah input teks nominal menjadi angka bulat aman (maks 13 digit / Rp 9,99 triliun).
 */
export function parseRupiah(input: string): number {
  const digits = input
    .replace(/[^\d]/g, '')
    .replace(/^0+/, '')
    .slice(0, MAX_RUPIAH_DIGITS);
  if (!digits) {
    return 0;
  }
  return Number.parseInt(digits, 10);
}
