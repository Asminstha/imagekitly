import { QUALITY_PRESETS, SIZE_PRESETS } from '../config/presets';
import { FORMATS, OUTPUT_FORMATS } from '../engine/formats';
import type { CompressionMode, FormatId } from '../engine/types';
import type { Settings } from '../utils/settings';
import { Callout, Checkbox, Disclosure, Field, NumberInput, Segmented, Select, Slider, Toggle, cx } from './ui';
import { Link2, Link2Off } from './icons';

export type Section = 'format' | 'mode' | 'target' | 'resize' | 'limits' | 'metadata' | 'advanced';

const MODE_LABEL: Record<CompressionMode, string> = { lossless: 'Lossless', lossy: 'Lossy', smart: 'Smart', custom: 'Custom' };
const MODE_HELP: Record<CompressionMode, string> = {
  lossless: 'Keeps every pixel. PNG and WebP are re-encoded losslessly; for JPG only metadata is removed (the picture data is untouched). Not available for AVIF.',
  lossy: 'Pick a preset. Smaller files, with some detail traded away for JPG, WebP and AVIF.',
  smart: 'ImageKitly analyses each picture (photo, screenshot, transparent graphic) and picks a format and quality, then tells you why.',
  custom: 'Set the quality yourself, and optionally aim for a target file size.',
};

const LOSSY: FormatId[] = ['jpeg', 'webp', 'avif'];

