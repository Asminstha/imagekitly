import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { NOT_FOUND_META, routeMeta } from '../config/routes';
import { useSeo } from '../hooks/useSeo';
import { cx } from '../components/ui';
import { ChevronDown } from '../components/icons';

/** Common page chrome: SEO, header block, content container, route transition. */
export function Page({ path, eyebrow, title, lead, children, narrow }: { path: string; eyebrow?: string; title: string; lead?: ReactNode; children: ReactNode; narrow?: boolean }) {
  useSeo(path === '/404' ? NOT_FOUND_META : routeMeta(path));
  useEffect(() => { window.scrollTo({ top: 0 }); }, [path]);
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="container-ik py-8 sm:py-12">
      <header className={cx('mb-8 space-y-3', narrow && 'mx-auto max-w-3xl')}>
        {eyebrow ? <p className="label-mono">{eyebrow}</p> : null}
        <h1 className="text-3xl sm:text-5xl">{title}</h1>
        {lead ? <p className="max-w-2xl text-base leading-7 text-muted sm:text-lg">{lead}</p> : null}
      </header>
      <div className={cx(narrow && 'mx-auto max-w-3xl')}>{children}</div>
    </motion.div>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="divide-y divide-line rounded-xl border border-line bg-surface">
      {items.map((f, i) => (
        <div key={f.q}>
          <h3 className="text-base">
            <button type="button" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? null : i)} className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 text-left font-semibold">
              {f.q}<ChevronDown aria-hidden className={cx('h-5 w-5 shrink-0 transition-transform', open === i && 'rotate-180')} />
            </button>
          </h3>
          {open === i ? <div id={`faq-${i}`} className="px-4 pb-4 text-[15px] leading-7 text-ink/80">{f.a}</div> : null}
        </div>
      ))}
    </div>
  );
}

export function RelatedLinks({ links }: { links: { to: string; label: string }[] }) {
  return (
    <nav aria-label="Related tools" className="flex flex-wrap gap-2">
      {links.map((l) => <Link key={l.to} to={l.to} className="inline-flex min-h-[40px] items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-ink/40">{l.label}</Link>)}
    </nav>
  );
}
