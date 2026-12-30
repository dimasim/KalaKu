/**
 * Memformat angka bulat menjadi string Rupiah (contoh: 150000 -> "Rp 150.000").
 */
export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const isNegative = rounded < 0;
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return isNegative ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

/**
 * Mengubah input teks nominal menjadi angka bulat (hanya digit).
 */
export function parseRupiah(input: string): number {
  const digits = input.replace(/[^\d]/g, '');
  if (!digits) {
    return 0;
  }
  return Number.parseInt(digits, 10);
}
