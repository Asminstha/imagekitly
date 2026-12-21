import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { CompareSlider } from '../components/Compare';
import { Dropzone } from '../components/Dropzone';
import { AdSlot } from '../components/Monetization';
import { Slider, cx } from '../components/ui';
import { ArrowRight, BadgeCheck, CloudOff, Cpu, Gauge, Layers, ListChecks, Lock, Palette, ShieldCheck, Sparkles, Zap } from '../components/icons';
import { HOME_FAQ, routeMeta } from '../config/routes';
import { SITE } from '../config/site';
import { TOOLS, toolPath } from '../config/tools';
import { formatBytes } from '../engine/bytes';
import { FORMAT_LIST } from '../engine/formats';
import { useSeo } from '../hooks/useSeo';
import { stashFiles } from '../utils/handoff';
import { Faq } from './shared';

function Section({ id, eyebrow, title, lead, children, className }: { id: string; eyebrow: string; title: string; lead?: string; children: ReactNode; className?: string }) {
  return (
    <motion.section aria-labelledby={`${id}-h`} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.4 }} className={cx('container-ik py-14 sm:py-20', className)}>
      <p className="label-mono">{eyebrow}</p>
      <h2 id={`${id}-h`} className="mt-2 max-w-3xl text-3xl sm:text-4xl">{title}</h2>
      {lead ? <p className="mt-3 max-w-2xl text-base leading-7 text-muted">{lead}</p> : null}
      <div className="mt-8">{children}</div>
    </motion.section>
  );
}

/**
 * Live demo: draws a sample image in the visitor's browser and encodes it with the browser's own JPEG
 * encoder at the chosen quality. Every number is measured from the real output — nothing is pre-baked.
 */
