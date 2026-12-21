import { Link } from 'react-router-dom';
import { Page, Faq } from './shared';
import { FEATURES, QUICK_START, SAFETY_POINTS, TIPS, TOOL_GUIDES, TROUBLESHOOTING } from '../config/guide';
import { GUIDE_FAQ } from '../config/guide';
import { INPUT_FORMATS, OUTPUT_FORMATS } from '../engine/formats';
import { ArrowRight, ShieldCheck } from '../components/icons';

function H2({ id, children }: { id: string; children: string }) { return <h2 id={id} className="mt-12 scroll-mt-24 text-2xl sm:text-3xl">{children}</h2>; }

export default function GuidePage() {
  return (
    <Page path="/guide" eyebrow="Guide" title="How to use ImageKitly"
      lead={<span data-speakable>ImageKitly is a free online image toolkit. Convert, compress, resize and edit images privately in your browser, with no upload and no account. This guide explains every feature step by step.</span>}>
      <nav aria-label="On this page" className="card mb-8 flex flex-wrap gap-2 p-4 text-sm">
        {[['quick-start', 'Quick start'], ['features', 'Features'], ['tools', 'Tool by tool'], ['formats', 'Formats'], ['tips', 'Tips'], ['safety', 'Privacy & safety'], ['troubleshooting', 'Troubleshooting'], ['faq', 'FAQ']].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="inline-flex min-h-[36px] items-center rounded-lg border border-line px-3 font-semibold hover:border-ink/40">{label}</a>
        ))}
      </nav>

      <H2 id="quick-start">Quick start in five steps</H2>
      <ol className="mt-4 space-y-3">
        {QUICK_START.map((s, i) => (
          <li key={s.name} className="card flex gap-4 p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-mono text-sm font-bold text-bg" aria-hidden>{i + 1}</span>
            <div><h3 className="text-base">{s.name}</h3><p className="mt-1 text-[15px] leading-7 text-ink/80">{s.text}</p></div>
          </li>
        ))}
      </ol>

      <H2 id="features">What you can do</H2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <article key={f.title} className="card flex flex-col p-5">
            <h3 className="text-lg">{f.title}</h3>
            <p className="mt-2 flex-1 text-[15px] leading-7 text-ink/80">{f.body}</p>
            <Link to={f.to} className="mt-3 inline-flex min-h-[40px] items-center gap-1 text-sm font-semibold text-accent-deep hover:underline">{f.cta}<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </article>
        ))}
      </div>

      <H2 id="tools">Tool by tool</H2>
      <div className="mt-4 space-y-4">
        {TOOL_GUIDES.map((t) => (
          <article key={t.id} className="card p-5" aria-labelledby={`g-${t.id}`}>
            <h3 id={`g-${t.id}`} className="text-xl">{t.title}</h3>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-7 text-ink/85">{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
            <p className="mt-3 rounded-lg bg-surface2 p-3 text-sm leading-6"><strong>Tip:</strong> {t.tip}</p>
            <Link to={t.to} className="mt-3 inline-flex min-h-[40px] items-center gap-1 text-sm font-semibold text-accent-deep hover:underline">Open it<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </article>
        ))}
      </div>
      <p className="mt-4 text-[15px]">Looking for one specific conversion such as JPG to PNG or HEIC to JPG? See <Link className="font-semibold text-accent-deep underline" to="/tools">all tools</Link>.</p>

      <H2 id="formats">Supported formats</H2>
      <p className="mt-3 text-[15px] leading-7 text-ink/85"><strong>Open:</strong> {INPUT_FORMATS.map((f) => f.label).join(', ')}. <strong>Save as:</strong> {OUTPUT_FORMATS.map((f) => f.label).join(', ')}. Animated files use their first frame. Camera RAW is not supported yet. The <Link className="font-semibold text-accent-deep underline" to="/about#formats">full format table</Link> lists what each format can and cannot do.</p>

      <H2 id="tips">Tips for better results</H2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-7 text-ink/85">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>

      <H2 id="safety">Privacy and safety</H2>
      <div className="card mt-4 p-5">
        <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-ok" aria-hidden /> Your images stay on your device.</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-7 text-ink/85">{SAFETY_POINTS.map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="mt-3 text-sm text-muted">Read the full <Link className="font-semibold text-accent-deep underline" to="/privacy">privacy policy</Link>.</p>
      </div>

      <H2 id="troubleshooting">Troubleshooting</H2>
      <dl className="mt-4 space-y-3">
        {TROUBLESHOOTING.map((t) => <div key={t.q} className="card p-4"><dt className="font-semibold">{t.q}</dt><dd className="mt-1 text-[15px] leading-7 text-ink/80">{t.a}</dd></div>)}
      </dl>
      <p className="mt-4 text-[15px]">Still stuck? Use the <strong>Help</strong> button at the bottom right, or <Link className="font-semibold text-accent-deep underline" to="/contact">contact us</Link>.</p>

      <H2 id="faq">Frequently asked questions</H2>
      <div className="mt-4"><Faq items={GUIDE_FAQ} /></div>
    </Page>
  );
}
