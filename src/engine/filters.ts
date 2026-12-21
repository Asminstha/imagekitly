import type { CropRect, EditOps, RawImage } from './types';

export function parseHex(hex: string, fallback: [number, number, number] = [255, 255, 255]): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) {
    const s = /^#?([0-9a-f]{3})$/i.exec(hex.trim());
    if (!s) return fallback;
    const [a, b, c] = s[1]!.split('');
    return [parseInt(a! + a!, 16), parseInt(b! + b!, 16), parseInt(c! + c!, 16)];
  }
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hasTransparency(img: RawImage): boolean {
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) return true;
  return false;
}

export function cropRaw(img: RawImage, rect: CropRect): RawImage {
  const x = Math.max(0, Math.min(img.width - 1, Math.round(rect.x)));
  const y = Math.max(0, Math.min(img.height - 1, Math.round(rect.y)));
  const w = Math.max(1, Math.min(img.width - x, Math.round(rect.width)));
  const h = Math.max(1, Math.min(img.height - y, Math.round(rect.height)));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row++) {
    const s = ((y + row) * img.width + x) * 4;
    out.set(img.data.subarray(s, s + w * 4), row * w * 4);
  }
  return { width: w, height: h, data: out };
}

export function rotateRaw(img: RawImage, deg: 0 | 90 | 180 | 270): RawImage {
  if (deg === 0) return img;
  const { width: w, height: h, data } = img;
  if (deg === 180) {
    const out = new Uint8ClampedArray(data.length);
    for (let i = 0, n = w * h; i < n; i++) {
      const s = i * 4; const d = (n - 1 - i) * 4;
      out[d] = data[s]!; out[d + 1] = data[s + 1]!; out[d + 2] = data[s + 2]!; out[d + 3] = data[s + 3]!;
    }
    return { width: w, height: h, data: out };
  }
  const out = new Uint8ClampedArray(data.length);
  const nw = h; const nh = w;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4;
      const [nx, ny] = deg === 90 ? [h - 1 - y, x] : [y, w - 1 - x];
      const d = (ny * nw + nx) * 4;
      out[d] = data[s]!; out[d + 1] = data[s + 1]!; out[d + 2] = data[s + 2]!; out[d + 3] = data[s + 3]!;
    }
  }
  return { width: nw, height: nh, data: out };
}

export function flipRaw(img: RawImage, horizontal: boolean, vertical: boolean): RawImage {
  if (!horizontal && !vertical) return img;
  const { width: w, height: h, data } = img;
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) {
    const sy = vertical ? h - 1 - y : y;
    for (let x = 0; x < w; x++) {
      const sx = horizontal ? w - 1 - x : x;
      const s = (sy * w + sx) * 4; const d = (y * w + x) * 4;
      out[d] = data[s]!; out[d + 1] = data[s + 1]!; out[d + 2] = data[s + 2]!; out[d + 3] = data[s + 3]!;
    }
  }
  return { width: w, height: h, data: out };
}

/** Brightness, contrast, saturation and grayscale in one pass. */
export function adjustColors(img: RawImage, o: Pick<EditOps, 'brightness' | 'contrast' | 'saturation' | 'grayscale'>): RawImage {
  const b = (o.brightness ?? 0) * 2.55;
  const c = (o.contrast ?? 0) * 2.55;
  const cf = (259 * (c + 255)) / (255 * (259 - c));
  const sat = 1 + (o.saturation ?? 0) / 100;
  const gray = !!o.grayscale;
  if (!b && !c && sat === 1 && !gray) return img;
  const d = new Uint8ClampedArray(img.data);
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i]!; let g = d[i + 1]!; let bl = d[i + 2]!;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    if (gray) { r = g = bl = luma; }
    else if (sat !== 1) { r = luma + (r - luma) * sat; g = luma + (g - luma) * sat; bl = luma + (bl - luma) * sat; }
    d[i] = cf * (r + b - 128) + 128;
    d[i + 1] = cf * (g + b - 128) + 128;
    d[i + 2] = cf * (bl + b - 128) + 128;
  }
  return { width: img.width, height: img.height, data: d };
}

/** Separable Gaussian blur (radius in px). Alpha is blurred with the colour channels. */
export function blurRaw(img: RawImage, radius: number): RawImage {
  const r = Math.min(50, Math.max(0, radius));
  if (r < 0.3) return img;
  const sigma = Math.max(0.3, r / 2);
  const half = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(half * 2 + 1);
  let sum = 0;
  for (let i = -half; i <= half; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + half] = v; sum += v; }
  for (let i = 0; i < k.length; i++) k[i]! /= sum;
  const { width: w, height: h } = img;
  const tmp = new Float32Array(w * h * 4);
  const src = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let a0 = 0; let a1 = 0; let a2 = 0; let a3 = 0;
      for (let t = -half; t <= half; t++) {
        const xx = Math.min(w - 1, Math.max(0, x + t)); const p = (y * w + xx) * 4; const wt = k[t + half]!;
        a0 += src[p]! * wt; a1 += src[p + 1]! * wt; a2 += src[p + 2]! * wt; a3 += src[p + 3]! * wt;
      }
      const o = (y * w + x) * 4; tmp[o] = a0; tmp[o + 1] = a1; tmp[o + 2] = a2; tmp[o + 3] = a3;
    }
  }
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let a0 = 0; let a1 = 0; let a2 = 0; let a3 = 0;
      for (let t = -half; t <= half; t++) {
        const yy = Math.min(h - 1, Math.max(0, y + t)); const p = (yy * w + x) * 4; const wt = k[t + half]!;
        a0 += tmp[p]! * wt; a1 += tmp[p + 1]! * wt; a2 += tmp[p + 2]! * wt; a3 += tmp[p + 3]! * wt;
      }
      const o = (y * w + x) * 4; out[o] = a0; out[o + 1] = a1; out[o + 2] = a2; out[o + 3] = a3;
    }
  }
  return { width: w, height: h, data: out };
}

