export function formatBytes(n: number, digits = 1): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v >= 100 ? 0 : digits)} ${units[i]}`;
}

/** "−42%" style change relative to the original; positive = smaller. */
export function percentSaved(original: number, output: number): number {
  if (original <= 0) return 0;
  return ((original - output) / original) * 100;
}
