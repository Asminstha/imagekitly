import type { RawImage, ResizeSpec } from './types';

export interface TargetSize { width: number; height: number; upscaled: boolean; clamped: boolean }

const clampDim = (n: number) => Math.max(1, Math.round(n));

/**
 * Work out the output size for a resize request.
 * - keepAspect with both width & height = "fit inside that box"
 * - upscaling is clamped to the original unless allowUpscale is set, and reported either way
 */
export function computeTargetSize(srcW: number, srcH: number, spec: ResizeSpec | undefined, maxW?: number, maxH?: number): TargetSize {
  let w = srcW; let h = srcH;
  let clamped = false;
  if (spec && spec.mode !== 'none') {
    if (spec.mode === 'percent') {
      const p = Math.max(1, Math.min(1000, spec.percent ?? 100)) / 100;
      w = srcW * p; h = srcH * p;
    } else {
      const tw = spec.width && spec.width > 0 ? spec.width : undefined;
      const th = spec.height && spec.height > 0 ? spec.height : undefined;
      if (tw && th) {
        if (spec.keepAspect) { const s = Math.min(tw / srcW, th / srcH); w = srcW * s; h = srcH * s; }
        else { w = tw; h = th; }
      } else if (tw) { w = tw; h = spec.keepAspect ? (srcH * tw) / srcW : srcH; }
      else if (th) { h = th; w = spec.keepAspect ? (srcW * th) / srcH : srcW; }
    }
    if (!spec.allowUpscale && (w > srcW || h > srcH)) {
      if (spec.keepAspect || spec.mode === 'percent') { const s = Math.min(srcW / w, srcH / h); w *= s; h *= s; }
      else { w = Math.min(w, srcW); h = Math.min(h, srcH); }
      clamped = true;
    }
  }
  if (maxW && w > maxW) { h = (h * maxW) / w; w = maxW; }
  if (maxH && h > maxH) { w = (w * maxH) / h; h = maxH; }
  const width = clampDim(w); const height = clampDim(h);
  return { width, height, upscaled: width > srcW || height > srcH, clamped };
}

function lanczos(x: number): number {
  if (x === 0) return 1;
  if (x <= -3 || x >= 3) return 0;
  const px = Math.PI * x;
  return (3 * Math.sin(px) * Math.sin(px / 3)) / (px * px);
}

interface Kernel { start: Int32Array; count: Int32Array; weights: Float32Array; maxTaps: number }

function buildKernel(srcLen: number, dstLen: number): Kernel {
  const scale = srcLen / dstLen;
  const fscale = Math.max(1, scale);
  const support = 3 * fscale;
  const maxTaps = Math.ceil(support * 2) + 2;
  const start = new Int32Array(dstLen); const count = new Int32Array(dstLen);
  const weights = new Float32Array(dstLen * maxTaps);
  for (let i = 0; i < dstLen; i++) {
    const center = (i + 0.5) * scale;
    const s = Math.max(0, Math.floor(center - support));
    const e = Math.min(srcLen - 1, Math.ceil(center + support));
    let sum = 0; let n = 0;
    for (let j = s; j <= e; j++) { const w = lanczos((j + 0.5 - center) / fscale); weights[i * maxTaps + n++] = w; sum += w; }
    if (sum !== 0) for (let k = 0; k < n; k++) weights[i * maxTaps + k]! /= sum;
    start[i] = s; count[i] = n;
  }
  return { start, count, weights, maxTaps };
}

/**
 * High-quality separable Lanczos-3 resampler (area-aware when shrinking).
 * Alpha images are resampled premultiplied so transparent edges do not bleed colour.
 */
export function resizeRaw(src: RawImage, dstW: number, dstH: number): RawImage {
  if (dstW === src.width && dstH === src.height) return { width: src.width, height: src.height, data: new Uint8ClampedArray(src.data) };
  const { width: sw, height: sh } = src;
  let hasAlpha = false;
  for (let i = 3; i < src.data.length; i += 4) if (src.data[i] !== 255) { hasAlpha = true; break; }

  let work = src.data;
  if (hasAlpha) {
    work = new Uint8ClampedArray(src.data.length);
    for (let i = 0; i < src.data.length; i += 4) {
      const a = src.data[i + 3]! / 255;
      work[i] = src.data[i]! * a; work[i + 1] = src.data[i + 1]! * a; work[i + 2] = src.data[i + 2]! * a; work[i + 3] = src.data[i + 3]!;
    }
  }

  const kx = buildKernel(sw, dstW);
  const ky = buildKernel(sh, dstH);
  const horizontalFirst = dstW * sh <= sw * dstH;

  const passH = (input: Uint8ClampedArray, inW: number, rows: number, k: Kernel, outW: number): Uint8ClampedArray => {
    const out = new Uint8ClampedArray(outW * rows * 4);
    for (let y = 0; y < rows; y++) {
      const rowIn = y * inW * 4;
      for (let x = 0; x < outW; x++) {
        let r = 0; let g = 0; let b = 0; let a = 0;
        const s = k.start[x]!; const n = k.count[x]!; const wo = x * k.maxTaps;
        for (let t = 0; t < n; t++) {
          const w = k.weights[wo + t]!; const p = rowIn + (s + t) * 4;
          r += input[p]! * w; g += input[p + 1]! * w; b += input[p + 2]! * w; a += input[p + 3]! * w;
        }
        const o = (y * outW + x) * 4;
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = a;
      }
    }
    return out;
  };
  const passV = (input: Uint8ClampedArray, w: number, k: Kernel, outH: number): Uint8ClampedArray => {
    const out = new Uint8ClampedArray(w * outH * 4);
    for (let y = 0; y < outH; y++) {
      const s = k.start[y]!; const n = k.count[y]!; const wo = y * k.maxTaps;
      for (let x = 0; x < w; x++) {
        let r = 0; let g = 0; let b = 0; let a = 0;
        for (let t = 0; t < n; t++) {
          const wt = k.weights[wo + t]!; const p = ((s + t) * w + x) * 4;
          r += input[p]! * wt; g += input[p + 1]! * wt; b += input[p + 2]! * wt; a += input[p + 3]! * wt;
        }
        const o = (y * w + x) * 4;
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = a;
      }
    }
    return out;
  };

  let result: Uint8ClampedArray;
  if (horizontalFirst) result = passV(passH(work, sw, sh, kx, dstW), dstW, ky, dstH);
  else result = passH(passV(work, sw, ky, dstH), sw, dstH, kx, dstW);

  if (hasAlpha) {
    for (let i = 0; i < result.length; i += 4) {
      const a = result[i + 3]!;
      if (a > 0 && a < 255) { const f = 255 / a; result[i] = result[i]! * f; result[i + 1] = result[i + 1]! * f; result[i + 2] = result[i + 2]! * f; }
    }
  }
  return { width: dstW, height: dstH, data: result };
}
