import { useState } from 'react';
import { motion } from 'framer-motion';
import { formatBytes } from '../engine/bytes';
import { FORMATS, OUTPUT_FORMATS } from '../engine/formats';
import type { Stage } from '../engine/types';
import type { QueueItem } from '../hooks/useImageQueue';
import type { ItemOverride } from '../utils/settings';
import { Badge, Button, Dialog, Field, NumberInput, Progress, Select, Slider, Tip, cx } from './ui';
import { PreviewPanel } from './Compare';
import { AlertTriangle, Ban, Download, Eye, FileImage, RefreshCw, Settings2, Trash2, X } from './icons';

const STAGE_LABEL: Partial<Record<Stage, string>> = { validate: 'Checking file', decode: 'Reading image', edit: 'Applying edits', resize: 'Resizing', encode: 'Encoding', verify: 'Verifying output', done: 'Done' };

export interface ItemCardProps {
  item: QueueItem;
  onProcess: (id: string) => void;
  onCancel: (id: string) => void;
  onRemove: (id: string) => void;
  onOverride: (id: string, o: ItemOverride | undefined) => void;
  onDownload: (id: string) => void;
  allowOverride?: boolean;
}

export function ItemCard({ item, onProcess, onCancel, onRemove, onOverride, onDownload, allowOverride = true }: ItemCardProps) {
  const [preview, setPreview] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const r = item.result;
  const busy = item.status === 'queued' || item.status === 'processing';
  const fmt = item.format ? FORMATS[item.format].label : '—';

  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.2 }}
      className={cx('card flex flex-col gap-3 p-3 sm:flex-row sm:items-center', item.status === 'rejected' && 'border-bad/40', item.status === 'error' && 'border-bad/40')}>
      <button type="button" onClick={() => (r ? setPreview(true) : undefined)} disabled={!r} aria-label={r ? `Preview ${item.name}` : `${item.name} thumbnail`}
        className="checker relative grid h-20 w-full shrink-0 place-items-center overflow-hidden rounded-lg border border-line sm:h-20 sm:w-20">
        {r ? <img src={r.url} alt="" className="h-full w-full object-contain" /> : item.previewUrl ? <img src={item.previewUrl} alt="" className="h-full w-full object-contain" /> : <FileImage className="h-7 w-7 text-muted" aria-hidden />}
      </button>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="max-w-full truncate text-sm font-bold" title={item.name}>{item.name}</span>
          {item.format ? <Badge>{fmt}</Badge> : null}
          {item.animated ? <Badge tone="warn">Animated · 1st frame</Badge> : null}
          {item.override ? <Badge tone="accent">Custom settings</Badge> : null}
        </div>
        <div className="font-mono text-xs text-muted">
          {item.width && item.height ? `${item.width}×${item.height}` : 'size unknown'} · {formatBytes(item.size)}
        </div>

        {item.notice ? <p className="text-xs text-warn">{item.notice}</p> : null}
        {item.status === 'rejected' || item.status === 'error' ? (
          <p role="alert" className="flex items-start gap-1.5 text-sm text-bad"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span>{item.error}</span></p>
        ) : null}
        {item.status === 'processing' || item.status === 'queued' ? (
          <div className="space-y-1">
            <Progress value={item.status === 'queued' ? 0 : item.progress} label={`Processing ${item.name}`} striped />
            <div className="font-mono text-xs text-muted">{item.status === 'queued' ? 'Waiting in queue…' : `${STAGE_LABEL[item.stage ?? 'decode'] ?? 'Working'}…`}</div>
          </div>
        ) : null}
        {item.status === 'cancelled' ? <p className="text-xs text-muted">Cancelled.</p> : null}
        {r && item.status === 'done' ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-mono tabular-nums"><span className="text-muted">{formatBytes(r.originalBytes)}</span> → <strong>{formatBytes(r.size)}</strong></span>
            <Badge tone={r.larger ? 'bad' : 'ok'}>{r.larger ? `+${Math.abs(r.savedPercent).toFixed(0)}% larger` : `−${r.savedPercent.toFixed(0)}% smaller`}</Badge>
            <span className="font-mono text-xs text-muted">{r.width}×{r.height} · {FORMATS[r.format].label}{r.lossless ? ' · lossless' : r.quality ? ` · q${r.quality}` : ''}</span>
            {r.warnings.length ? <Tip text={r.warnings[0]!}><Badge tone="warn"><AlertTriangle className="h-3 w-3" aria-hidden />{r.warnings.length} note{r.warnings.length > 1 ? 's' : ''}</Badge></Tip> : null}
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {busy ? <Button size="sm" variant="secondary" onClick={() => onCancel(item.id)} icon={<Ban className="h-4 w-4" aria-hidden />}>Cancel</Button> : null}
        {r && !busy ? (
          <>
            <Button size="sm" variant="primary" onClick={() => onDownload(item.id)} icon={<Download className="h-4 w-4" aria-hidden />} aria-label={`Download ${r.filename}`}>Download</Button>
            <Button size="sm" variant="secondary" onClick={() => setPreview(true)} icon={<Eye className="h-4 w-4" aria-hidden />} aria-label={`Preview ${item.name}`}>Preview</Button>
          </>
        ) : null}
        {!busy && item.status !== 'rejected' ? (
          <>
            {item.status === 'error' || item.status === 'cancelled' || r ? (
              <Button size="sm" variant="secondary" onClick={() => onProcess(item.id)} icon={<RefreshCw className="h-4 w-4" aria-hidden />} aria-label={`${item.status === 'error' ? 'Retry' : 'Process again'} ${item.name}`}>{item.status === 'error' ? 'Retry' : 'Again'}</Button>
            ) : null}
            {allowOverride ? <Button size="sm" variant="ghost" onClick={() => setSettingsOpen(true)} aria-label={`Settings for ${item.name}`} icon={<Settings2 className="h-4 w-4" aria-hidden />} /> : null}
          </>
        ) : null}
        <Button size="sm" variant="ghost" onClick={() => onRemove(item.id)} aria-label={`Remove ${item.name}`} icon={item.status === 'rejected' ? <X className="h-4 w-4" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />} />
      </div>

      <Dialog open={preview} onClose={() => setPreview(false)} title={`Preview — ${item.name}`} wide><PreviewPanel item={item} /></Dialog>
      <ItemSettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} item={item} onSave={(o) => { onOverride(item.id, o); setSettingsOpen(false); }} />
    </motion.li>
  );
}

