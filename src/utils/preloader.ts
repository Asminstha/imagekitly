/**
 * Removes the static preloader from index.html once the app has rendered.
 * It stays for a short minimum time so the logo and slogan are readable and it never flashes;
 * users who prefer reduced motion get a shorter minimum. public/preloader.js removes it after 8 s regardless.
 */
const MIN_MS = 700;
const MIN_MS_REDUCED = 250;

export function hidePreloader(): void {
  const hide = (window as unknown as { __ikHidePreloader?: () => void }).__ikHidePreloader;
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const min = reduced ? MIN_MS_REDUCED : MIN_MS;
  const wait = Math.max(0, min - performance.now());
  window.setTimeout(() => {
    if (hide) { hide(); return; }
    document.getElementById('ik-preloader')?.remove();
  }, wait);
}
