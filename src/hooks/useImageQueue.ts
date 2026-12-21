import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getEntitlements } from '../config/entitlements';
import { BatchProcessor } from '../engine/batch';
import { formatBytes, percentSaved } from '../engine/bytes';
import { FORMATS } from '../engine/formats';
import { ImageError, type FormatId, type Stage } from '../engine/types';
import { adaptiveLimits, mimeAgrees, validateBytes } from '../engine/validate';
import { zipParts } from '../engine/zip';
import type { WireResult, WorkerInput } from '../workers/protocol';
import { WorkerPool } from '../workers/pool';
import { BROWSER_DISPLAYABLE, deviceMemoryGb, downloadBlob, isMobileDevice, memoryBudgetBytes, pickConcurrency, readFileBytes, uid } from '../utils/files';
import { outputFileName, toProcessOptions, type ItemOverride, type Settings } from '../utils/settings';
import { rasteriseSvg, svgThumbUrl } from '../utils/svgRaster';

export type ItemStatus = 'ready' | 'queued' | 'processing' | 'done' | 'error' | 'cancelled' | 'rejected';

export interface ItemResult {
  url: string;
  blob: Blob;
  filename: string;
  size: number;
  width: number;
  height: number;
  format: FormatId;
  ext: string;
  mime: string;
  originalBytes: number;
  originalWidth: number;
  originalHeight: number;
  lossless: boolean;
  quality?: number;
  targetBytes?: number;
  targetMet?: boolean;
  larger: boolean;
  verified: boolean;
  metadataKept: boolean;
  transparencyFlattened: boolean;
  notes: string[];
  warnings: string[];
  ms: number;
  savedBytes: number;
  savedPercent: number;
}

export interface QueueItem {
  id: string;
  file: File;
  name: string;
  size: number;
  format: FormatId | null;
  width?: number;
  height?: number;
  animated: boolean;
  hasAlpha?: boolean;
  previewUrl?: string;
  notice?: string;
  status: ItemStatus;
  stage?: Stage;
  progress: number;
  error?: string;
  errorCode?: string;
  override?: ItemOverride;
  result?: ItemResult;
}

export interface QueueStats {
  total: number; done: number; failed: number; active: number; rejected: number;
  originalBytes: number; outputBytes: number; savedBytes: number; savedPercent: number;
}

export interface UseImageQueueOptions {
  /** Restrict accepted source formats (tool pages). */
  accept?: FormatId[];
  /** Latest settings at the moment processing starts. */
  getSettings: () => Settings;
  onNotice?: (message: string, kind?: 'info' | 'error' | 'success') => void;
}

interface Job { settings: Settings; override?: ItemOverride; runId: string; /** estimated working memory in bytes */ cost: number }
interface JobResult { wire: WireResult; svgRemoved: string[] }

const revoke = (url?: string) => { if (url) URL.revokeObjectURL(url); };

