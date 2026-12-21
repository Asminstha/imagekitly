import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Callout, cx } from '../components/ui';
import { Check, Minus, Search } from '../components/icons';
import { PLANS } from '../config/entitlements';
import { SITE } from '../config/site';
import { TOOLS, toolPath } from '../config/tools';
import { FORMAT_LIST } from '../engine/formats';
import { Page } from './shared';

const CONTACT = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined) || SITE.contactEmail;
const UPDATED = 'December 18, 2026';

/* ── Tools directory ─────────────────────────────────────────────────────────────────── */
const CORE = [
  { title: 'Image converter', to: '/convert', text: 'Convert between JPG, PNG, WebP, AVIF, BMP, ICO and open many more.', keywords: 'convert format' },
  { title: 'Image compressor', to: '/compress', text: 'Lossless, lossy, smart and target-size compression.', keywords: 'compress reduce size optimize' },
  { title: 'Image resizer', to: '/resize', text: 'Pixels, percent and presets for social, ecommerce and web.', keywords: 'resize scale dimensions thumbnail' },
  { title: 'Image editor', to: '/editor', text: 'Crop, rotate, flip, adjust colours, blur, sharpen and export.', keywords: 'edit crop rotate flip brightness contrast' },
  { title: 'Bulk processing', to: '/bulk', text: 'Convert, compress and resize many images, then download a ZIP.', keywords: 'batch zip many' },
];

export function ToolsPage() {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const match = (...parts: string[]) => !needle || parts.join(' ').toLowerCase().includes(needle);
  const core = useMemo(() => CORE.filter((c) => match(c.title, c.text, c.keywords)), [needle]); // eslint-disable-line react-hooks/exhaustive-deps
  const tools = useMemo(() => TOOLS.filter((t) => match(t.title, t.intro, t.keywords.join(' '), t.slug.replace(/-/g, ' '))), [needle]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Page path="/tools" eyebrow="All tools" title="Every ImageKitly tool" lead="Search the directory. Each dedicated tool has its own page with explanations and answers to common questions. Only conversions that really work are listed.">
      <div className="relative mb-8 max-w-xl">
        <label htmlFor="tool-search" className="sr-only">Search tools</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
        <input id="tool-search" type="search" className="input pl-10" placeholder="Search, for example “heic”, “webp” or “resize”" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="sr-only" role="status">{core.length + tools.length} tools found</p>
      {core.length ? (
        <section aria-labelledby="core-h" className="mb-10">
          <h2 id="core-h" className="label-mono mb-3">Workspaces</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {core.map((c) => <li key={c.to}><Link to={c.to} className="card block h-full p-5 hover:border-ink/40"><span className="text-lg font-bold">{c.title}</span><span className="mt-1 block text-sm leading-6 text-muted">{c.text}</span></Link></li>)}
          </ul>
        </section>
      ) : null}
      {tools.length ? (
        <section aria-labelledby="dedicated-h">
          <h2 id="dedicated-h" className="label-mono mb-3">Dedicated tools</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((t) => <li key={t.slug}><Link to={toolPath(t)} className="card block h-full p-5 hover:border-ink/40"><span className="text-lg font-bold">{t.title}</span><span className="mt-1 block text-sm leading-6 text-muted">{t.intro}</span></Link></li>)}
          </ul>
        </section>
      ) : null}
      {!core.length && !tools.length ? <Callout title={`No tools match “${q}”`}>Try a format name such as JPG, PNG, WebP, AVIF, HEIC or SVG. Conversions that are not supported are intentionally not listed.</Callout> : null}
    </Page>
  );
}

/* ── Pricing ─────────────────────────────────────────────────────────────────────────── */
const FREE_FEATURES = ['Convert, compress, resize and edit', 'Lossless, lossy, smart and target-size modes', `Batches of up to ${PLANS.free.limits.maxFilesPerBatch} images`, 'ZIP download', 'No account, no watermark', 'Private: processed in your browser'];
const PREMIUM_FEATURES = ['Ad-free interface', 'Advanced optimisation options', 'Extended workflow features', `Larger batches (up to ${PLANS.premium.limits.maxFilesPerBatch} images)`, 'Cloud-based capabilities, only where they are actually built'];

