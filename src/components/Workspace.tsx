import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { getEntitlements } from '../config/entitlements';
import { formatBytes } from '../engine/bytes';
import type { CompressionMode, FormatId } from '../engine/types';
import { useImageQueue } from '../hooks/useImageQueue';
import { takeStashedFiles } from '../utils/handoff';
import { DEFAULT_SETTINGS, type Settings } from '../utils/settings';
import { Dropzone } from './Dropzone';
import { ItemCard } from './ItemCard';
import { AdSlot, UpgradePrompt } from './Monetization';
import { SettingsPanel, type Section } from './SettingsPanel';
import { Badge, Button, Callout, Slider, useToast } from './ui';
import { Ban, Download, FileArchive, Play, RefreshCw, Trash2 } from './icons';

export interface WorkspaceProps {
  /** Settings sections to show. */
  sections: Section[];
  defaults?: Partial<Settings>;
  /** Fixed output format (dedicated conversion tools). */
  lockedOutput?: FormatId;
  /** Accepted source formats (dedicated tools). */
  accept?: FormatId[];
  modes?: CompressionMode[];
  /** Label of the main action button. */
  actionLabel: string;
  /** Show the concurrency control (bulk page). */
  showConcurrency?: boolean;
  /** Per-image settings dialog. */
  allowOverride?: boolean;
  /** Applied to the settings at the moment processing starts (e.g. bulk operation toggles). */
  transform?: (s: Settings) => Settings;
}

export function Workspace({ sections, defaults, lockedOutput, accept, modes, actionLabel, showConcurrency, allowOverride = true, transform }: WorkspaceProps) {
  const toast = useToast();
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...defaults, ...(lockedOutput ? { outputFormat: lockedOutput } : {}) }));
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const transformRef = useRef(transform);
  transformRef.current = transform;
  const q = useImageQueue({ accept, getSettings: () => (transformRef.current ? transformRef.current(settingsRef.current) : settingsRef.current), onNotice: toast });
  const plan = getEntitlements().plan;
  const patch = useCallback((p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p })), []);

  // Files dropped on the homepage arrive here once.
  const addFiles = q.addFiles;
  useEffect(() => { const f = takeStashedFiles(); if (f.length) void addFiles(f); }, [addFiles]);

  // Paste images from the clipboard anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
      if (files.length) { e.preventDefault(); void addFiles(files); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles]);

  const { items, stats } = q;
  const hasItems = items.length > 0;
  const readyCount = items.filter((i) => ['ready', 'error', 'cancelled'].includes(i.status)).length;
  const atLimit = items.length >= plan.limits.maxFilesPerBatch;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-4">
        <Dropzone onFiles={(f) => void q.addFiles(f)} accept={accept} compact={hasItems} />
        <p className="text-xs text-muted">Tip: you can also paste an image from your clipboard. Up to {plan.limits.maxFilesPerBatch} images at once · files over {Math.round(q.limits.maxFileBytes / 1048576)} MB or {Math.round(q.limits.maxPixels / 1e6)} megapixels are rejected on this device to protect memory.</p>
        {atLimit ? <UpgradePrompt reason={`You have reached ${plan.limits.maxFilesPerBatch} images.`} /> : null}

        {hasItems ? (
          <>
            <div className="card flex flex-wrap items-center gap-2 p-3" role="toolbar" aria-label="Batch actions">
              <Button variant="primary" onClick={q.processPending} disabled={readyCount === 0} icon={<Play className="h-4 w-4" aria-hidden />}>{actionLabel}{readyCount > 1 ? ` (${readyCount})` : ''}</Button>
              {stats.done > 0 ? <Button onClick={q.processAll} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>Process all again</Button> : null}
              {stats.active > 0 ? <Button onClick={q.cancelAll} icon={<Ban className="h-4 w-4" aria-hidden />}>Cancel all</Button> : null}
              {stats.failed > 0 ? <Button onClick={q.retryFailed} icon={<RefreshCw className="h-4 w-4" aria-hidden />}>Retry {stats.failed} failed</Button> : null}
              <div className="ml-auto flex flex-wrap gap-2">
                {stats.done > 1 ? <Button variant="dark" onClick={() => void q.downloadZip()} icon={<FileArchive className="h-4 w-4" aria-hidden />}>Download all (ZIP)</Button> : null}
                {stats.done === 1 ? <Button variant="dark" onClick={() => void q.downloadZip()} icon={<Download className="h-4 w-4" aria-hidden />}>Download ZIP</Button> : null}
                <Button variant="danger" onClick={q.clear} icon={<Trash2 className="h-4 w-4" aria-hidden />}>Clear all</Button>
              </div>
            </div>

            <div aria-live="polite" className="flex flex-wrap items-center gap-2 text-sm">
              <Badge>{stats.total} image{stats.total === 1 ? '' : 's'}</Badge>
              {stats.done > 0 ? <Badge tone="ok">{stats.done} done</Badge> : null}
              {stats.active > 0 ? <Badge tone="accent">{stats.active} working</Badge> : null}
              {stats.failed > 0 ? <Badge tone="bad">{stats.failed} failed</Badge> : null}
              {stats.rejected > 0 ? <Badge tone="bad">{stats.rejected} not accepted</Badge> : null}
              {stats.done > 0 ? (
                <span className="font-mono text-xs tabular-nums text-muted">
                  Total {formatBytes(stats.originalBytes)} → <strong className="text-ink">{formatBytes(stats.outputBytes)}</strong>{' '}
                  ({stats.savedBytes >= 0 ? 'saved' : 'added'} {formatBytes(Math.abs(stats.savedBytes))}, {Math.abs(stats.savedPercent).toFixed(0)}%)
                </span>
              ) : null}
            </div>

            <ul className="space-y-3" aria-label="Image queue">
              <AnimatePresence initial={false}>
                {items.map((it) => (
                  <ItemCard key={it.id} item={it} onProcess={q.processOne} onCancel={q.cancel} onRemove={q.remove} onOverride={q.setOverride} onDownload={q.downloadOne} allowOverride={allowOverride} />
                ))}
              </AnimatePresence>
            </ul>
          </>
        ) : (
          <Callout title="Nothing added yet">Add images above. Nothing leaves your device: processing happens in a background worker in this tab. <Link className="font-semibold underline" to="/privacy">Privacy details</Link></Callout>
        )}
        <AdSlot placement="content" />
      </div>

      <aside aria-label="Settings" className="lg:sticky lg:top-20 lg:self-start">
        <div className="card space-y-5 p-4">
          <h2 className="label-mono">Settings</h2>
          <SettingsPanel settings={settings} onChange={patch} sections={sections} lockedOutput={lockedOutput} modes={modes} />
          {showConcurrency ? (
            <div className="space-y-1 border-t border-line pt-4">
              <Slider label="Images processed at once" value={q.concurrency} min={1} max={q.maxConcurrency} onChange={q.setConcurrency} />
              <p className="text-xs leading-5 text-muted">More at once is faster but uses more memory. A memory budget also limits how many large images run together.</p>
            </div>
          ) : null}
        </div>
        <AdSlot placement="sidebar" className="mt-4 hidden lg:block" />
      </aside>
    </div>
  );
}
