import { ImageError, type RawImage } from '../types';

const u16 = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8);
const u32 = (b: Uint8Array, i: number) => (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0;
const i32 = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24);

interface Mask { mask: number; shift: number; max: number }
function makeMask(mask: number): Mask {
  if (!mask) return { mask: 0, shift: 0, max: 0 };
  let shift = 0;
  while (((mask >>> shift) & 1) === 0) shift++;
  let bits = 0;
  while (((mask >>> (shift + bits)) & 1) === 1 && shift + bits < 32) bits++;
  return { mask, shift, max: (2 ** bits) - 1 };
}
const extract = (v: number, m: Mask): number => (m.max === 0 ? 0 : Math.round((((v & m.mask) >>> m.shift) * 255) / m.max));

/**
 * Decode a DIB (BITMAPINFO + palette + pixels). Shared by .bmp files and by ICO entries
 * (where the height is doubled to include a 1-bpp AND mask).
 */
export function decodeDib(b: Uint8Array, dibStart: number, pixelStartOverride: number | null, isIco: boolean): RawImage {
  if (dibStart + 12 > b.length) throw new ImageError('corrupt', 'BMP header is truncated.');
  const hs = u32(b, dibStart);
  let width: number; let rawHeight: number; let bpp: number; let comp = 0; let colorsUsed = 0; let palSize = 4;
  if (hs === 12) {
    width = u16(b, dibStart + 4); rawHeight = u16(b, dibStart + 6); bpp = u16(b, dibStart + 10); palSize = 3;
  } else {
    if (dibStart + 40 > b.length) throw new ImageError('corrupt', 'BMP header is truncated.');
    width = i32(b, dibStart + 4); rawHeight = i32(b, dibStart + 8); bpp = u16(b, dibStart + 14);
    comp = u32(b, dibStart + 16); colorsUsed = u32(b, dibStart + 32);
  }
  const topDown = rawHeight < 0;
  let height = Math.abs(rawHeight);
  if (isIco) height = Math.floor(height / 2);
  if (width <= 0 || height <= 0 || width > 65535 || height > 65535) throw new ImageError('corrupt', 'BMP has an invalid size.');
  if (comp !== 0 && comp !== 3 && comp !== 6) throw new ImageError('unsupported', 'RLE-compressed BMP files are not supported.');
  if (![1, 4, 8, 16, 24, 32].includes(bpp)) throw new ImageError('unsupported', `BMP with ${bpp} bits per pixel is not supported.`);

  let rM: Mask; let gM: Mask; let bM: Mask; let aM: Mask = makeMask(0);
  let maskBytes = 0;
  if (comp === 3 || comp === 6) {
    if (hs === 40 || hs === 12) { maskBytes = comp === 6 ? 16 : 12; }
    const mo = dibStart + 40;
    rM = makeMask(u32(b, mo)); gM = makeMask(u32(b, mo + 4)); bM = makeMask(u32(b, mo + 8));
    if (hs >= 56 || comp === 6) aM = makeMask(u32(b, mo + 12));
  } else if (bpp === 16) {
    rM = makeMask(0x7c00); gM = makeMask(0x03e0); bM = makeMask(0x001f);
  } else {
    rM = makeMask(0x00ff0000); gM = makeMask(0x0000ff00); bM = makeMask(0x000000ff);
    if (hs >= 56 && bpp === 32) { aM = makeMask(u32(b, dibStart + 52)); }
    // ICO entries: the 4th byte of a 32-bit pixel is always alpha
    if (isIco && bpp === 32 && !aM.max) aM = makeMask(0xff000000);
  }

  let palette: Uint8Array | null = null;
  const palStart = dibStart + hs + (hs === 40 ? maskBytes : 0);
  let palBytes = 0;
  if (bpp <= 8) {
    const n = colorsUsed || (1 << bpp);
    palBytes = n * palSize;
    if (palStart + palBytes > b.length) throw new ImageError('corrupt', 'BMP palette is truncated.');
    palette = b.subarray(palStart, palStart + palBytes);
  }
  const pixelStart = pixelStartOverride ?? palStart + palBytes;
  const rowSize = Math.floor((width * bpp + 31) / 32) * 4;
  if (pixelStart + rowSize * height > b.length) throw new ImageError('corrupt', 'BMP pixel data is truncated.');

  const out = new Uint8ClampedArray(width * height * 4);
  let anyAlpha = false;
  for (let y = 0; y < height; y++) {
    const srcRow = pixelStart + (topDown ? y : height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      let r = 0; let g = 0; let bl = 0; let a = 255;
      if (bpp <= 8) {
        const bitPos = x * bpp;
        const byte = b[srcRow + (bitPos >> 3)]!;
        const idx = (byte >> (8 - bpp - (bitPos & 7))) & ((1 << bpp) - 1);
        const p = idx * palSize;
        if (palette && p + 2 < palette.length) { bl = palette[p]!; g = palette[p + 1]!; r = palette[p + 2]!; }
      } else if (bpp === 16) {
        const v = u16(b, srcRow + x * 2);
        r = extract(v, rM); g = extract(v, gM); bl = extract(v, bM);
      } else if (bpp === 24) {
        const p = srcRow + x * 3;
        bl = b[p]!; g = b[p + 1]!; r = b[p + 2]!;
      } else {
        const v = u32(b, srcRow + x * 4);
        r = extract(v, rM); g = extract(v, gM); bl = extract(v, bM);
        if (aM.max) { a = extract(v, aM); if (a) anyAlpha = true; }
      }
      out[o] = r; out[o + 1] = g; out[o + 2] = bl; out[o + 3] = a;
    }
  }
  if (aM.max && !anyAlpha && !isIco) for (let i = 3; i < out.length; i += 4) out[i] = 255; // all-zero alpha = not really alpha

  if (isIco) {
    const maskStart = pixelStart + rowSize * height;
    const maskRow = Math.floor((width + 31) / 32) * 4;
    const useMask = bpp < 32 || !anyAlpha;
    if (useMask && maskStart + maskRow * height <= b.length) {
      for (let y = 0; y < height; y++) {
        const row = maskStart + (height - 1 - y) * maskRow;
        for (let x = 0; x < width; x++) {
          const bit = (b[row + (x >> 3)]! >> (7 - (x & 7))) & 1;
          out[(y * width + x) * 4 + 3] = bit ? 0 : 255;
        }
      }
    } else if (bpp === 32 && !anyAlpha) {
      for (let i = 3; i < out.length; i += 4) out[i] = 255;
    }
  }
  return { width, height, data: out };
}

