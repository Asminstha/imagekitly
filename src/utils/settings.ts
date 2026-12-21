import { QUALITY_PRESETS } from '../config/presets';
import type { CompressionMode, FormatId, OutputChoice, ProcessOptions, ResizeSpec } from '../engine/types';

/** UI-level settings. Converted to engine ProcessOptions by toProcessOptions(). */
export interface Settings {
  outputFormat: OutputChoice;
  mode: CompressionMode;
  presetId: (typeof QUALITY_PRESETS)[number]['id'];
  quality: number;
  targetEnabled: boolean;
  targetValue: number;
  targetUnit: 'KB' | 'MB';
  allowResizeForTarget: boolean;
  limitEnabled: boolean;
  maxWidth?: number;
  maxHeight?: number;
  resizeMode: 'none' | 'dimensions' | 'percent';
  width?: number;
  height?: number;
  percent: number;
  keepAspect: boolean;
  fit: 'inside' | 'cover';
  allowUpscale: boolean;
  metadata: 'strip' | 'keep';
  background: string;
  effort: number;
  icoSizes: number[];
}

export const DEFAULT_SETTINGS: Settings = {
  outputFormat: 'same', mode: 'custom', presetId: 'high', quality: 85,
  targetEnabled: false, targetValue: 200, targetUnit: 'KB', allowResizeForTarget: false,
  limitEnabled: false, maxWidth: undefined, maxHeight: undefined,
  resizeMode: 'none', width: undefined, height: undefined, percent: 50, keepAspect: true, fit: 'inside', allowUpscale: false,
  metadata: 'strip', background: '#ffffff', effort: 4, icoSizes: [16, 32, 48, 256],
};

/** Per-image overrides (a subset of the settings that make sense to vary per file). */
export type ItemOverride = Partial<Pick<Settings, 'outputFormat' | 'quality' | 'resizeMode' | 'width' | 'height' | 'percent' | 'keepAspect' | 'fit' | 'allowUpscale'>>;

export function targetBytesOf(s: Pick<Settings, 'targetEnabled' | 'targetValue' | 'targetUnit'>): number | undefined {
  if (!s.targetEnabled || !(s.targetValue > 0)) return undefined;
  return Math.round(s.targetValue * (s.targetUnit === 'MB' ? 1024 * 1024 : 1024));
}

const posInt = (n: number | undefined): number | undefined => (n && Number.isFinite(n) && n > 0 ? Math.round(n) : undefined);

export function resizeSpecOf(s: Settings): ResizeSpec | undefined {
  if (s.resizeMode === 'none') return undefined;
  if (s.resizeMode === 'percent') return { mode: 'percent', percent: s.percent, keepAspect: true, allowUpscale: s.allowUpscale };
  const width = posInt(s.width); const height = posInt(s.height);
  if (!width && !height) return undefined;
  return { mode: 'dimensions', width, height, keepAspect: s.keepAspect, allowUpscale: s.allowUpscale, fit: width && height && s.fit === 'cover' ? 'cover' : 'inside' };
}

export function toProcessOptions(base: Settings, override?: ItemOverride): ProcessOptions {
  const s: Settings = { ...base, ...(override ?? {}) };
  return {
    outputFormat: s.outputFormat,
    mode: s.mode,
    quality: Math.min(100, Math.max(1, Math.round(s.quality))),
    targetBytes: targetBytesOf(s),
    allowResizeForTarget: s.targetEnabled ? s.allowResizeForTarget : false,
    maxWidth: s.limitEnabled ? posInt(s.maxWidth) : undefined,
    maxHeight: s.limitEnabled ? posInt(s.maxHeight) : undefined,
    resize: resizeSpecOf(s),
    metadata: s.metadata,
    background: s.background,
    effort: s.effort,
    icoSizes: s.icoSizes,
    verify: true,
  };
}

/** Download file name: keep the stem, swap the extension, avoid overwriting the original with the same name. */
export function outputFileName(originalName: string, ext: string, sameFormat: boolean): string {
  const dot = originalName.lastIndexOf('.');
  const stem = (dot > 0 ? originalName.slice(0, dot) : originalName) || 'image';
  return `${safeStem(stem)}${sameFormat ? '-optimized' : ''}.${ext}`;
}

/** Strip path separators, control characters and reserved characters; limit length. */
export function safeStem(stem: string): string {
  const cleaned = Array.from(stem.normalize('NFC'))
    .filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127)
    .join('')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/^\.+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const limited = Array.from(cleaned).slice(0, 100).join('');
  return limited || 'image';
}

export function isSameFormat(sourceFormat: FormatId | null, outputFormat: FormatId): boolean {
  return sourceFormat !== null && sourceFormat === outputFormat;
}
