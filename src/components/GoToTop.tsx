import { useEffect, useState } from 'react';
import { ArrowUp } from './icons';

/** Appears after scrolling down; scrolls smoothly (instantly when the user prefers reduced motion) and moves focus to the page top. */
export function GoToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 500);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  if (!show) return null;
  const go = () => {
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    document.getElementById('main')?.focus({ preventScroll: true });
  };
  return (
    <button type="button" onClick={go} aria-label="Go to top of page" title="Go to top"
      className="fixed bottom-20 right-4 z-30 grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-ink shadow-lg hover:border-ink/40">
      <ArrowUp className="h-5 w-5" aria-hidden />
    </button>
  );
}
