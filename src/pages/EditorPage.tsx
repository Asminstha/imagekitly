import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { CROP_RATIOS } from '../config/presets';
import { formatBytes } from '../engine/bytes';
import { applyEdits, cropRaw } from '../engine/filters';
import { FORMATS } from '../engine/formats';
import { ImageError, type EditOps, type FormatId, type ProcessOptions, type RawImage } from '../engine/types';
import { adaptiveLimits, validateBytes } from '../engine/validate';
import { WorkerPool } from '../workers/pool';
import type { WorkerInput } from '../workers/protocol';
import { Dropzone } from '../components/Dropzone';
import { Badge, Button, Callout, Field, NumberInput, Select, Slider, Toggle, cx, useToast } from '../components/ui';
import { Crop, Download, FlipHorizontal2, FlipVertical2, Redo2, RotateCcw, RotateCw, Undo2, Trash2 } from '../components/icons';
import { dragRect, rectForAspect, refitToAspect, roundRect, scaleRect, type Handle, type Rect } from '../utils/cropMath';
import { deviceMemoryGb, downloadBlob, isMobileDevice, readFileBytes, uid } from '../utils/files';
import { outputFileName } from '../utils/settings';
import { rasteriseSvg } from '../utils/svgRaster';
import { Page } from './shared';

const PREVIEW_MAX = 900;

interface EditState {
  rotate: 0 | 90 | 180 | 270;
  flipH: boolean; flipV: boolean;
  brightness: number; contrast: number; saturation: number;
  grayscale: boolean; blur: number; sharpen: number;
  opacity: number;
  keyEnabled: boolean; keyColor: string; keyTolerance: number;
  bgEnabled: boolean; bgColor: string;
  crop: Rect | null; // in preview pixel coordinates of the UNROTATED source
}

const INITIAL: EditState = {
  rotate: 0, flipH: false, flipV: false, brightness: 0, contrast: 0, saturation: 0, grayscale: false, blur: 0, sharpen: 0, opacity: 100,
  keyEnabled: false, keyColor: '#ffffff', keyTolerance: 12, bgEnabled: false, bgColor: '#ffffff', crop: null,
};

function toEditOps(s: EditState, blurScale = 1): EditOps {
  return {
    rotate: s.rotate, flipH: s.flipH, flipV: s.flipV, brightness: s.brightness, contrast: s.contrast, saturation: s.saturation,
    grayscale: s.grayscale, blur: s.blur * blurScale, sharpen: s.sharpen, opacity: s.opacity,
    removeColor: s.keyEnabled ? { color: s.keyColor, tolerance: s.keyTolerance } : undefined,
    background: s.bgEnabled ? s.bgColor : undefined,
  };
}

interface Loaded { file: File; name: string; bytes: Uint8Array; format: FormatId; preview: RawImage; scale: number; fullW: number; fullH: number; svgRaw?: RawImage }

