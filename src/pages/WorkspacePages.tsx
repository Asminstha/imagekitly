import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Workspace } from '../components/Workspace';
import { AdSlot } from '../components/Monetization';
import { Checkbox, Callout } from '../components/ui';
import type { Section } from '../components/SettingsPanel';
import { routeMeta } from '../config/routes';
import { toolBySlug, toolPath, TOOLS } from '../config/tools';
import { useSeo } from '../hooks/useSeo';
import type { Settings } from '../utils/settings';
import { Faq, Page, RelatedLinks } from './shared';

export function ConvertPage() {
  return (
    <Page path="/convert" eyebrow="01 / Convert" title="Image converter" lead="Convert images between JPG, PNG, WebP, AVIF, BMP and ICO. Open HEIC, TIFF, SVG, GIF, JPEG XL and TGA too. Everything happens in your browser.">
      <Workspace sections={['format', 'mode', 'metadata', 'advanced']} modes={['custom', 'lossless', 'smart']} defaults={{ outputFormat: 'webp', mode: 'custom', quality: 85 }} actionLabel="Convert" />
      <FormatNote />
    </Page>
  );
}

export function CompressPage() {
  return (
    <Page path="/compress" eyebrow="02 / Compress" title="Image compressor" lead="Lossless, lossy, smart or target-size compression. You always see the real before and after size, including when the result is larger.">
      <Workspace sections={['format', 'mode', 'target', 'limits', 'metadata', 'advanced']} defaults={{ outputFormat: 'same', mode: 'lossy', presetId: 'high', quality: 85 }} actionLabel="Compress" />
    </Page>
  );
}

export function ResizePage() {
  return (
    <Page path="/resize" eyebrow="03 / Resize" title="Image resizer" lead="Resize by pixels or percent, with social, ecommerce, website and thumbnail presets. Lanczos resampling, aspect ratio lock and bulk resizing.">
      <Workspace sections={['resize', 'format', 'mode', 'metadata']} modes={['custom', 'lossless']} defaults={{ outputFormat: 'same', mode: 'custom', quality: 90, resizeMode: 'dimensions', keepAspect: true }} actionLabel="Resize" />
    </Page>
  );
}

const OPS = [
  { id: 'convert', label: 'Convert format', sections: ['format'] as Section[] },
  { id: 'compress', label: 'Compress', sections: ['mode', 'target', 'limits', 'metadata', 'advanced'] as Section[] },
  { id: 'resize', label: 'Resize', sections: ['resize'] as Section[] },
] as const;
type OpId = (typeof OPS)[number]['id'];

export function BulkPage() {
  const [ops, setOps] = useState<Record<OpId, boolean>>({ convert: true, compress: true, resize: false });
  const sections = OPS.filter((o) => ops[o.id]).flatMap((o) => o.sections);
  const transform = (s: Settings): Settings => ({
    ...s,
    ...(ops.convert ? {} : { outputFormat: 'same' as const }),
    ...(ops.compress ? {} : { mode: 'custom' as const, quality: 92, targetEnabled: false, limitEnabled: false }),
    ...(ops.resize ? {} : { resizeMode: 'none' as const }),
  });
  const none = !ops.convert && !ops.compress && !ops.resize;
  return (
    <Page path="/bulk" eyebrow="04 / Bulk" title="Bulk image processing" lead="Choose what to do, apply common settings to every image, override single images when needed, retry failures and download one ZIP.">
      <fieldset className="card mb-5 flex flex-wrap items-center gap-x-6 gap-y-1 p-3">
        <legend className="label-mono px-1">Operations</legend>
        {OPS.map((o) => <Checkbox key={o.id} label={o.label} checked={ops[o.id]} onChange={(v) => setOps((p) => ({ ...p, [o.id]: v }))} />)}
      </fieldset>
      {none ? <div className="mb-4"><Callout tone="warn">No operation selected: images will be re-saved in their own format at quality 92 with metadata removed.</Callout></div> : null}
      <Workspace sections={sections} transform={transform} defaults={{ outputFormat: 'webp', mode: 'lossy', presetId: 'high', quality: 85 }} actionLabel="Process" showConcurrency />
    </Page>
  );
}

function FormatNote() {
  return (
    <p className="mt-10 max-w-3xl text-sm leading-6 text-muted">
      Camera RAW files (CR2, CR3, NEF, ARW, DNG) are recognised but cannot be converted here yet. See the <Link className="font-semibold text-accent-deep underline" to="/about#formats">supported format matrix</Link>.
    </p>
  );
}

export function ToolPage() {
  const { slug = '' } = useParams();
  const tool = toolBySlug(slug);
  useSeo(tool ? routeMeta(toolPath(tool)) : undefined);
  if (!tool) return <Navigate to="/tools" replace />;

  const sections: Section[] =
    tool.kind === 'convert' ? (tool.to === 'png' || tool.to === 'ico' ? ['format', 'metadata', ...(tool.to === 'ico' ? ['advanced' as const] : [])] : ['format', 'mode', 'metadata', 'advanced'])
      : tool.kind === 'compress' ? ['format', 'mode', 'target', 'limits', 'metadata', 'advanced']
        : tool.kind === 'resize' ? ['resize', 'format', 'mode', 'metadata']
          : ['format', 'mode'];

  return (
    <Page path={toolPath(tool)} eyebrow="Tool" title={tool.h1} lead={tool.intro}>
      {tool.kind === 'crop' || tool.kind === 'rotate' ? (
        <div className="card flex flex-col items-start gap-3 p-6">
          <p className="max-w-xl text-[15px] leading-7">{tool.kind === 'crop' ? 'Cropping needs a visual selection, so it lives in the editor.' : 'Rotating and flipping live in the editor, next to cropping and adjustments.'}</p>
          <Link to="/editor" className="inline-flex min-h-[48px] items-center rounded-lg bg-accent px-5 font-semibold text-[#15161a]">Open the image editor</Link>
        </div>
      ) : (
        <Workspace
          key={tool.slug}
          sections={sections}
          accept={tool.kind === 'convert' ? tool.from : undefined}
          lockedOutput={tool.kind === 'convert' ? tool.to : undefined}
          defaults={tool.kind === 'resize' ? { resizeMode: 'dimensions', outputFormat: 'same', quality: 90 } : tool.kind === 'compress' ? { outputFormat: 'same', mode: 'lossy', quality: 85 } : { mode: tool.to === 'png' ? 'lossless' : 'custom', quality: tool.to === 'avif' ? 60 : 85 }}
          modes={tool.kind === 'convert' ? (tool.to === 'webp' ? ['custom', 'lossless', 'smart'] : ['custom', 'smart']) : undefined}
          actionLabel={tool.kind === 'convert' ? 'Convert' : tool.kind === 'compress' ? 'Compress' : 'Resize'}
        />
      )}
      <AdSlot placement="between-sections" className="my-10" />
      <article className="prose-ik mt-12 max-w-3xl">
        {tool.sections.map((s) => <section key={s.heading}><h2>{s.heading}</h2><p>{s.body}</p></section>)}
      </article>
      <section className="mt-12 max-w-3xl space-y-4" aria-labelledby="faq-h"><h2 id="faq-h" className="text-2xl">Frequently asked questions</h2><Faq items={tool.faq} /></section>
      <section className="mt-12 space-y-3" aria-labelledby="rel-h"><h2 id="rel-h" className="text-xl">Related tools</h2>
        <RelatedLinks links={tool.related.map((r) => { const t = TOOLS.find((x) => x.slug === r)!; return { to: toolPath(t), label: t.title }; })} />
      </section>
    </Page>
  );
}
