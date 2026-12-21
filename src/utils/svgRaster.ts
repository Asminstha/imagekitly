import { computeTargetSize } from '../engine/resize';
import { defaultSvgRasterSize, getSvgSize, sanitizeSvg } from '../engine/svg';
import { ImageError, type ProcessOptions, type RawImage } from '../engine/types';

export interface RasterisedSvg { raw: RawImage; removed: string[] }

/**
 * SVG needs a DOM to render, so it is rasterised on the main thread. Safety layers:
 *  1. allow-list sanitiser (scripts, handlers, external refs removed)
 *  2. rendered only through <img>, where browsers block scripts and subresource loads
 * The pixels are then handed to the worker like any other decoded image.
 */
export async function rasteriseSvg(bytes: Uint8Array, options: ProcessOptions, maxPixels: number): Promise<RasterisedSvg> {
  const text = new TextDecoder('utf-8').decode(bytes);
  const { svg, removed } = sanitizeSvg(text);
  const natural = getSvgSize(svg);
  const spec = options.resize && options.resize.mode !== 'none' ? { ...options.resize, allowUpscale: true } : undefined;
  let size: { width: number; height: number };
  if (spec || options.maxWidth || options.maxHeight) {
    const base = defaultSvgRasterSize(natural);
    const nat = natural ?? base;
    size = computeTargetSize(nat.width, nat.height, spec, options.maxWidth, options.maxHeight);
  } else {
    size = defaultSvgRasterSize(natural);
  }
  if (size.width * size.height > maxPixels) throw new ImageError('too-many-pixels', `Rendering this SVG at ${size.width}×${size.height} is too large for this device.`);

  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new ImageError('corrupt', 'The SVG could not be rendered. It may be invalid.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = size.width; canvas.height = size.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new ImageError('codec-unavailable', 'Canvas is not available in this browser.');
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const d = ctx.getImageData(0, 0, size.width, size.height);
    return { raw: { width: d.width, height: d.height, data: d.data }, removed };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Sanitised SVG as a safe object URL for thumbnails. */
export function svgThumbUrl(bytes: Uint8Array): string | undefined {
  try {
    const { svg } = sanitizeSvg(new TextDecoder().decode(bytes));
    return URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  } catch { return undefined; }
}