export function decodeBmp(b: Uint8Array): RawImage {
  if (b.length < 26 || b[0] !== 0x42 || b[1] !== 0x4d) throw new ImageError('corrupt', 'Not a BMP file.');
  return decodeDib(b, 14, u32(b, 10), false);
}

/** 24-bit BGR, or 32-bit BGRA (BITMAPV4HEADER) when any pixel is not fully opaque. */
export function encodeBmp(img: RawImage): Uint8Array {
  const { width, height, data } = img;
  let alpha = false;
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) { alpha = true; break; }
  const bpp = alpha ? 32 : 24;
  const rowSize = Math.floor((width * bpp + 31) / 32) * 4;
  const dibSize = alpha ? 108 : 40;
  const pixelOffset = 14 + dibSize;
  const fileSize = pixelOffset + rowSize * height;
  const out = new Uint8Array(fileSize);
  const dv = new DataView(out.buffer);
  out[0] = 0x42; out[1] = 0x4d;
  dv.setUint32(2, fileSize, true);
  dv.setUint32(10, pixelOffset, true);
  dv.setUint32(14, dibSize, true);
  dv.setInt32(18, width, true);
  dv.setInt32(22, height, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, bpp, true);
  dv.setUint32(34, rowSize * height, true);
  dv.setInt32(38, 2835, true);
  dv.setInt32(42, 2835, true);
  if (alpha) {
    dv.setUint32(30, 3, true); // BI_BITFIELDS
    dv.setUint32(54, 0x00ff0000, true);
    dv.setUint32(58, 0x0000ff00, true);
    dv.setUint32(62, 0x000000ff, true);
    dv.setUint32(66, 0xff000000, true);
    dv.setUint32(70, 0x73524742, true); // 'sRGB'
  }
  for (let y = 0; y < height; y++) {
    let o = pixelOffset + (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      out[o++] = data[i + 2]!; out[o++] = data[i + 1]!; out[o++] = data[i]!;
      if (alpha) out[o++] = data[i + 3]!;
    }
  }
  return out;
}