export function useImageQueue({ accept, getSettings, onNotice }: UseImageQueueOptions) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const itemsRef = useRef<QueueItem[]>([]);
  itemsRef.current = items;
  const noticeRef = useRef(onNotice); noticeRef.current = onNotice;
  const getSettingsRef = useRef(getSettings); getSettingsRef.current = getSettings;
  const acceptRef = useRef(accept); acceptRef.current = accept;
  const [concurrency, setConcurrencyState] = useState<number>(() => (typeof navigator === 'undefined' ? 2 : pickConcurrency()));
  const maxConcurrency = useMemo(() => (typeof navigator === 'undefined' ? 4 : Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4)))), []);

  const limits = useMemo(() => adaptiveLimits(deviceMemoryGb(), isMobileDevice()), []);
  const poolRef = useRef<WorkerPool | null>(null);
  const batchRef = useRef<BatchProcessor<Job, JobResult> | null>(null);

  const patch = useCallback((id: string, p: Partial<QueueItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...p } : it)));
  }, []);

  const buildResult = useCallback((item: QueueItem, r: JobResult): ItemResult => {
    const { wire } = r;
    const blob = new Blob([wire.bytes], { type: wire.mime });
    const sameFormat = wire.sourceFormat === wire.outputFormat;
    const notes = [...wire.notes];
    if (r.svgRemoved.length) notes.push(`For safety, these were removed from the SVG: ${r.svgRemoved.join(', ')}.`);
    return {
      url: URL.createObjectURL(blob), blob, filename: outputFileName(item.name, wire.ext, sameFormat), size: blob.size,
      width: wire.width, height: wire.height, format: wire.outputFormat, ext: wire.ext, mime: wire.mime,
      originalBytes: wire.originalBytes, originalWidth: wire.originalWidth, originalHeight: wire.originalHeight,
      lossless: wire.lossless, quality: wire.quality, targetBytes: wire.targetBytes, targetMet: wire.targetMet, larger: wire.larger,
      verified: wire.verified, metadataKept: wire.metadataKept, transparencyFlattened: wire.transparencyFlattened,
      notes, warnings: wire.warnings, ms: wire.ms,
      savedBytes: wire.originalBytes - blob.size, savedPercent: percentSaved(wire.originalBytes, blob.size),
    };
  }, []);

  // Lazily create the worker pool and the batch scheduler.
  const ensureEngine = useCallback((): BatchProcessor<Job, JobResult> => {
    if (batchRef.current) return batchRef.current;
    const pool = new WorkerPool(maxConcurrency);
    poolRef.current = pool;
    const batch = new BatchProcessor<Job, JobResult>({
      concurrency,
      memoryBudget: memoryBudgetBytes(),
      estimateCost: (job) => job.cost,
      run: async (job, signal, id) => {
        const item = itemsRef.current.find((i) => i.id === id);
        if (!item) throw new ImageError('cancelled', 'Removed.');
        const bytes = await readFileBytes(item.file);
        if (signal.aborted) throw new ImageError('cancelled', 'Cancelled.');
        const options = toProcessOptions(job.settings, job.override);
        let input: WorkerInput; let svgRemoved: string[] = [];
        let opts = options;
        if (item.format === 'svg') {
          validateBytes(bytes, item.name, limits);
          const { raw, removed } = await rasteriseSvg(bytes, options, limits.maxPixels);
          svgRemoved = removed;
          input = { kind: 'raw', width: raw.width, height: raw.height, data: raw.data.buffer as ArrayBuffer, name: item.name, sourceFormat: 'svg', originalBytes: bytes.length };
          opts = { ...options, resize: undefined, maxWidth: undefined, maxHeight: undefined };
        } else {
          input = { kind: 'bytes', bytes: bytes.buffer as ArrayBuffer, name: item.name };
        }
        const wire = await pool.run({ id: job.runId, input, options: opts, limits }, signal, (stage, percent) => {
          setItems((prev) => prev.map((it) => (it.id === id ? { ...it, stage, progress: percent } : it)));
        });
        return { wire, svgRemoved };
      },
      onChange: (bj) => {
        const id = bj.id;
        if (bj.status === 'queued') patch(id, { status: 'queued', error: undefined, errorCode: undefined, progress: 0, stage: undefined });
        else if (bj.status === 'running') patch(id, { status: 'processing', progress: 1 });
        else if (bj.status === 'done' && bj.result) {
          const item = itemsRef.current.find((i) => i.id === id);
          if (!item) return;
          const result = buildResult(item, bj.result);
          setItems((prev) => prev.map((it) => {
            if (it.id !== id) { return it; }
            revoke(it.result?.url);
            return { ...it, status: 'done', progress: 100, stage: 'done', result, error: undefined, errorCode: undefined };
          }));
        } else if (bj.status === 'error') {
          const e = bj.error;
          patch(id, { status: 'error', error: e?.message ?? 'Processing failed.', errorCode: e instanceof ImageError ? e.code : 'unknown' });
        } else if (bj.status === 'cancelled') patch(id, { status: 'cancelled', progress: 0, stage: undefined });
      },
    });
    batchRef.current = batch;
    return batch;
  }, [buildResult, concurrency, limits, maxConcurrency, patch]);

  // Memory-aware cost: pixel count × 4 bytes × 3 (decoded RGBA, working copy, encoder buffers).
  const costOf = useCallback((id: string): number => {
    const it = itemsRef.current.find((i) => i.id === id);
    if (!it) return 0;
    const px = (it.width ?? 0) * (it.height ?? 0);
    return px ? px * 4 * 3 : it.size * 8;
  }, []);

  const enqueue = useCallback((ids: string[]) => {
    const batch = ensureEngine();
    const settings = getSettingsRef.current();
    for (const id of ids) {
      const it = itemsRef.current.find((i) => i.id === id);
      if (!it || it.status === 'rejected' || it.status === 'processing' || it.status === 'queued') continue;
      batch.enqueue(id, { settings, override: it.override, runId: `${id}:${uid()}`, cost: costOf(id) });
    }
  }, [costOf, ensureEngine]);

  // Keep scheduler concurrency in sync with the slider.
  useEffect(() => { batchRef.current?.setConcurrency(concurrency); }, [concurrency]);

  const addFiles = useCallback(async (files: File[]) => {
    const plan = getEntitlements().plan;
    const room = plan.limits.maxFilesPerBatch - itemsRef.current.length;
    let list = files;
    if (files.length > room) {
      list = files.slice(0, Math.max(0, room));
      noticeRef.current?.(`The ${plan.name} plan allows ${plan.limits.maxFilesPerBatch} images at once. ${files.length - list.length} file(s) were not added.`, 'error');
    }
    for (const file of list) {
      const id = uid();
      const base: QueueItem = { id, file, name: file.name || 'image', size: file.size, format: null, animated: false, status: 'ready', progress: 0 };
      try {
        const bytes = await readFileBytes(file);
        const p = validateBytes(bytes, file.name, limits);
        const acc = acceptRef.current;
        if (acc && !acc.includes(p.format)) {
          const want = acc.map((f) => FORMATS[f].label).join(' / ');
          throw new ImageError('unsupported', `This tool accepts ${want} files, but this file is ${FORMATS[p.format].label}. Use the Convert page for other formats.`);
        }
        let previewUrl: string | undefined;
        if (p.format === 'svg') previewUrl = svgThumbUrl(bytes);
        else if (BROWSER_DISPLAYABLE.has(p.format)) previewUrl = URL.createObjectURL(file);
        const agree = mimeAgrees(file.type, p.format);
        setItems((prev) => [...prev, {
          ...base, format: p.format, width: p.width, height: p.height, animated: p.animated, hasAlpha: p.hasAlpha, previewUrl,
          notice: agree === false ? `This file is named/typed as ${file.type || 'another type'} but its contents are ${FORMATS[p.format].label}. The real contents are used.` : undefined,
        }]);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'This file could not be read.';
        setItems((prev) => [...prev, { ...base, status: 'rejected', error: msg, errorCode: e instanceof ImageError ? e.code : 'unknown' }]);
      }
    }
  }, [limits]);

  const remove = useCallback((id: string) => {
    batchRef.current?.remove(id);
    setItems((prev) => {
      const it = prev.find((i) => i.id === id);
      revoke(it?.previewUrl); revoke(it?.result?.url);
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const clear = useCallback(() => {
    batchRef.current?.cancelAll();
    for (const it of itemsRef.current) { batchRef.current?.remove(it.id); revoke(it.previewUrl); revoke(it.result?.url); }
    setItems([]);
  }, []);

  const processAll = useCallback(() => {
    enqueue(itemsRef.current.filter((i) => ['ready', 'done', 'error', 'cancelled'].includes(i.status)).map((i) => i.id));
  }, [enqueue]);
  const processPending = useCallback(() => {
    enqueue(itemsRef.current.filter((i) => ['ready', 'error', 'cancelled'].includes(i.status)).map((i) => i.id));
  }, [enqueue]);
  const processOne = useCallback((id: string) => enqueue([id]), [enqueue]);
  const cancel = useCallback((id: string) => batchRef.current?.cancel(id), []);
  const cancelAll = useCallback(() => batchRef.current?.cancelAll(), []);
  const retryFailed = useCallback(() => enqueue(itemsRef.current.filter((i) => i.status === 'error').map((i) => i.id)), [enqueue]);
  const setOverride = useCallback((id: string, override: ItemOverride | undefined) => patch(id, { override }), [patch]);

  const downloadOne = useCallback((id: string) => {
    const it = itemsRef.current.find((i) => i.id === id);
    if (it?.result) downloadBlob(it.result.blob, it.result.filename);
  }, []);

  const downloadZip = useCallback(async () => {
    const done = itemsRef.current.filter((i) => i.result);
    if (!done.length) return;
    try {
      const entries = [];
      for (const it of done) entries.push({ name: it.result!.filename, data: new Uint8Array(await it.result!.blob.arrayBuffer()) });
      downloadBlob(new Blob(zipParts(entries) as BlobPart[], { type: 'application/zip' }), 'imagekitly-images.zip');
    } catch (e) {
      noticeRef.current?.(e instanceof Error ? e.message : 'Could not create the ZIP file.', 'error');
    }
  }, []);

  const stats: QueueStats = useMemo(() => {
    const done = items.filter((i) => i.result);
    const originalBytes = done.reduce((s, i) => s + i.result!.originalBytes, 0);
    const outputBytes = done.reduce((s, i) => s + i.result!.size, 0);
    return {
      total: items.filter((i) => i.status !== 'rejected').length,
      done: done.length,
      failed: items.filter((i) => i.status === 'error').length,
      rejected: items.filter((i) => i.status === 'rejected').length,
      active: items.filter((i) => i.status === 'queued' || i.status === 'processing').length,
      originalBytes, outputBytes, savedBytes: originalBytes - outputBytes, savedPercent: percentSaved(originalBytes, outputBytes),
    };
  }, [items]);

  // Release object URLs and terminate workers on unmount.
  useEffect(() => () => {
    for (const it of itemsRef.current) { revoke(it.previewUrl); revoke(it.result?.url); }
    batchRef.current?.cancelAll();
    poolRef.current?.dispose();
  }, []);

  return {
    items, stats, limits, concurrency, maxConcurrency, setConcurrency: setConcurrencyState,
    addFiles, remove, clear, processAll, processPending, processOne, cancel, cancelAll, retryFailed, setOverride,
    downloadOne, downloadZip, summaryText: summarise(stats),
  };
}

function summarise(s: QueueStats): string {
  if (!s.done) return '';
  const sign = s.savedBytes >= 0 ? 'saved' : 'added';
  return `${s.done} image${s.done === 1 ? '' : 's'}: ${formatBytes(s.originalBytes)} → ${formatBytes(s.outputBytes)} (${sign} ${formatBytes(Math.abs(s.savedBytes))}, ${Math.abs(s.savedPercent).toFixed(0)}%)`;
}