function ItemSettingsDialog({ open, onClose, item, onSave }: { open: boolean; onClose: () => void; item: QueueItem; onSave: (o: ItemOverride | undefined) => void }) {
  const [o, setO] = useState<ItemOverride>(item.override ?? {});
  const set = (p: ItemOverride) => setO((prev) => ({ ...prev, ...p }));
  const lossy = o.outputFormat === 'jpeg' || o.outputFormat === 'webp' || o.outputFormat === 'avif';
  return (
    <Dialog open={open} onClose={onClose} title={`Settings for ${item.name}`}>
      <div className="space-y-4">
        <p className="text-sm text-muted">These apply only to this image and override the global settings. Leave a field empty to use the global value.</p>
        <Field label="Output format" htmlFor="ov-format">
          <Select id="ov-format" value={(o.outputFormat as string) ?? ''} onChange={(v) => set({ outputFormat: (v || undefined) as ItemOverride['outputFormat'] })}
            options={[{ value: '', label: 'Use global setting' }, { value: 'same', label: 'Keep original format' }, { value: 'auto', label: 'Smart: best format' }, ...OUTPUT_FORMATS.map((f) => ({ value: f.id, label: f.label }))]} />
        </Field>
        {lossy ? <Slider label="Quality" value={o.quality ?? 80} min={1} max={100} onChange={(q) => set({ quality: q })} /> : null}
        <Field label="Resize">
          <Select value={o.resizeMode ?? ''} onChange={(v) => set({ resizeMode: (v || undefined) as ItemOverride['resizeMode'] })}
            options={[{ value: '', label: 'Use global setting' }, { value: 'none', label: 'Keep original size' }, { value: 'dimensions', label: 'Pixels' }, { value: 'percent', label: 'Percent' }]} />
        </Field>
        {o.resizeMode === 'dimensions' ? (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Width" htmlFor="ov-w"><NumberInput id="ov-w" value={o.width} min={1} suffix="px" onChange={(v) => set({ width: v })} /></Field>
            <Field label="Height" htmlFor="ov-h"><NumberInput id="ov-h" value={o.height} min={1} suffix="px" onChange={(v) => set({ height: v })} /></Field>
          </div>
        ) : null}
        {o.resizeMode === 'percent' ? <Slider label="Scale" value={o.percent ?? 50} min={5} max={200} step={5} display={`${o.percent ?? 50}%`} onChange={(p) => set({ percent: p })} /> : null}
        <div className="flex justify-between gap-2 pt-2">
          <Button variant="ghost" onClick={() => { setO({}); onSave(undefined); }}>Reset to global</Button>
          <Button variant="primary" onClick={() => onSave(Object.keys(o).length ? o : undefined)}>Save for this image</Button>
        </div>
      </div>
    </Dialog>
  );
}
