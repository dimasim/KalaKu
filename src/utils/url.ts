/**
 * Menormalkan URL input pengguna: menambahkan `https://` bila skema tidak ada.
 */
export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Validasi ringan bahwa teks terlihat seperti tautan web
 * (mis. `tokopedia.com/abc`, `https://linkedin.com/jobs/123`).
 */
export function isLikelyUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return false;
  }
  const withoutScheme = trimmed.replace(/^https?:\/\//i, '');
  const host = withoutScheme.split(/[/?#]/)[0] ?? '';
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/i.test(host);
}