/** Unsharp mask. amount is a percentage (0–300). Alpha is left untouched. */
export function sharpenRaw(img: RawImage, amount: number): RawImage {
  const a = Math.min(300, Math.max(0, amount)) / 100;
  if (a === 0) return img;
  const blurred = blurRaw(img, 1.6);
  const out = new Uint8ClampedArray(img.data.length);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = img.data[i]! + a * (img.data[i]! - blurred.data[i]!);
    out[i + 1] = img.data[i + 1]! + a * (img.data[i + 1]! - blurred.data[i + 1]!);
    out[i + 2] = img.data[i + 2]! + a * (img.data[i + 2]! - blurred.data[i + 2]!);
    out[i + 3] = img.data[i + 3]!;
  }
  return { width: img.width, height: img.height, data: out };
}

export function applyOpacity(img: RawImage, percent: number): RawImage {
  if (percent >= 100) return img;
  const f = Math.max(0, percent) / 100;
  const d = new Uint8ClampedArray(img.data);
  for (let i = 3; i < d.length; i += 4) d[i] = d[i]! * f;
  return { width: img.width, height: img.height, data: d };
}

/** Make pixels within `tolerance` (0–100) of `color` transparent, with a soft edge. */
export function removeColor(img: RawImage, color: string, tolerance: number): RawImage {
  const [cr, cg, cb] = parseHex(color);
  const tol = (Math.max(0, Math.min(100, tolerance)) / 100) * 441.67; // max RGB distance
  const feather = tol * 0.25;
  const d = new Uint8ClampedArray(img.data);
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i]! - cr, d[i + 1]! - cg, d[i + 2]! - cb);
    if (dist <= tol) d[i + 3] = 0;
    else if (feather > 0 && dist < tol + feather) d[i + 3] = d[i + 3]! * ((dist - tol) / feather);
  }
  return { width: img.width, height: img.height, data: d };
}

/** Composite over a solid colour; result is fully opaque. */
export function flatten(img: RawImage, color: string): RawImage {
  const [br, bg, bb] = parseHex(color);
  const d = new Uint8ClampedArray(img.data.length);
  for (let i = 0; i < d.length; i += 4) {
    const a = img.data[i + 3]! / 255;
    d[i] = img.data[i]! * a + br * (1 - a);
    d[i + 1] = img.data[i + 1]! * a + bg * (1 - a);
    d[i + 2] = img.data[i + 2]! * a + bb * (1 - a);
    d[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data: d };
}

/** Pad to a square with transparency (used for ICO). */
export function padToSquare(img: RawImage): RawImage {
  if (img.width === img.height) return img;
  const s = Math.max(img.width, img.height);
  const out = new Uint8ClampedArray(s * s * 4);
  const ox = Math.floor((s - img.width) / 2); const oy = Math.floor((s - img.height) / 2);
  for (let y = 0; y < img.height; y++) out.set(img.data.subarray(y * img.width * 4, (y + 1) * img.width * 4), ((y + oy) * s + ox) * 4);
  return { width: s, height: s, data: out };
}

/** Order: rotate/flip → colour → blur/sharpen → opacity/colour-key → background. (Crop is applied first by the caller.) */
export function applyEdits(input: RawImage, ops: EditOps | undefined): RawImage {
  if (!ops) return input;
  let img = input;
  if (ops.rotate) img = rotateRaw(img, ops.rotate);
  if (ops.flipH || ops.flipV) img = flipRaw(img, !!ops.flipH, !!ops.flipV);
  img = adjustColors(img, ops);
  if (ops.blur) img = blurRaw(img, ops.blur);
  if (ops.sharpen) img = sharpenRaw(img, ops.sharpen);
  if (ops.removeColor && ops.removeColor.tolerance > 0) img = removeColor(img, ops.removeColor.color, ops.removeColor.tolerance);
  if (ops.opacity !== undefined && ops.opacity < 100) img = applyOpacity(img, ops.opacity);
  if (ops.background) img = flatten(img, ops.background);
  return img;
}

export function hasPixelEdits(ops: EditOps | undefined): boolean {
  if (!ops) return false;
  return !!(ops.rotate || ops.flipH || ops.flipV || ops.brightness || ops.contrast || ops.saturation || ops.grayscale || ops.blur || ops.sharpen
    || (ops.removeColor && ops.removeColor.tolerance > 0) || (ops.opacity !== undefined && ops.opacity < 100) || ops.background);
}
