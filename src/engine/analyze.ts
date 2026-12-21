import { canEncode } from './formats';
import type { FormatId, RawImage } from './types';

export type ImageKind = 'photo' | 'screenshot' | 'graphic' | 'mixed';

export interface Analysis {
  kind: ImageKind;
  hasAlpha: boolean;
  /** Share of pixels that are not fully opaque (0–1). */
  alphaShare: number;
  /** Distinct colours in a 5-bit-per-channel quantisation of a downsampled copy. */
  uniqueColors: number;
  /** Share of neighbouring pixels that are identical (flat areas) (0–1). */
  flatRatio: number;
  sampled: { width: number; height: number };
}

/** Cheap statistical analysis on a ≤ ~256 px sample. */
export function analyzeImage(img: RawImage): Analysis {
  const step = Math.max(1, Math.floor(Math.max(img.width, img.height) / 256));
  const sw = Math.max(1, Math.floor(img.width / step));
  const sh = Math.max(1, Math.floor(img.height / step));
  const colors = new Set<number>();
  let flat = 0; let pairs = 0; let nonOpaque = 0;
  let prev = -1;
  for (let y = 0; y < sh; y++) {
    prev = -1;
    for (let x = 0; x < sw; x++) {
      const i = ((y * step) * img.width + x * step) * 4;
      const r = img.data[i]!; const g = img.data[i + 1]!; const b = img.data[i + 2]!; const a = img.data[i + 3]!;
      if (a !== 255) nonOpaque++;
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      colors.add(a === 0 ? -1 : key);
      const full = (r << 16) | (g << 8) | b;
      if (prev >= 0) { pairs++; if (full === prev) flat++; }
      prev = full;
    }
  }
  const total = sw * sh;
  const uniqueColors = colors.size;
  const flatRatio = pairs ? flat / pairs : 0;
  const alphaShare = nonOpaque / total;
  let kind: ImageKind;
  if (uniqueColors > 3500 && flatRatio < 0.35) kind = 'photo';
  else if (uniqueColors < 400 && flatRatio > 0.5) kind = 'graphic';
  else if (flatRatio > 0.55) kind = 'screenshot';
  else kind = uniqueColors > 1500 ? 'photo' : 'mixed';
  return { kind, hasAlpha: nonOpaque > 0, alphaShare, uniqueColors, flatRatio, sampled: { width: sw, height: sh } };
}

export interface Recommendation {
  format: FormatId;
  lossless: boolean;
  quality: number;
  /** Plain-language explanation shown to the user. */
  reason: string;
  alternatives: { format: FormatId; reason: string }[];
}

export const DEFAULT_QUALITY: Partial<Record<FormatId, number>> = { jpeg: 80, webp: 80, avif: 60 };

export interface SourceFacts { format: FormatId; animated: boolean; bytes: number; width: number; height: number }

export function recommend(a: Analysis, src: SourceFacts, hasEncoder: (f: FormatId) => boolean = canEncode): Recommendation {
  const alts: Recommendation['alternatives'] = [];
  const tail = src.animated ? ' The source is animated, so only its first frame is kept.' : '';
  const add = (format: FormatId, reason: string) => { if (hasEncoder(format)) alts.push({ format, reason }); };

  if (a.kind === 'photo') {
    if (a.hasAlpha) {
      add('png', 'PNG keeps every pixel but files are large for photos.');
      return { format: 'webp', lossless: false, quality: 82, alternatives: alts,
        reason: 'This looks like a photo with transparent areas. WebP keeps the transparency and is typically much smaller than PNG. JPEG would lose the transparency.' + tail };
    }
    add('avif', 'AVIF is often smaller still, but encoding is slower and a few older apps cannot open it.');
    add('jpeg', 'JPEG opens everywhere if you need maximum compatibility.');
    return { format: 'webp', lossless: false, quality: 80, alternatives: alts,
      reason: 'This looks like a photograph. WebP at around 80% quality usually looks the same as the original at a much smaller size, and every modern browser can show it.' };
  }
  if (a.kind === 'screenshot' || a.kind === 'graphic') {
    add('webp', 'Lossless WebP is usually smaller than PNG and opens in all modern browsers.');
    const what = a.kind === 'screenshot' ? 'a screenshot or interface capture' : 'a logo or flat graphic';
    return { format: 'png', lossless: true, quality: 100, alternatives: alts,
      reason: `This looks like ${what}: flat colours and sharp edges. Lossless PNG keeps text and lines crisp, whereas lossy formats add fuzz around them.${a.kind === 'graphic' ? ' If you have the original vector file, SVG is best for logos.' : ''}${tail}` };
  }
  add('png', 'Lossless PNG if you need exact pixels.');
  return { format: 'webp', lossless: false, quality: 85, alternatives: alts,
    reason: 'This mixes photographic and flat areas, so a high-quality WebP is a safe balance of size and sharpness.' + tail };
}