function LiveDemo() {
  const [quality, setQuality] = useState(60);
  const [urls, setUrls] = useState<{ before: string; after: string } | null>(null);
  const [sizes, setSizes] = useState<{ png: number; jpg: number } | null>(null);
  const base = useRef<{ canvas: HTMLCanvasElement; pngUrl: string; pngSize: number } | null>(null);
  const afterUrl = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const c = document.createElement('canvas'); c.width = 720; c.height = 440;
    const ctx = c.getContext('2d');
    if (!ctx) { setFailed(true); return undefined; }
    const g = ctx.createLinearGradient(0, 0, 0, 440);
    g.addColorStop(0, '#1b2a5c'); g.addColorStop(0.55, '#e0613a'); g.addColorStop(1, '#ffc15e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 720, 440);
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.6})`; ctx.beginPath(); ctx.arc(rnd() * 720, rnd() * 200, rnd() * 1.8 + 0.4, 0, 6.3); ctx.fill(); }
    ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(520, 250, 62, 0, 6.3); ctx.fill();
    for (let l = 0; l < 4; l++) {
      ctx.fillStyle = ['#2a1d3b', '#1d1530', '#140f24', '#0b0716'][l]!;
      ctx.beginPath(); ctx.moveTo(0, 440);
      for (let x = 0; x <= 720; x += 8) ctx.lineTo(x, 300 + l * 38 + Math.sin(x / (70 - l * 8) + l * 2) * (28 - l * 4) + rnd() * 5);
      ctx.lineTo(720, 440); ctx.fill();
    }
    const img = ctx.getImageData(0, 0, 720, 440);
    for (let i = 0; i < img.data.length; i += 4) { const n = (rnd() - 0.5) * 14; img.data[i] = (img.data[i] ?? 0) + n; img.data[i + 1] = (img.data[i + 1] ?? 0) + n; img.data[i + 2] = (img.data[i + 2] ?? 0) + n; }
    ctx.putImageData(img, 0, 0);
    c.toBlob((b) => {
      if (cancelled || !b) { if (!b) setFailed(true); return; }
      base.current = { canvas: c, pngUrl: URL.createObjectURL(b), pngSize: b.size };
      setSizes({ png: b.size, jpg: 0 });
    }, 'image/png');
    return () => { cancelled = true; if (base.current) URL.revokeObjectURL(base.current.pngUrl); if (afterUrl.current) URL.revokeObjectURL(afterUrl.current); };
  }, []);

  useEffect(() => {
    if (!sizes) return undefined;
    const b = base.current; if (!b) return undefined;
    const t = window.setTimeout(() => {
      b.canvas.toBlob((blob) => {
        if (!blob) return;
        if (afterUrl.current) URL.revokeObjectURL(afterUrl.current);
        afterUrl.current = URL.createObjectURL(blob);
        setUrls({ before: b.pngUrl, after: afterUrl.current });
        setSizes({ png: b.pngSize, jpg: blob.size });
      }, 'image/jpeg', quality / 100);
    }, 120);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality, sizes?.png]);

  if (failed) return <p className="text-sm text-muted">The live demo needs canvas support, which this browser does not provide.</p>;
  const saved = sizes && sizes.jpg ? ((sizes.png - sizes.jpg) / sizes.png) * 100 : 0;
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div>{urls ? <CompareSlider before={urls.before} after={urls.after} zoom={1} /> : <div className="skeleton aspect-[18/11] w-full" aria-label="Preparing demo" />}</div>
      <div className="card space-y-4 p-5">
        <p className="label-mono">Live in your browser</p>
        <Slider label="JPEG quality" value={quality} min={5} max={95} onChange={setQuality} />
        <dl className="space-y-2 font-mono text-sm tabular-nums">
          <div className="flex justify-between"><dt className="text-muted">Lossless PNG</dt><dd>{sizes ? formatBytes(sizes.png) : '…'}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">JPEG @ {quality}</dt><dd className="font-bold">{sizes?.jpg ? formatBytes(sizes.jpg) : '…'}</dd></div>
          <div className="flex justify-between border-t border-line pt-2"><dt className="text-muted">Difference</dt><dd className="font-bold text-ok">{sizes?.jpg ? `−${saved.toFixed(0)}%` : '…'}</dd></div>
        </dl>
        <p className="text-xs leading-5 text-muted">A sample picture is generated on your device and encoded right now with your browser’s own encoder. Drag the divider to compare. Real photos compress differently, so ImageKitly always shows the actual result for your files.</p>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: Lock, title: 'Private by design', text: 'Decoding and encoding run on your device in background workers. No upload step exists.' },
  { icon: Gauge, title: 'Honest numbers', text: 'Sizes are measured from the real output. If a result is bigger, we say so.' },
  { icon: Layers, title: 'Batch and ZIP', text: 'Process many images with concurrency and memory limits, then download everything as one ZIP.' },
  { icon: Sparkles, title: 'Smart suggestions', text: 'We look at each picture and explain which format and quality suit it, and why.' },
  { icon: Palette, title: 'Edit non-destructively', text: 'Crop, rotate, adjust and undo. The export is rendered from your full-size original.' },
  { icon: BadgeCheck, title: 'No account needed', text: 'No sign-up, no watermark, no daily limit on the core tools.' },
];

export default function HomePage() {
  useSeo(routeMeta('/'));
  const navigate = useNavigate();
  const popular = ['jpg-to-png', 'png-to-webp', 'heic-to-jpg', 'compress-image', 'resize-image', 'svg-to-png'].map((s) => TOOLS.find((t) => t.slug === s)!);

  return (
    <>
      <section className="relative overflow-hidden border-b border-line" aria-labelledby="hero-h">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.5]" style={{ backgroundImage: 'radial-gradient(rgb(var(--ik-ink) / 0.09) 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-accent/25 blur-3xl" />
        <div className="container-ik relative grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:items-center">
          <div className="space-y-6">
            <p className="label-mono inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-accent" />{SITE.tagline}</p>
            <h1 id="hero-h" className="text-4xl sm:text-6xl">{SITE.headline}</h1>
            <p className="max-w-xl text-lg leading-8 text-muted">{SITE.description}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/convert" className="inline-flex min-h-[52px] items-center gap-2 rounded-lg bg-accent px-6 text-base font-semibold text-[#15161a] hover:brightness-95">Start Converting <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              <Link to="/tools" className="inline-flex min-h-[52px] items-center rounded-lg border border-line bg-surface px-6 text-base font-semibold hover:border-ink/40">Explore All Tools</Link>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              <li className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-ok" aria-hidden />Not uploaded</li>
              <li className="flex items-center gap-1.5"><Zap className="h-4 w-4 text-ok" aria-hidden />Free, no sign-up</li>
              <li className="flex items-center gap-1.5"><Cpu className="h-4 w-4 text-ok" aria-hidden />WebAssembly codecs</li>
            </ul>
          </div>
          <Dropzone id="home-input" onFiles={(f) => { stashFiles(f); navigate('/convert'); }} title="Drop images to start" hint="You will choose the format and quality on the next screen." />
        </div>
      </section>

      <Section id="popular" eyebrow="Popular tools" title="Pick the job, skip the setup" lead="Each tool is a focused page that does one conversion well, with all settings available.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((t) => (
            <li key={t.slug}>
              <Link to={toolPath(t)} className="card group flex h-full flex-col gap-2 p-5 transition hover:-translate-y-0.5 hover:border-ink/40">
                <span className="text-lg font-bold">{t.title}</span>
                <span className="text-sm leading-6 text-muted">{t.intro}</span>
                <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-accent-deep">Open tool <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-5"><Link to="/tools" className="font-semibold text-accent-deep underline underline-offset-2">Browse all {TOOLS.length} tools</Link></p>
      </Section>

      <Section id="smart" eyebrow="Smart optimisation" title="It looks at your picture before it decides" lead="Smart mode analyses colours, flat areas and transparency, then recommends a format and explains why in plain language.">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { h: 'Photographs', t: 'Recommends WebP (or AVIF) at a balanced quality, because photographic detail compresses very well in modern formats.' },
            { h: 'Screenshots & logos', t: 'Recommends lossless PNG so text and edges stay crisp. For logos, a real SVG source is better still.' },
            { h: 'Transparent products', t: 'Recommends a format that keeps transparency (WebP or PNG) and warns before anything is flattened.' },
          ].map((c) => <div key={c.h} className="card p-5"><h3 className="text-lg">{c.h}</h3><p className="mt-2 text-sm leading-6 text-muted">{c.t}</p></div>)}
        </div>
      </Section>

      <Section id="showcase" eyebrow="Compression, live" title="See size and quality trade off, with real numbers" lead="This runs on your device right now. Move the quality slider and watch the measured file size change.">
        <LiveDemo />
      </Section>

      <Section id="formats" eyebrow="Formats" title="What ImageKitly can open and save" lead="Only what is genuinely implemented is listed. Every conversion shown in the app works.">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="card p-5"><h3 className="label-mono">Open</h3><p className="mt-3 flex flex-wrap gap-2">{FORMAT_LIST.filter((f) => f.input).map((f) => <span key={f.id} className="rounded-md border border-line bg-surface2 px-2 py-1 font-mono text-xs font-semibold">{f.label}</span>)}</p></div>
          <div className="card p-5"><h3 className="label-mono">Save as</h3><p className="mt-3 flex flex-wrap gap-2">{FORMAT_LIST.filter((f) => f.output).map((f) => <span key={f.id} className="rounded-md border border-accent/50 bg-accent-soft px-2 py-1 font-mono text-xs font-semibold">{f.label}</span>)}</p></div>
        </div>
        <p className="mt-4 text-sm text-muted">Camera RAW (CR2, CR3, NEF, ARW, DNG) is not supported yet. <Link className="font-semibold text-accent-deep underline" to="/about#formats">See the full format matrix</Link>.</p>
      </Section>

      <Section id="how" eyebrow="How it works" title="Three steps, no upload">
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            { n: '01', h: 'Add images', t: 'Drop, browse or paste. Files are identified by their contents, not their names, and checked for size limits.' },
            { n: '02', h: 'Choose settings', t: 'Format, quality, target size, dimensions and metadata. Every control changes the real output.' },
            { n: '03', h: 'Download', t: 'Review the measured result and before/after comparison, then download one file or a ZIP.' },
          ].map((s) => <li key={s.n} className="card p-5"><span className="font-mono text-3xl font-bold text-accent-deep">{s.n}</span><h3 className="mt-2 text-lg">{s.h}</h3><p className="mt-1.5 text-sm leading-6 text-muted">{s.t}</p></li>)}
        </ol>
      </Section>

      <Section id="privacy" eyebrow="Privacy & security" title="Your images stay on your device">
        <div className="grid gap-4 md:grid-cols-2">
          <ul className="space-y-3">
            {[
              [CloudOff, 'No image upload. Processing happens in a Web Worker in your browser tab.'],
              [ShieldCheck, 'SVG files are sanitised: scripts, event handlers and external links are removed.'],
              [ListChecks, 'Files are validated by signature, with size and pixel limits that guard against decompression bombs.'],
              [Lock, 'A strict Content Security Policy and no third-party scripts by default.'],
            ].map(([Icon, text]) => { const I = Icon as typeof Lock; return <li key={text as string} className="flex gap-3 text-[15px] leading-7"><I className="mt-1 h-5 w-5 shrink-0 text-ok" aria-hidden />{text as string}</li>; })}
          </ul>
          <div className="card p-5 text-sm leading-6 text-muted">No tool is completely risk-free. Browser bugs, malicious browser extensions or a compromised device can still expose files you open. Closing the tab discards everything. Read the <Link to="/privacy" className="font-semibold text-accent-deep underline">privacy policy</Link> for exactly what is and is not transmitted.</div>
        </div>
      </Section>

      <AdSlot placement="between-sections" className="container-ik" />

      <Section id="features" eyebrow="Features" title="Built for people who care about their images">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="card p-5"><Icon className="h-6 w-6 text-accent-deep" aria-hidden /><h3 className="mt-3 text-lg">{title}</h3><p className="mt-1.5 text-sm leading-6 text-muted">{text}</p></li>
          ))}
        </ul>
      </Section>

      <Section id="faq" eyebrow="FAQ" title="Questions people ask"><div className="max-w-3xl"><Faq items={HOME_FAQ} /></div></Section>

      <Section id="guide" eyebrow="Guide" title="Choosing the right image format">
        <div className="prose-ik max-w-3xl">
          <p><strong>JPG</strong> is the classic format for photographs: small files that open everywhere, but lossy and without transparency. <strong>PNG</strong> is lossless and supports transparency, which makes it ideal for screenshots, logos and graphics, though photographs saved as PNG are large.</p>
          <p><strong>WebP</strong> covers both worlds: lossy or lossless, with transparency, usually smaller than JPG or PNG, and supported by all current browsers. <strong>AVIF</strong> can be smaller still for photographs, at the cost of slower encoding and slightly less universal support. <strong>SVG</strong> is a vector format: for logos and icons that you can obtain as SVG, it stays sharp at every size.</p>
          <p>If you are preparing images for a website, resizing to the size you actually display and then saving as WebP is usually the biggest win. If you need to share a picture with someone who uses older software, JPG or PNG remain the safest choices. Use the <Link to="/compress">compressor</Link> to compare real results, the <Link to="/resize">resizer</Link> for exact dimensions, or the <Link to="/convert">converter</Link> to change format.</p>
        </div>
      </Section>
    </>
  );
}