async function bitmapToPreview(bmp: ImageBitmap): Promise<{ preview: RawImage; scale: number; fullW: number; fullH: number }> {
  const fullW = bmp.width; const fullH = bmp.height;
  const scale = Math.min(1, PREVIEW_MAX / Math.max(fullW, fullH));
  const w = Math.max(1, Math.round(fullW * scale)); const h = Math.max(1, Math.round(fullH * scale));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new ImageError('codec-unavailable', 'Canvas is not available in this browser.');
  ctx.drawImage(bmp, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  bmp.close();
  return { preview: { width: w, height: h, data: d.data }, scale, fullW, fullH };
}

function EditorTool() {
  const toast = useToast();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<EditState>(INITIAL);
  const [past, setPast] = useState<EditState[]>([]);
  const [future, setFuture] = useState<EditState[]>([]);
  const lastCommit = useRef<{ key: string; t: number }>({ key: '', t: 0 });
  const [cropMode, setCropMode] = useState(false);
  const [ratio, setRatio] = useState<number | null>(null);
  const [exportFormat, setExportFormat] = useState<FormatId>('png');
  const [quality, setQuality] = useState(90);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<{ size: number; w: number; h: number; name: string; warnings: string[]; notes: string[] } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const poolRef = useRef<WorkerPool | null>(null);
  const limits = useMemo(() => adaptiveLimits(deviceMemoryGb(), isMobileDevice()), []);

  useEffect(() => () => { abortRef.current?.abort(); poolRef.current?.dispose(); }, []);

  /* ── history ─────────────────────────────────────────────────────────────────────── */
  const commit = useCallback((next: EditState, key = '') => {
    const now = Date.now();
    const coalesce = key && lastCommit.current.key === key && now - lastCommit.current.t < 800;
    lastCommit.current = { key, t: now };
    setState((cur) => {
      if (!coalesce) setPast((p) => [...p.slice(-49), cur]);
      return next;
    });
    setFuture([]);
  }, []);
  const update = useCallback((p: Partial<EditState>, key = '') => commit({ ...state, ...p }, key), [commit, state]);
  const undo = useCallback(() => setPast((p) => {
    if (!p.length) return p;
    const prev = p[p.length - 1]!;
    setFuture((f) => [state, ...f]); setState(prev); lastCommit.current = { key: '', t: 0 };
    return p.slice(0, -1);
  }), [state]);
  const redo = useCallback(() => setFuture((f) => {
    if (!f.length) return f;
    const [next, ...rest] = f;
    setPast((p) => [...p, state]); setState(next!); lastCommit.current = { key: '', t: 0 };
    return rest;
  }), [state]);
  const reset = useCallback(() => { commit({ ...INITIAL }); setCropMode(false); setRatio(null); }, [commit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') && (t as HTMLInputElement).type !== 'range') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  /* ── loading ─────────────────────────────────────────────────────────────────────── */
  const ensurePool = () => (poolRef.current ??= new WorkerPool(1));

  const load = useCallback(async (files: File[]) => {
    const file = files[0]; if (!file) return;
    if (files.length > 1) toast('The editor works on one image at a time. Use Bulk Tools for many images.', 'info');
    setLoading(true); setLastExport(null);
    try {
      const bytes = await readFileBytes(file);
      const p = validateBytes(bytes, file.name, limits);
      let result: { preview: RawImage; scale: number; fullW: number; fullH: number; svgRaw?: RawImage };
      if (p.format === 'svg') {
        const { raw } = await rasteriseSvg(bytes, { outputFormat: 'png', mode: 'lossless', quality: 100, metadata: 'strip', background: '#ffffff' }, limits.maxPixels);
        const c = document.createElement('canvas'); c.width = raw.width; c.height = raw.height;
        c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(raw.data), raw.width, raw.height), 0, 0);
        const bmp = await createImageBitmap(c);
        result = { ...(await bitmapToPreview(bmp)), svgRaw: raw };
      } else {
        let bmp: ImageBitmap | null = null;
        try { bmp = await createImageBitmap(file); } catch { bmp = null; }
        if (!bmp) {
          // Formats the browser cannot show (TIFF, HEIC, JXL, TGA…): convert once to PNG in a worker, then preview that.
          const ac = new AbortController(); abortRef.current = ac;
          const job = await ensurePool().run({
            id: uid(), input: { kind: 'bytes', bytes: bytes.slice().buffer as ArrayBuffer, name: file.name }, limits,
            options: { outputFormat: 'png', mode: 'lossless', quality: 100, metadata: 'strip', background: '#ffffff', verify: false, effort: 0 },
          }, ac.signal);
          bmp = await createImageBitmap(new Blob([job.bytes], { type: 'image/png' }));
        }
        result = await bitmapToPreview(bmp);
      }
      setLoaded({ file, name: file.name, bytes, format: p.format, ...result });
      setState({ ...INITIAL }); setPast([]); setFuture([]); setCropMode(false); setRatio(null);
      setExportFormat(p.format === 'jpeg' ? 'jpeg' : p.format === 'webp' ? 'webp' : 'png');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'This image could not be opened.', 'error');
    } finally { setLoading(false); }
  }, [limits, toast]);

  /* ── preview rendering ───────────────────────────────────────────────────────────── */
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || !loaded) return;
    const id = window.setTimeout(() => {
      const src = loaded.preview;
      let img: RawImage = src;
      if (!cropMode) {
        if (state.crop) img = cropRaw(img, state.crop);
        img = applyEdits(img, toEditOps(state, loaded.scale));
      }
      cv.width = img.width; cv.height = img.height;
      cv.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
    }, 24);
    return () => window.clearTimeout(id);
  }, [loaded, state, cropMode]);

  /* ── crop interaction ────────────────────────────────────────────────────────────── */
  const bounds = loaded ? { width: loaded.preview.width, height: loaded.preview.height } : { width: 1, height: 1 };
  const cropRect: Rect = state.crop ?? { x: 0, y: 0, width: bounds.width, height: bounds.height };
  const drag = useRef<{ handle: Handle; sx: number; sy: number; start: Rect } | null>(null);

  const onCropDown = (handle: Handle) => (e: RPointerEvent) => {
    e.stopPropagation(); e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { handle, sx: e.clientX, sy: e.clientY, start: cropRect };
  };
  const onCropMove = (e: RPointerEvent) => {
    const d = drag.current; const cv = canvasRef.current; if (!d || !cv) return;
    const k = cv.width / cv.getBoundingClientRect().width; // screen px → preview px
    const next = dragRect(d.start, d.handle, (e.clientX - d.sx) * k, (e.clientY - d.sy) * k, bounds, ratio);
    commit({ ...state, crop: next }, 'crop');
  };
  const onCropUp = () => { drag.current = null; };

  const startCrop = () => {
    if (!loaded) return;
    setCropMode(true);
    if (!state.crop) commit({ ...state, crop: rectForAspect(bounds, ratio, 0.8) });
  };
  const applyRatio = (r: number | null) => {
    setRatio(r);
    if (loaded && cropMode) commit({ ...state, crop: r ? refitToAspect(cropRect, r, bounds) : cropRect });
  };
  const fullCrop = loaded && state.crop ? roundRect(scaleRect(state.crop, 1 / loaded.scale)) : null;
  const setFullCrop = (p: Partial<Rect>) => {
    if (!loaded) return;
    const cur = fullCrop ?? { x: 0, y: 0, width: loaded.fullW, height: loaded.fullH };
    const n = { ...cur, ...p };
    const x = Math.max(0, Math.min(loaded.fullW - 1, n.x)); const y = Math.max(0, Math.min(loaded.fullH - 1, n.y));
    const w = Math.max(1, Math.min(loaded.fullW - x, n.width)); const h = Math.max(1, Math.min(loaded.fullH - y, n.height));
    commit({ ...state, crop: scaleRect({ x, y, width: w, height: h }, loaded.scale) }, 'cropnum');
  };

  /* ── export ──────────────────────────────────────────────────────────────────────── */
  const doExport = async () => {
    if (!loaded) return;
    setExporting(true); setLastExport(null);
    const ac = new AbortController(); abortRef.current = ac;
    try {
      const options: ProcessOptions = {
        outputFormat: exportFormat, mode: 'custom', quality, metadata: 'strip', background: state.bgEnabled ? state.bgColor : '#ffffff', verify: true,
        crop: fullCrop ?? undefined, edits: toEditOps(state, 1),
      };
      const input: WorkerInput = loaded.svgRaw
        ? { kind: 'raw', width: loaded.svgRaw.width, height: loaded.svgRaw.height, data: loaded.svgRaw.data.slice().buffer as ArrayBuffer, name: loaded.name, sourceFormat: 'svg', originalBytes: loaded.bytes.length }
        : { kind: 'bytes', bytes: loaded.bytes.slice().buffer as ArrayBuffer, name: loaded.name };
      const res = await ensurePool().run({ id: uid(), input, options, limits }, ac.signal);
      const blob = new Blob([res.bytes], { type: res.mime });
      const name = outputFileName(loaded.name, res.ext, res.sourceFormat === res.outputFormat).replace(/(\.[a-z0-9]+)$/i, '-edited$1');
      downloadBlob(blob, name);
      setLastExport({ size: blob.size, w: res.width, h: res.height, name, warnings: res.warnings, notes: res.notes });
    } catch (e) {
      if (!(e instanceof ImageError && e.code === 'cancelled')) toast(e instanceof Error ? e.message : 'Export failed.', 'error');
    } finally { setExporting(false); }
  };

  const lossyExport = exportFormat === 'jpeg' || exportFormat === 'webp' || exportFormat === 'avif';
  const transparentNeeded = exportFormat === 'jpeg';
  const edited = JSON.stringify({ ...state, crop: null }) !== JSON.stringify({ ...INITIAL, crop: null }) || !!state.crop;

  if (!loaded) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Dropzone onFiles={(f) => void load(f)} multiple={false} id="editor-input" title={loading ? 'Opening image…' : 'Drop an image to edit, or click to browse'} hint="Crop, rotate, flip and adjust. Editing is non-destructive: your original is never changed, and the export is rendered from the full-resolution original." />
        {loading ? <p role="status" className="text-center text-sm text-muted">Reading and decoding…</p> : null}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-3">
        <div className="card flex flex-wrap items-center gap-2 p-2" role="toolbar" aria-label="Editor actions">
          <Button size="sm" onClick={undo} disabled={!past.length} icon={<Undo2 className="h-4 w-4" aria-hidden />}>Undo</Button>
          <Button size="sm" onClick={redo} disabled={!future.length} icon={<Redo2 className="h-4 w-4" aria-hidden />}>Redo</Button>
          <Button size="sm" onClick={reset} disabled={!edited} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>Reset</Button>
          <div className="ml-auto flex items-center gap-2">
            <Badge>{FORMATS[loaded.format].label}</Badge>
            <span className="font-mono text-xs text-muted">{loaded.fullW}×{loaded.fullH} · {formatBytes(loaded.bytes.length)}</span>
            <Button size="sm" variant="ghost" aria-label="Close image" onClick={() => { setLoaded(null); setState({ ...INITIAL }); }} icon={<Trash2 className="h-4 w-4" aria-hidden />} />
          </div>
        </div>

        <div className="card checker relative flex min-h-[18rem] items-center justify-center overflow-hidden p-3">
          <div className="relative inline-block max-w-full">
            <canvas ref={canvasRef} role="img" aria-label={cropMode ? 'Image with crop selection' : 'Edited image preview'} className="block max-h-[68vh] max-w-full" />
            {cropMode ? (
              <div className="absolute inset-0 touch-none" onPointerMove={onCropMove} onPointerUp={onCropUp} onPointerCancel={onCropUp}>
                <div className="absolute inset-0 bg-black/55" style={{ clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 ${(cropRect.y / bounds.height) * 100}%,${(cropRect.x / bounds.width) * 100}% ${(cropRect.y / bounds.height) * 100}%,${(cropRect.x / bounds.width) * 100}% ${((cropRect.y + cropRect.height) / bounds.height) * 100}%,${((cropRect.x + cropRect.width) / bounds.width) * 100}% ${((cropRect.y + cropRect.height) / bounds.height) * 100}%,${((cropRect.x + cropRect.width) / bounds.width) * 100}% ${(cropRect.y / bounds.height) * 100}%,0 ${(cropRect.y / bounds.height) * 100}%)` }} />
                <div onPointerDown={onCropDown('move')} className="absolute cursor-move border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6)]"
                  style={{ left: `${(cropRect.x / bounds.width) * 100}%`, top: `${(cropRect.y / bounds.height) * 100}%`, width: `${(cropRect.width / bounds.width) * 100}%`, height: `${(cropRect.height / bounds.height) * 100}%` }}>
                  {(['nw', 'ne', 'sw', 'se'] as const).map((h) => (
                    <div key={h} onPointerDown={onCropDown(h)} aria-hidden
                      className={cx('absolute h-6 w-6 rounded-sm border-2 border-white bg-accent shadow', h.includes('n') ? '-top-3' : '-bottom-3', h.includes('w') ? '-left-3' : '-right-3', h === 'nw' || h === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize')} />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
        {cropMode ? <p className="text-xs text-muted">Drag the selection or its corners. You can also type exact pixel values on the right. Rotation and filters apply after cropping.</p> : <p className="text-xs text-muted">Preview is shown at reduced size for speed. The exported file is rendered from the full {loaded.fullW}×{loaded.fullH} original.</p>}

        {lastExport ? (
          <Callout tone="ok" title={`Exported ${lastExport.name}`}>
            {lastExport.w}×{lastExport.h} · {formatBytes(lastExport.size)}. {lastExport.warnings.concat(lastExport.notes).join(' ')}
          </Callout>
        ) : null}
      </div>

      <aside aria-label="Edit controls" className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="card space-y-4 p-4">
          <h2 className="label-mono">Crop &amp; orientation</h2>
          {!cropMode ? (
            <Button className="w-full" onClick={startCrop} icon={<Crop className="h-4 w-4" aria-hidden />}>{state.crop ? 'Adjust crop' : 'Crop'}</Button>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Aspect ratio">
                {CROP_RATIOS.map((r) => (
                  <button key={r.label} type="button" role="radio" aria-checked={ratio === r.value} onClick={() => applyRatio(r.value)}
                    className={cx('min-h-[36px] rounded-md border px-2.5 text-sm font-semibold', ratio === r.value ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}>{r.label}</button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="X" htmlFor="cx"><NumberInput id="cx" value={fullCrop?.x ?? 0} min={0} suffix="px" onChange={(v) => setFullCrop({ x: v ?? 0 })} /></Field>
                <Field label="Y" htmlFor="cy"><NumberInput id="cy" value={fullCrop?.y ?? 0} min={0} suffix="px" onChange={(v) => setFullCrop({ y: v ?? 0 })} /></Field>
                <Field label="Width" htmlFor="cw"><NumberInput id="cw" value={fullCrop?.width ?? loaded.fullW} min={1} suffix="px" onChange={(v) => setFullCrop({ width: v ?? 1 })} /></Field>
                <Field label="Height" htmlFor="ch"><NumberInput id="ch" value={fullCrop?.height ?? loaded.fullH} min={1} suffix="px" onChange={(v) => setFullCrop({ height: v ?? 1 })} /></Field>
              </div>
              <div className="flex gap-2">
                <Button variant="primary" className="flex-1" onClick={() => setCropMode(false)}>Apply crop</Button>
                <Button className="flex-1" onClick={() => { commit({ ...state, crop: null }); setCropMode(false); }}>Remove crop</Button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-4 gap-2">
            <Button aria-label="Rotate left 90 degrees" onClick={() => update({ rotate: ((state.rotate + 270) % 360) as EditState['rotate'] })} icon={<RotateCcw className="h-4 w-4" aria-hidden />} />
            <Button aria-label="Rotate right 90 degrees" onClick={() => update({ rotate: ((state.rotate + 90) % 360) as EditState['rotate'] })} icon={<RotateCw className="h-4 w-4" aria-hidden />} />
            <Button aria-label="Flip horizontally" aria-pressed={state.flipH} className={state.flipH ? 'ring-2 ring-accent' : ''} onClick={() => update({ flipH: !state.flipH })} icon={<FlipHorizontal2 className="h-4 w-4" aria-hidden />} />
            <Button aria-label="Flip vertically" aria-pressed={state.flipV} className={state.flipV ? 'ring-2 ring-accent' : ''} onClick={() => update({ flipV: !state.flipV })} icon={<FlipVertical2 className="h-4 w-4" aria-hidden />} />
          </div>
        </div>

        <div className="card space-y-3 p-4">
          <h2 className="label-mono">Adjust</h2>
          <Slider label="Brightness" min={-100} max={100} value={state.brightness} onChange={(v) => update({ brightness: v }, 'b')} />
          <Slider label="Contrast" min={-100} max={100} value={state.contrast} onChange={(v) => update({ contrast: v }, 'c')} />
          <Slider label="Saturation" min={-100} max={100} value={state.saturation} onChange={(v) => update({ saturation: v }, 's')} />
          <Slider label="Blur" min={0} max={30} step={0.5} value={state.blur} display={`${state.blur}px`} onChange={(v) => update({ blur: v }, 'bl')} />
          <Slider label="Sharpen" min={0} max={300} step={5} value={state.sharpen} display={`${state.sharpen}%`} onChange={(v) => update({ sharpen: v }, 'sh')} />
          <Toggle label="Grayscale" checked={state.grayscale} onChange={(v) => update({ grayscale: v })} />
        </div>

        <div className="card space-y-3 p-4">
          <h2 className="label-mono">Transparency &amp; background</h2>
          <Slider label="Opacity" min={0} max={100} value={state.opacity} display={`${state.opacity}%`} onChange={(v) => update({ opacity: v }, 'op')} />
          <Toggle label="Make a colour transparent" description="Removes a solid background, e.g. white." checked={state.keyEnabled} onChange={(v) => update({ keyEnabled: v })} />
          {state.keyEnabled ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2"><input type="color" aria-label="Colour to remove" className="h-11 w-14 rounded-lg border border-line bg-surface p-1" value={state.keyColor} onChange={(e) => update({ keyColor: e.target.value }, 'kc')} /><span className="font-mono text-sm">{state.keyColor}</span></div>
              <Slider label="Tolerance" min={1} max={60} value={state.keyTolerance} onChange={(v) => update({ keyTolerance: v }, 'kt')} />
            </div>
          ) : null}
          <Toggle label="Fill background colour" description="Flattens transparency onto a solid colour." checked={state.bgEnabled} onChange={(v) => update({ bgEnabled: v })} />
          {state.bgEnabled ? <div className="flex items-center gap-2"><input type="color" aria-label="Background colour" className="h-11 w-14 rounded-lg border border-line bg-surface p-1" value={state.bgColor} onChange={(e) => update({ bgColor: e.target.value }, 'bg')} /><span className="font-mono text-sm">{state.bgColor}</span></div> : null}
        </div>

        <div className="card space-y-3 p-4">
          <h2 className="label-mono">Export</h2>
          <Field label="Format" htmlFor="ex-format">
            <Select id="ex-format" value={exportFormat} onChange={(v) => setExportFormat(v as FormatId)} options={(['png', 'jpeg', 'webp', 'avif'] as FormatId[]).map((f) => ({ value: f, label: FORMATS[f].label }))} />
          </Field>
          {lossyExport ? <Slider label="Quality" value={quality} onChange={setQuality} /> : <p className="text-xs text-muted">PNG is lossless: every edited pixel is kept exactly.</p>}
          {transparentNeeded ? <p className="text-xs text-muted">JPG cannot store transparency. Transparent areas are filled with {state.bgEnabled ? state.bgColor : 'white'}.</p> : null}
          <p className="font-mono text-xs text-muted">Output size: {fullCrop ? `${fullCrop.width}×${fullCrop.height}` : `${loaded.fullW}×${loaded.fullH}`}{state.rotate % 180 === 90 ? ' (rotated)' : ''}. Use the Resize page to change dimensions.</p>
          <Button variant="primary" className="w-full" size="lg" loading={exporting} onClick={() => void doExport()} icon={<Download className="h-4 w-4" aria-hidden />}>{exporting ? 'Rendering…' : 'Export & download'}</Button>
          {exporting ? <Button className="w-full" onClick={() => abortRef.current?.abort()}>Cancel</Button> : null}
        </div>
      </aside>
    </div>
  );
}

export default function EditorPage() {
  return (
    <Page path="/editor" eyebrow="05 / Edit" title="Image editor" lead="Crop, rotate, flip and adjust. Non-destructive, with undo and redo. The export is rendered from your full-resolution original.">
      <EditorTool />
    </Page>
  );
}
