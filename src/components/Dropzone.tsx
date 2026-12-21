import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { ACCEPT_ATTR, FORMATS } from '../engine/formats';
import type { FormatId } from '../engine/types';
import { cx } from './ui';
import { Upload } from './icons';

export function acceptAttrFor(formats?: FormatId[]): string {
  if (!formats) return ACCEPT_ATTR;
  return formats.flatMap((f) => FORMATS[f].exts.map((e) => `.${e}`)).join(',');
}

export function Dropzone({ onFiles, accept, compact, title, hint, id = 'file-input', multiple = true }: {
  onFiles: (files: File[]) => void; accept?: FormatId[]; compact?: boolean; title?: string; hint?: string; id?: string; multiple?: boolean;
}) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);

  const take = (list: FileList | null) => { if (list && list.length) onFiles(Array.from(list)); };
  const onDrop = (e: DragEvent) => { e.preventDefault(); depth.current = 0; setOver(false); take(e.dataTransfer.files); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } };
  const labels = (accept ?? (['jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'tiff', 'svg', 'ico', 'heic', 'jxl', 'tga'] as FormatId[])).map((f) => FORMATS[f].label.split(' ')[0]).join(' · ');

  return (
    <div
      role="button" tabIndex={0} aria-label={title ?? 'Add images: drop files here or press Enter to browse'}
      onClick={() => input.current?.click()} onKeyDown={onKey}
      onDragEnter={(e) => { e.preventDefault(); depth.current++; setOver(true); }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (depth.current === 0) setOver(false); }}
      onDrop={onDrop}
      className={cx(
        'frame-marks group cursor-pointer rounded-xl2 border-2 border-dashed bg-surface text-center transition',
        over ? 'scale-[1.01] border-accent bg-accent-soft' : 'border-ink/25 hover:border-ink/60',
        compact ? 'p-5' : 'p-8 sm:p-12',
      )}
    >
      <span className="fm-bl" aria-hidden /><span className="fm-br" aria-hidden />
      <input ref={input} id={id} type="file" className="sr-only" tabIndex={-1} accept={acceptAttrFor(accept)} multiple={multiple} onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
      <div className={cx('mx-auto grid place-items-center rounded-2xl bg-ink text-bg', compact ? 'h-11 w-11' : 'h-16 w-16')}><Upload className={compact ? 'h-5 w-5' : 'h-7 w-7'} aria-hidden /></div>
      <p className={cx('mt-4 font-bold tracking-tight', compact ? 'text-base' : 'text-xl sm:text-2xl')}>{title ?? (over ? 'Drop to add' : 'Drop images here, or click to browse')}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{hint ?? 'Select as many as you like. Files are read on your device and never uploaded.'}</p>
      <p className="label-mono mt-4">{labels}</p>
    </div>
  );
}
