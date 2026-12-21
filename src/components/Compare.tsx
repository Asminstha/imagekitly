import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatBytes } from '../engine/bytes';
import { FORMATS } from '../engine/formats';
import type { QueueItem } from '../hooks/useImageQueue';
import { Badge, Button, Callout, Segmented, cx } from './ui';
import { Download, Maximize2, ZoomIn, ZoomOut } from './icons';
import { downloadBlob } from '../utils/files';

/** Before/after slider. Both images share one box so they line up exactly at any zoom. */
export function CompareSlider({ before, after, zoom }: { before: string; after: string; zoom: number }) {
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setFromX = useCallback((clientX: number) => {
    const el = box.current; if (!el) return;
    const r = el.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  }, []);
  const down = (e: PointerEvent) => { dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setFromX(e.clientX); };
  const move = (e: PointerEvent) => { if (dragging.current) setFromX(e.clientX); };
  const up = () => { dragging.current = false; };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setPos((p) => Math.max(0, p - 5)); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setPos((p) => Math.min(100, p + 5)); }
    if (e.key === 'Home') setPos(0);
    if (e.key === 'End') setPos(100);
  };

  return (
    <div className="max-h-[60vh] overflow-auto rounded-lg border border-line checker">
      <div ref={box} className="relative select-none touch-none" style={{ width: `${zoom * 100}%` }}>
        <img src={after} alt="Processed image" className="block w-full" draggable={false} />
        <img src={before} alt="Original image" className="absolute inset-0 block h-full w-full" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} draggable={false} />
        <div
          role="slider" tabIndex={0} aria-label="Comparison position: original on the left, processed on the right" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
          className="absolute inset-y-0 z-10 w-10 -translate-x-1/2 cursor-ew-resize" style={{ left: `${pos}%` }}
        >
          <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]" />
          <div className="absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-accent font-mono text-xs font-bold text-[#15161a] shadow-pop ring-2 ring-white">⇆</div>
        </div>
        <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">Original</span>
        <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">Processed</span>
      </div>
    </div>
  );
}

function Stat({ label, from, to, tone }: { label: string; from: string; to: string; tone?: 'ok' | 'bad' | 'neutral' }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="label-mono">{label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2 font-mono text-sm tabular-nums">
        <span className="text-muted">{from}</span><span aria-hidden className="text-muted">→</span>
        <span className={cx('font-bold', tone === 'ok' && 'text-ok', tone === 'bad' && 'text-bad')}>{to}</span>
      </div>
    </div>
  );
}

type ViewMode = 'slider' | 'side' | 'result';

export function PreviewPanel({ item }: { item: QueueItem }) {
  const r = item.result;
  const [view, setView] = useState<ViewMode>('slider');
  const [zoom, setZoom] = useState(1);
  if (!r) return null;
  const canCompare = !!item.previewUrl;
  const mode: ViewMode = canCompare ? view : 'result';
  const src = FORMATS[item.format ?? 'png'].label;
  const out = FORMATS[r.format].label;
  const sizeTone = r.larger ? 'bad' : 'ok';
  const dims = (w?: number, h?: number) => (w && h ? `${w}×${h}` : '—');

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="File size" from={formatBytes(r.originalBytes)} to={formatBytes(r.size)} tone={sizeTone} />
        <Stat label={r.larger ? 'Change' : 'Space saved'} from="" to={`${r.larger ? '+' : '−'}${formatBytes(Math.abs(r.savedBytes))} (${Math.abs(r.savedPercent).toFixed(1)}%)`} tone={sizeTone} />
        <Stat label="Dimensions" from={dims(r.originalWidth, r.originalHeight)} to={dims(r.width, r.height)} />
        <Stat label="Format" from={src} to={`${out}${r.lossless ? ' · lossless' : r.quality ? ` · q${r.quality}` : ''}`} />
      </div>

      {r.larger ? <Callout tone="warn" title="The result is larger than the original">Try a lower quality, a smaller size, or a different format. You can also simply keep the original.</Callout> : null}
      {r.targetBytes ? (
        <Callout tone={r.targetMet ? 'ok' : 'warn'} title={r.targetMet ? 'Target size reached' : 'Target size not reached'}>
          Aimed for {formatBytes(r.targetBytes)}, achieved {formatBytes(r.size)}{r.quality ? ` at quality ${r.quality}` : ''}.
        </Callout>
      ) : null}
      {r.warnings.map((w) => <Callout key={w} tone="warn">{w}</Callout>)}
      {r.notes.map((n) => <Callout key={n}>{n}</Callout>)}
      {item.animated ? <Callout tone="warn">This image is animated. Only the first frame was processed.</Callout> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {canCompare ? (
          <div className="w-full max-w-xs">
            <Segmented label="Preview mode" value={mode} onChange={setView} options={[{ value: 'slider', label: 'Slider' }, { value: 'side', label: 'Side by side' }, { value: 'result', label: 'Result' }]} />
          </div>
        ) : <Badge>Original cannot be previewed in this browser: showing result</Badge>}
        <div className="flex items-center gap-1" role="group" aria-label="Zoom">
          <Button size="sm" variant="secondary" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} disabled={zoom <= 1} icon={<ZoomOut className="h-4 w-4" aria-hidden />} />
          <span className="w-14 text-center font-mono text-sm tabular-nums" aria-live="polite">{zoom === 1 ? 'Fit' : `${Math.round(zoom * 100)}%`}</span>
          <Button size="sm" variant="secondary" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(5, z + 0.5))} disabled={zoom >= 5} icon={<ZoomIn className="h-4 w-4" aria-hidden />} />
          <Button size="sm" variant="secondary" aria-label="Fit to screen" onClick={() => setZoom(1)} icon={<Maximize2 className="h-4 w-4" aria-hidden />} />
        </div>
      </div>

      {mode === 'slider' && item.previewUrl ? <CompareSlider before={item.previewUrl} after={r.url} zoom={zoom} /> : null}
      {mode === 'side' && item.previewUrl ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[{ label: `Original · ${formatBytes(r.originalBytes)}`, src: item.previewUrl }, { label: `Processed · ${formatBytes(r.size)}`, src: r.url }].map((p) => (
            <figure key={p.label} className="space-y-1">
              <div className="max-h-[50vh] overflow-auto rounded-lg border border-line checker"><img src={p.src} alt={p.label} style={{ width: `${zoom * 100}%` }} className="block max-w-none" /></div>
              <figcaption className="label-mono">{p.label}</figcaption>
            </figure>
          ))}
        </div>
      ) : null}
      {mode === 'result' ? (
        <div className="max-h-[60vh] overflow-auto rounded-lg border border-line checker"><img src={r.url} alt="Processed result" style={{ width: `${zoom * 100}%` }} className="mx-auto block max-w-none" /></div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">{r.verified ? 'Output re-opened and checked.' : 'Output could not be independently re-checked on this device.'} Processed in {(r.ms / 1000).toFixed(2)} s.</p>
        <Button variant="primary" icon={<Download className="h-4 w-4" aria-hidden />} onClick={() => downloadBlob(r.blob, r.filename)}>Download {r.filename}</Button>
      </div>
    </div>
  );
}
