import type { FormatId, ProbeResult } from './types';
import { detectFormat } from './sniff';
import { FORMATS } from './formats';
import { getSvgSize } from './svg';

const u16be = (b: Uint8Array, i: number) => (b[i]! << 8) | b[i + 1]!;
const u16le = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8);
const u32be = (b: Uint8Array, i: number) => ((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0;
const i32le = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24);
const tag = (b: Uint8Array, i: number) => String.fromCharCode(b[i]!, b[i + 1]!, b[i + 2]!, b[i + 3]!);

function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    while (b[i] === 0xff && i < b.length) i++;
    const marker = b[i++]!;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xd9 || marker === 0xda) return null;
    const len = u16be(b, i);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: u16be(b, i + 3), width: u16be(b, i + 5) };
    }
    i += len;
  }
  return null;
}

function pngInfo(b: Uint8Array) {
  const width = u32be(b, 16);
  const height = u32be(b, 20);
  const colorType = b[25]!;
  let alpha = colorType === 4 || colorType === 6;
  let animated = false;
  let i = 8;
  while (i + 12 <= b.length) {
    const len = u32be(b, i);
    const t = tag(b, i + 4);
    if (t === 'acTL') animated = true;
    if (t === 'tRNS') alpha = true;
    if (t === 'IDAT' || t === 'IEND') break;
    i += 12 + len;
  }
  return { width, height, alpha, animated };
}

function gifInfo(b: Uint8Array) {
  const width = u16le(b, 6);
  const height = u16le(b, 8);
  let i = 13;
  const packed = b[10]!;
  if (packed & 0x80) i += 3 * (1 << ((packed & 7) + 1));
  let frames = 0;
  const skipSub = () => { while (i < b.length && b[i] !== 0) i += b[i]! + 1; i++; };
  while (i < b.length) {
    const t = b[i++];
    if (t === 0x3b) break;
    if (t === 0x21) { i++; skipSub(); }
    else if (t === 0x2c) {
      frames++;
      if (frames > 1) break;
      const lp = b[i + 8]!;
      i += 9;
      if (lp & 0x80) i += 3 * (1 << ((lp & 7) + 1));
      i++;
      skipSub();
    } else break;
  }
  return { width, height, animated: frames > 1 };
}

function webpInfo(b: Uint8Array) {
  const t = tag(b, 12);
  if (t === 'VP8X') {
    const flags = b[20]!;
    return {
      width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)),
      height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)),
      alpha: !!(flags & 0x10),
      animated: !!(flags & 0x02),
    };
  }
  if (t === 'VP8L') {
    return {
      width: 1 + (((b[22]! & 0x3f) << 8) | b[21]!),
      height: 1 + (((b[24]! & 0x0f) << 10) | (b[23]! << 2) | ((b[22]! & 0xc0) >> 6)),
      alpha: !!((b[24]! >> 4) & 1),
      animated: false,
    };
  }
  if (t === 'VP8 ') return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff, alpha: false, animated: false };
  return null;
}

function bmpSize(b: Uint8Array) {
  const dib = i32le(b, 14);
  if (dib === 12) return { width: u16le(b, 18), height: u16le(b, 20) };
  return { width: i32le(b, 18), height: Math.abs(i32le(b, 22)) };
}

function tiffSize(b: Uint8Array): { width: number; height: number } | null {
  const le = b[0] === 0x49;
  const r16 = (i: number) => (le ? u16le(b, i) : u16be(b, i));
  const r32 = (i: number) => (le ? (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0 : u32be(b, i));
  if (b[2] === 0x2b || b[3] === 0x2b) return null;
  const ifd = r32(4);
  if (ifd + 2 > b.length) return null;
  const n = r16(ifd);
  let width = 0; let height = 0;
  for (let k = 0; k < n && ifd + 2 + k * 12 + 12 <= b.length; k++) {
    const e = ifd + 2 + k * 12;
    const t = r16(e); const type = r16(e + 2);
    if (t === 256 || t === 257) {
      const v = type === 3 ? r16(e + 8) : r32(e + 8);
      if (t === 256) width = v; else height = v;
    }
  }
  return width && height ? { width, height } : null;
}

function icoSize(b: Uint8Array) {
  const n = u16le(b, 4);
  let w = 0; let h = 0;
  for (let i = 0; i < n && 6 + i * 16 + 16 <= b.length; i++) {
    const e = 6 + i * 16;
    const ew = b[e]! || 256; const eh = b[e + 1]! || 256;
    if (ew * eh > w * h) { w = ew; h = eh; }
  }
  return { width: w, height: h };
}

function bmffSize(b: Uint8Array): { width: number; height: number } | null {
  const limit = Math.min(b.length - 12, 1 << 20);
  let best: { width: number; height: number } | null = null;
  for (let i = 4; i < limit; i++) {
    if (b[i] === 0x69 && b[i + 1] === 0x73 && b[i + 2] === 0x70 && b[i + 3] === 0x65) { // 'ispe'
      const width = u32be(b, i + 8); const height = u32be(b, i + 12);
      if (width && height && (!best || width * height > best.width * best.height)) best = { width, height };
    }
  }
  return best;
}

/**
 * Identify a file and read cheap header facts (dimensions, animation, alpha) WITHOUT decoding it.
 * Used to reject decompression bombs before any pixel buffer is allocated.
 */
export function probe(b: Uint8Array, filename = ''): ProbeResult {
  const { format, rawVariant } = detectFormat(b, filename);
  const result: ProbeResult = { format, animated: false };
  if (!format) return result;
  result.mime = FORMATS[format].mime;
  if (rawVariant) result.rawVariant = rawVariant;
  try {
    switch (format) {
      case 'png': { const p = pngInfo(b); Object.assign(result, { width: p.width, height: p.height, hasAlpha: p.alpha, animated: p.animated }); break; }
      case 'jpeg': { const s = jpegSize(b); if (s) Object.assign(result, s); result.hasAlpha = false; break; }
      case 'gif': { const g = gifInfo(b); Object.assign(result, { width: g.width, height: g.height, animated: g.animated, hasAlpha: true }); break; }
      case 'webp': { const w = webpInfo(b); if (w) Object.assign(result, { width: w.width, height: w.height, hasAlpha: w.alpha, animated: w.animated }); break; }
      case 'bmp': { Object.assign(result, bmpSize(b)); result.hasAlpha = true; break; }
      case 'tiff': { const s = tiffSize(b); if (s) Object.assign(result, s); result.hasAlpha = true; break; }
      case 'ico': { Object.assign(result, icoSize(b)); result.hasAlpha = true; break; }
      case 'avif': case 'heic': {
        const s = bmffSize(b); if (s) Object.assign(result, s);
        result.hasAlpha = true;
        if (format === 'avif') {
          const head = new TextDecoder('latin1').decode(b.subarray(0, Math.min(b.length, 64)));
          result.animated = head.includes('avis');
        }
        break;
      }
      case 'tga': { result.width = u16le(b, 12); result.height = u16le(b, 14); result.hasAlpha = b[16] === 32; break; }
      case 'svg': {
        const text = new TextDecoder().decode(b.subarray(0, Math.min(b.length, 8192)));
        const s = getSvgSize(text); if (s) Object.assign(result, s);
        result.hasAlpha = true;
        break;
      }
      default: break;
    }
  } catch {
    // Truncated headers: leave dimensions undefined; decoding will report the corruption.
  }
  return result;
}

export function isFormat(x: string | null | undefined): x is FormatId {
  return !!x && x in FORMATS;
}
