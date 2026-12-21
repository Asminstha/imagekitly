import { FORMATS } from './formats';
import { probe } from './probe';
import { ImageError, type FormatId, type Limits, type ProbeResult } from './types';

export const DEFAULT_LIMITS: Limits = {
  maxFileBytes: 100 * 1024 * 1024,
  maxPixels: 50_000_000,
};

/** Smaller limits for phones and low-memory devices (RGBA decode is 4 bytes per pixel). */
export function adaptiveLimits(deviceMemoryGb?: number, isMobile = false): Limits {
  const mem = deviceMemoryGb ?? (isMobile ? 4 : 8);
  if (isMobile || mem <= 2) return { maxFileBytes: 50 * 1024 * 1024, maxPixels: 24_000_000 };
  if (mem <= 4) return { maxFileBytes: 80 * 1024 * 1024, maxPixels: 36_000_000 };
  return DEFAULT_LIMITS;
}

export function megapixels(w: number, h: number): string {
  return `${((w * h) / 1e6).toFixed(1)} MP`;
}

/** Steps 1–3 of the pipeline: validate, inspect the signature, identify the real format. */
export function validateBytes(bytes: Uint8Array, name: string, limits: Limits = DEFAULT_LIMITS): ProbeResult & { format: FormatId } {
  if (bytes.length === 0) throw new ImageError('empty', 'The file is empty.');
  if (bytes.length > limits.maxFileBytes) {
    throw new ImageError('too-large', `The file is ${(bytes.length / 1048576).toFixed(1)} MB; the limit on this device is ${(limits.maxFileBytes / 1048576).toFixed(0)} MB.`);
  }
  const p = probe(bytes, name);
  if (!p.format) throw new ImageError('unsupported', 'This does not look like a supported image. The file contents were checked, not just its name.');
  if (p.format === 'raw') {
    throw new ImageError('unsupported', `${p.rawVariant ? `${p.rawVariant} (camera RAW)` : 'Camera RAW'} files are recognised but cannot be converted in the browser yet. Export a JPEG, TIFF or DNG-to-JPEG from your camera software first.`);
  }
  if (!FORMATS[p.format].input) throw new ImageError('unsupported', `${FORMATS[p.format].label} input is not supported.`);
  if (p.width !== undefined && p.height !== undefined) {
    if (p.width <= 0 || p.height <= 0) throw new ImageError('corrupt', 'The image header reports an invalid size.');
    if (p.width * p.height > limits.maxPixels) {
      throw new ImageError('too-many-pixels', `The image is ${p.width}×${p.height} (${megapixels(p.width, p.height)}); the limit on this device is ${(limits.maxPixels / 1e6).toFixed(0)} MP.`);
    }
  }
  return p as ProbeResult & { format: FormatId };
}

/** Does the browser-declared MIME type agree with the detected format? undefined = cannot tell. */
export function mimeAgrees(declared: string, format: FormatId): boolean | undefined {
  if (!declared) return undefined;
  const d = declared.toLowerCase();
  const expected = FORMATS[format].mime;
  if (d === expected) return true;
  const aliases: Partial<Record<FormatId, string[]>> = {
    jpeg: ['image/jpg', 'image/pjpeg'],
    ico: ['image/vnd.microsoft.icon', 'image/ico'],
    bmp: ['image/x-ms-bmp', 'image/x-bmp'],
    heic: ['image/heif', 'image/heic-sequence', 'image/heif-sequence'],
    tiff: ['image/x-tiff'],
    tga: ['image/x-targa', 'image/tga'],
  };
  if (aliases[format]?.includes(d)) return true;
  if (d === 'application/octet-stream') return undefined;
  return false;
}