export function PricingPage() {
  return (
    <Page path="/pricing" eyebrow="Pricing" title="Free today. Premium is planned." lead="Everything you need to convert, compress, resize and edit images is free and needs no account. A Premium plan for heavier workflows is planned but is not available yet.">
      <div className="grid gap-5 md:grid-cols-2">
        <section aria-labelledby="free-h" className="card flex flex-col p-6">
          <h2 id="free-h" className="text-2xl">Free</h2><p className="mt-1 font-mono text-3xl font-bold">$0</p><p className="text-sm text-muted">No account required</p>
          <ul className="mt-5 space-y-2.5">{FREE_FEATURES.map((f) => <li key={f} className="flex gap-2 text-[15px]"><Check className="mt-1 h-4 w-4 shrink-0 text-ok" aria-hidden />{f}</li>)}</ul>
          <Link to="/convert" className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-lg bg-accent px-5 font-semibold text-[#15161a]">Start for free</Link>
        </section>
        <section aria-labelledby="prem-h" className="card relative flex flex-col border-dashed p-6">
          <h2 id="prem-h" className="text-2xl">Premium <span className="ml-2 align-middle rounded-md border border-line bg-surface2 px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wide text-muted">Not available yet</span></h2>
          <p className="mt-1 text-sm text-muted">Pricing will be announced when it launches. Nothing can be bought today.</p>
          <ul className="mt-5 space-y-2.5">{PREMIUM_FEATURES.map((f) => <li key={f} className="flex gap-2 text-[15px] text-ink/80"><Minus className="mt-1 h-4 w-4 shrink-0 text-muted" aria-hidden />{f}</li>)}</ul>
          <Link to="/contact" className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-lg border border-line bg-surface px-5 font-semibold hover:border-ink/40">Tell us what you would need</Link>
        </section>
      </div>
      <div className="prose-ik mt-12 max-w-3xl">
        <h2>Our promise</h2>
        <p>Core image processing and your privacy will not be traded for revenue. If advertising is ever added it will be clearly labelled, kept away from upload and download controls, and removed in Premium. Future options such as a developer API or business plans will be announced separately.</p>
      </div>
    </Page>
  );
}

/* ── About, with the real format matrix ──────────────────────────────────────────────── */
export function AboutPage() {
  return (
    <Page path="/about" eyebrow="About" title="About ImageKitly" lead={`${SITE.name} is a set of image tools that run in your browser. No upload, no account, and honest results.`}>
      <div className="prose-ik max-w-3xl">
        <h2>Why it exists</h2>
        <p>Most online image converters ask you to upload your pictures to a server. That is slow for big files and unnecessary: modern browsers are powerful enough to do the work locally. ImageKitly uses Web Workers and WebAssembly codecs so conversion, compression and resizing happen on your own device.</p>
        <h2>Principles</h2>
        <ul>
          <li>Report real, measured results. Never claim a size or quality that was not achieved.</li>
          <li>Never silently reduce quality, drop transparency or discard metadata: tell the user.</li>
          <li>Only list conversions that work.</li>
          <li>Keep the core tools free and usable without an account.</li>
        </ul>
        <h2>Known limitations</h2>
        <ul>
          <li>Camera RAW files (CR2, CR3, NEF, ARW, DNG) are recognised but not converted.</li>
          <li>Animated GIF, WebP and AVIF are processed as a still first frame, and you are told when this happens.</li>
          <li>Metadata (EXIF) can be kept only for JPG to JPG. In other conversions it is removed.</li>
          <li>GIF, TIFF, SVG, HEIC, JPEG XL and TGA can be opened but not saved. JPEG XL output is on the roadmap.</li>
          <li>Very large images may be refused on phones, because browsers limit memory. You will see the limit in the message.</li>
          <li>AVIF encoding is slow for large images.</li>
        </ul>
      </div>
      <section id="formats" aria-labelledby="matrix-h" className="mt-12 scroll-mt-24">
        <h2 id="matrix-h" className="text-2xl">Supported format matrix</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">Generated from the same table the application uses, so it cannot claim more than the engine implements.</p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
            <caption className="sr-only">Image format support</caption>
            <thead className="bg-surface2 text-xs uppercase tracking-wide text-muted">
              <tr>{['Format', 'Open', 'Save', 'Transparency', 'Animation', 'Metadata', 'Browser notes'].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {FORMAT_LIST.map((f) => (
                <tr key={f.id} className="border-t border-line align-top">
                  <th scope="row" className="px-3 py-3 font-bold">{f.label}{f.experimental ? <span className="ml-1.5 text-xs font-medium text-warn">experimental</span> : null}</th>
                  <td className="px-3 py-3"><Mark ok={f.input} /></td>
                  <td className="px-3 py-3"><Mark ok={f.output} /></td>
                  <td className="px-3 py-3">{f.alpha ? 'Yes' : 'No'}</td>
                  <td className="px-3 py-3 text-muted">{f.animation}</td>
                  <td className="px-3 py-3 text-muted">{f.metadata}</td>
                  <td className="px-3 py-3 text-muted">{f.browsers} {f.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Page>
  );
}

function Mark({ ok }: { ok: boolean }) {
  return ok ? <span className="inline-flex items-center gap-1 font-semibold text-ok"><Check className="h-4 w-4" aria-hidden />Yes</span> : <span className={cx('inline-flex items-center gap-1 text-muted')}><Minus className="h-4 w-4" aria-hidden />No</span>;
}

/* ── Contact ─────────────────────────────────────────────────────────────────────────── */
export function ContactPage() {
  return (
    <Page path="/contact" eyebrow="Contact" title="Get in touch" lead="Bug reports, feature ideas, business enquiries and feedback are welcome." narrow>
      <div className="prose-ik">
        <p>Email us at <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. We do not use a contact form, so nothing you type here is sent anywhere until you send it from your own email app.</p>
        <h2>Reporting a problem</h2>
        <p>It helps a lot if you include your browser and version, the file format and approximate size of the image, and what you expected to happen. <strong>Please do not attach private photos</strong>: a description or a sample file without personal content is enough.</p>
        <h2>Business and API enquiries</h2>
        <p>A developer API and business plans are on the roadmap but are not available yet. If you would need them, tell us about your use case.</p>
      </div>
    </Page>
  );
}

/* ── Legal ───────────────────────────────────────────────────────────────────────────── */
export function PrivacyPage() {
  return (
    <Page path="/privacy" eyebrow="Legal" title="Privacy policy" lead={`Last updated ${UPDATED}`} narrow>
      <div className="prose-ik">
        <h2>The short version</h2>
        <p>Your images are processed on your device. They are not uploaded to {SITE.name} and we do not keep copies. Closing or reloading the tab discards them.</p>
        <h2>What is processed locally</h2>
        <ul>
          <li>Reading, decoding, editing, resizing, compressing and encoding of every image.</li>
          <li>Creating ZIP files and previews. These use temporary in-memory object URLs that are released when you remove a file or leave the page.</li>
        </ul>
        <h2>The help assistant</h2>
        <p>The Help button opens a simple assistant that answers from information built into this website. It is not an AI service. What you type is handled on your device only: it is not sent to us or anyone else, not saved, and disappears when you close or reload the page. Please do not type passwords, card numbers or other personal details into it; messages that look like that are discarded.</p>
        <h2>What is transmitted</h2>
        <ul>
          <li>Your browser requests this website’s pages, scripts, styles and WebAssembly codec files from our hosting provider. Like any web host, it may record technical request data (such as IP address, time and requested URL) in server logs.</li>
          <li>Image contents, file names and metadata are not part of those requests.</li>
          <li>We do not currently use analytics, advertising or tracking scripts. If that changes, this policy and the cookie notice will be updated before it happens.</li>
        </ul>
        <h2>Files you open</h2>
        <p>SVG files are sanitised before drawing and are never executed. Limits on file size and pixel count protect your device. Metadata such as GPS location is removed by default when converting or compressing.</p>
        <h2>Your choices</h2>
        <p>Because no personal data is collected by the tools, there is nothing to export or delete. Browser storage is described in the <Link to="/cookies">cookie policy</Link>.</p>
        <h2>Security</h2>
        <p>We use a strict Content Security Policy, avoid third-party scripts, and keep dependencies updated. No online service can promise to be completely secure; malicious browser extensions or an infected device can still expose files you open.</p>
        <h2>Contact</h2>
        <p>Questions about privacy: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
      </div>
    </Page>
  );
}

export function TermsPage() {
  return (
    <Page path="/terms" eyebrow="Legal" title="Terms of use" lead={`Last updated ${UPDATED}`} narrow>
      <div className="prose-ik">
        <h2>Using the service</h2>
        <p>{SITE.name} is provided free of charge. You may use it for personal and commercial purposes. You are responsible for having the rights to the images you process and for how you use the results.</p>
        <h2>Acceptable use</h2>
        <p>Do not use the service to process content that is illegal, to attack or overload the service, or to attempt to bypass its limits.</p>
        <h2>No warranty</h2>
        <p>Image processing can change files. Output is provided “as is” without warranty. Always keep your original files: {SITE.name} never modifies them, but we cannot guarantee that every result is suitable for your purpose, and we are not liable for loss or damage arising from use of the service, to the extent permitted by law.</p>
        <h2>Changes</h2>
        <p>We may change or discontinue features, including by introducing a paid plan for additional features. The core tools are intended to remain free.</p>
        <h2>Third-party software</h2>
        <p>{SITE.name} includes open-source codecs under their own licences, including libheif (LGPL-3.0). See the project documentation for the complete list.</p>
      </div>
    </Page>
  );
}

export function CookiesPage() {
  return (
    <Page path="/cookies" eyebrow="Legal" title="Cookie policy" lead={`Last updated ${UPDATED}`} narrow>
      <div className="prose-ik">
        <h2>Cookies</h2>
        <p>{SITE.name} does not set cookies.</p>
        <h2>Browser storage</h2>
        <p>The site stores one preference in your browser’s local storage: your light/dark theme choice (key <code>ik-theme</code>). It never leaves your device and you can clear it in your browser settings at any time. The site works without it.</p>
        <h2>Advertising and analytics</h2>
        <p>None are active. If advertising is introduced later, we will ask for consent where the law requires it and list each cookie here before it is used.</p>
      </div>
    </Page>
  );
}

export function NotFoundPage() {
  return (
    <Page path="/404" title="Page not found" lead="That page does not exist or has moved." narrow>
      <div className="flex flex-wrap gap-3">
        <Link to="/" className="inline-flex min-h-[48px] items-center rounded-lg bg-accent px-5 font-semibold text-[#15161a]">Go to the homepage</Link>
        <Link to="/tools" className="inline-flex min-h-[48px] items-center rounded-lg border border-line bg-surface px-5 font-semibold">Browse all tools</Link>
      </div>
    </Page>
  );
}
