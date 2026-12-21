/** Download a Blob with a given file name, then release the object URL. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function downloadUrl(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function readFileBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/** Formats a browser can show in an <img> element (so we can offer an original preview). */
export const BROWSER_DISPLAYABLE = new Set(['jpeg', 'png', 'gif', 'webp', 'bmp', 'ico', 'avif']);

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  return nav.userAgentData?.mobile ?? /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export function deviceMemoryGb(): number | undefined {
  return (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
}

/** Pick a safe concurrency: leave a core for the UI, and go slower on low-memory devices. */
export function pickConcurrency(): number {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = deviceMemoryGb();
  let n = Math.max(1, Math.min(4, cores - 1));
  if (isMobileDevice() || (mem !== undefined && mem <= 2)) n = Math.min(n, 2);
  if (mem !== undefined && mem <= 1) n = 1;
  return n;
}

export function memoryBudgetBytes(): number {
  const mem = deviceMemoryGb() ?? (isMobileDevice() ? 2 : 4);
  return Math.round(mem * 1024 * 1024 * 1024 * 0.3);
}

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