export function SettingsPanel({ settings: s, onChange, sections, lockedOutput, modes = ['lossless', 'lossy', 'smart', 'custom'] }: {
  settings: Settings; onChange: (p: Partial<Settings>) => void; sections: Section[]; lockedOutput?: FormatId; modes?: CompressionMode[];
}) {
  const has = (x: Section) => sections.includes(x);
  const out = lockedOutput ?? s.outputFormat;
  const mayBeLossy = out === 'same' || out === 'auto' || LOSSY.includes(out as FormatId);
  const mayFlatten = out === 'same' || out === 'auto' || out === 'jpeg' || out === 'bmp';
  const showQuality = (s.mode === 'custom' || s.mode === 'lossy') && mayBeLossy;
  const outFormatOptions = [
    { value: 'same', label: 'Keep original format' }, { value: 'auto', label: 'Smart: best format per image' },
    ...OUTPUT_FORMATS.map((f) => ({ value: f.id, label: f.label })),
  ];
  const presetGroups = (['Social', 'Ecommerce', 'Website', 'Thumbnail'] as const).map((g) => ({
    label: g, options: SIZE_PRESETS.filter((p) => p.group === g).map((p) => ({ value: p.id, label: `${p.label} — ${p.width}×${p.height}` })),
  }));
  const bothDims = !!s.width && !!s.height;

  return (
    <div className="space-y-5">
      {has('format') ? (
        <section className="space-y-3" aria-label="Output format">
          <Field label="Output format" htmlFor="out-format" hint={out !== 'same' && out !== 'auto' ? FORMATS[out as FormatId].notes : 'Pick a format, keep the original, or let ImageKitly choose per image.'}>
            {lockedOutput ? (
              <div className="input flex items-center font-semibold">{FORMATS[lockedOutput].label}</div>
            ) : (
              <Select id="out-format" value={s.outputFormat} onChange={(v) => onChange({ outputFormat: v as Settings['outputFormat'] })} options={outFormatOptions as { value: string; label: string }[]} />
            )}
          </Field>
          {mayFlatten ? (
            <Field label="Background for transparent areas" hint="Used only when the result cannot store transparency (JPG, BMP). Transparent PNG/WebP/AVIF keep their transparency.">
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Background colour" value={s.background} onChange={(e) => onChange({ background: e.target.value })} className="h-11 w-14 cursor-pointer rounded-lg border border-line bg-surface p-1" />
                <input aria-label="Background colour hex" className="input max-w-[8rem] font-mono" value={s.background} onChange={(e) => onChange({ background: e.target.value })} maxLength={7} />
              </div>
            </Field>
          ) : null}
        </section>
      ) : null}

      {has('mode') ? (
        <section className="space-y-3" aria-label="Compression">
          <Field label="Compression mode">
            <Segmented label="Compression mode" value={s.mode} onChange={(m) => onChange({ mode: m })} options={modes.map((m) => ({ value: m, label: MODE_LABEL[m] }))} />
          </Field>
          <p className="text-xs leading-5 text-muted">{MODE_HELP[s.mode]}</p>
          {s.mode === 'lossless' && out === 'avif' ? <Callout tone="warn">AVIF is written as lossy only. Choose PNG or WebP for lossless output.</Callout> : null}
          {s.mode === 'lossy' && mayBeLossy ? (
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Quality preset">
              {QUALITY_PRESETS.filter((p) => p.id !== 'custom').map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={s.presetId === p.id} onClick={() => onChange({ presetId: p.id, quality: p.quality })}
                  className={cx('rounded-lg border p-2.5 text-left transition', s.presetId === p.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-ink/40')}>
                  <div className="text-sm font-bold">{p.label}</div>
                  <div className="font-mono text-[11px] text-muted">quality {p.quality}</div>
                  <div className="mt-0.5 text-xs leading-4 text-muted">{p.hint}</div>
                </button>
              ))}
            </div>
          ) : null}
          {showQuality && s.mode === 'custom' ? <Slider label="Quality" value={s.quality} min={1} max={100} onChange={(q) => onChange({ quality: q, presetId: 'custom' })} display={`${s.quality}`} /> : null}
          {!mayBeLossy && (s.mode === 'custom' || s.mode === 'lossy') ? <Callout>{FORMATS[out as FormatId].label} is always lossless, so quality does not apply. Dimensions and metadata options still do.</Callout> : null}
        </section>
      ) : null}

      {has('target') && (s.mode === 'custom' || s.mode === 'lossy') && mayBeLossy ? (
        <section className="space-y-3" aria-label="Target size">
          <Toggle checked={s.targetEnabled} onChange={(v) => onChange({ targetEnabled: v })} label="Target file size" description="ImageKitly tries several qualities and keeps the best result that fits. A target is not guaranteed." />
          {s.targetEnabled ? (
            <div className="space-y-3">
              <div className="grid grid-cols-[1fr_6rem] gap-2">
                <NumberInput aria-label="Target size" value={s.targetValue} min={1} step={s.targetUnit === 'MB' ? 0.1 : 10} onChange={(v) => onChange({ targetValue: v ?? 0 })} />
                <Select aria-label="Target unit" value={s.targetUnit} onChange={(u) => onChange({ targetUnit: u })} options={[{ value: 'KB', label: 'KB' }, { value: 'MB', label: 'MB' }]} />
              </div>
              <Checkbox checked={s.allowResizeForTarget} onChange={(v) => onChange({ allowResizeForTarget: v })} label="Also shrink dimensions if quality alone cannot reach it" />
              <p className="text-xs leading-5 text-muted">Only JPG, WebP and AVIF can be steered to a size. PNG, BMP and ICO ignore it and you will be told.</p>
            </div>
          ) : null}
        </section>
      ) : null}

      {has('resize') ? (
        <section className="space-y-3" aria-label="Resize">
          <Field label="Resize">
            <Segmented label="Resize mode" value={s.resizeMode} onChange={(m) => onChange({ resizeMode: m })} options={[{ value: 'none', label: 'Original' }, { value: 'dimensions', label: 'Pixels' }, { value: 'percent', label: 'Percent' }]} />
          </Field>
          {s.resizeMode === 'dimensions' ? (
            <div className="space-y-3">
              <Field label="Preset" htmlFor="size-preset">
                <Select id="size-preset" value="" onChange={(id) => { const p = SIZE_PRESETS.find((x) => x.id === id); if (p) onChange({ width: p.width, height: p.height, keepAspect: true, fit: p.group === 'Thumbnail' || p.group === 'Social' ? 'cover' : 'inside' }); }}
                  options={[{ value: '', label: 'Choose a preset…' }]} groups={presetGroups} />
              </Field>
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <Field label="Width" htmlFor="rs-w"><NumberInput id="rs-w" value={s.width} min={1} max={16000} suffix="px" onChange={(v) => onChange({ width: v })} /></Field>
                <button type="button" aria-pressed={s.keepAspect} aria-label={s.keepAspect ? 'Aspect ratio locked. Click to unlock' : 'Aspect ratio unlocked. Click to lock'} onClick={() => onChange({ keepAspect: !s.keepAspect })}
                  className={cx('grid h-11 w-11 place-items-center rounded-lg border', s.keepAspect ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}>
                  {s.keepAspect ? <Link2 className="h-4 w-4" aria-hidden /> : <Link2Off className="h-4 w-4" aria-hidden />}
                </button>
                <Field label="Height" htmlFor="rs-h"><NumberInput id="rs-h" value={s.height} min={1} max={16000} suffix="px" onChange={(v) => onChange({ height: v })} /></Field>
              </div>
              <p className="text-xs leading-5 text-muted">
                {s.keepAspect ? 'Aspect ratio is kept. Fill one side and the other follows for every image; fill both to fit each image inside that box.' : 'Aspect ratio is NOT kept: images are stretched to exactly this size.'}
              </p>
              {bothDims && s.keepAspect ? (
                <Field label="When both sides are set">
                  <Segmented label="Fit mode" value={s.fit} onChange={(fit) => onChange({ fit })} options={[{ value: 'inside', label: 'Fit inside' }, { value: 'cover', label: 'Crop to fill' }]} />
                </Field>
              ) : null}
            </div>
          ) : null}
          {s.resizeMode === 'percent' ? <Slider label="Scale" value={s.percent} min={5} max={200} step={5} onChange={(p) => onChange({ percent: p })} display={`${s.percent}%`} /> : null}
          {s.resizeMode !== 'none' ? (
            <>
              <Toggle checked={s.allowUpscale} onChange={(v) => onChange({ allowUpscale: v })} label="Allow enlarging" description="Off by default: images are never made bigger than the original." />
              {s.allowUpscale ? <Callout tone="warn">Enlarging cannot add real detail. Pictures made bigger than the original often look soft or blurry.</Callout> : null}
            </>
          ) : null}
        </section>
      ) : null}

      {has('limits') ? (
        <section className="space-y-3" aria-label="Maximum dimensions">
          <Toggle checked={s.limitEnabled} onChange={(v) => onChange({ limitEnabled: v })} label="Limit maximum dimensions" description="Shrinks only images larger than this. Smaller images are left alone." />
          {s.limitEnabled ? (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Max width" htmlFor="mx-w"><NumberInput id="mx-w" value={s.maxWidth} min={1} suffix="px" onChange={(v) => onChange({ maxWidth: v })} /></Field>
              <Field label="Max height" htmlFor="mx-h"><NumberInput id="mx-h" value={s.maxHeight} min={1} suffix="px" onChange={(v) => onChange({ maxHeight: v })} /></Field>
            </div>
          ) : null}
        </section>
      ) : null}

      {has('metadata') ? (
        <section className="space-y-2" aria-label="Metadata">
          <Field label="Metadata (EXIF, GPS, camera info)">
            <Segmented label="Metadata" value={s.metadata} onChange={(m) => onChange({ metadata: m })} options={[{ value: 'strip', label: 'Remove' }, { value: 'keep', label: 'Keep' }]} />
          </Field>
          <p className="text-xs leading-5 text-muted">{s.metadata === 'strip' ? 'Location and camera details are removed. Recommended before sharing photos.' : 'Kept only for JPG → JPG. For every other conversion metadata is removed and you are told.'}</p>
        </section>
      ) : null}

      {has('advanced') ? (
        <Disclosure title="Advanced options">
          <Slider label="Encoder effort" value={s.effort} min={0} max={9} onChange={(e) => onChange({ effort: e })} display={`${s.effort}`} />
          <p className="-mt-2 text-xs leading-5 text-muted">Higher effort is slower and can make slightly smaller files (PNG, WebP, AVIF).</p>
          {out === 'ico' ? (
            <fieldset className="space-y-1">
              <legend className="mb-1 text-sm font-semibold">Icon sizes</legend>
              <div className="flex flex-wrap gap-x-4">
                {[16, 24, 32, 48, 64, 128, 256].map((n) => (
                  <Checkbox key={n} label={`${n}px`} checked={s.icoSizes.includes(n)} onChange={(c) => onChange({ icoSizes: c ? [...s.icoSizes, n].sort((a, b) => a - b) : s.icoSizes.filter((x) => x !== n) })} />
                ))}
              </div>
            </fieldset>
          ) : null}
        </Disclosure>
      ) : null}
    </div>
  );
}
