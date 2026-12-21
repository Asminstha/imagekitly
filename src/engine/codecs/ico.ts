import { ImageError, type RawImage } from '../types';
import { decodeDib } from './bmp';

export interface IcoEntry { width: number; height: number; bpp: number; size: number; offset: number; isPng: boolean }

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47];
const u16 = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8);
const u32 = (b: Uint8Array, i: number) => (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0;

export function parseIco(b: Uint8Array): IcoEntry[] {
  if (b.length < 22 || u16(b, 0) !== 0 || u16(b, 2) !== 1) throw new ImageError('corrupt', 'Not an ICO file.');
  const n = u16(b, 4);
  const entries: IcoEntry[] = [];
  for (let i = 0; i < n; i++) {
    const e = 6 + i * 16;
    if (e + 16 > b.length) break;
    const size = u32(b, e + 8); const offset = u32(b, e + 12);
    if (offset + size > b.length || size === 0) continue;
    entries.push({
      width: b[e]! || 256, height: b[e + 1]! || 256, bpp: u16(b, e + 6), size, offset,
      isPng: PNG_SIG.every((v, k) => b[offset + k] === v),
    });
  }
  if (entries.length === 0) throw new ImageError('corrupt', 'The ICO file has no readable images.');
  return entries;
}

/** Build an ICO from PNG-compressed entries (sizes 1..256). */
export function buildIco(images: { width: number; height: number; png: Uint8Array }[]): Uint8Array {
  if (images.length === 0 || images.length > 255) throw new ImageError('unsupported-operation', 'ICO needs between 1 and 255 sizes.');
  const dirSize = 6 + images.length * 16;
  const total = dirSize + images.reduce((s, i) => s + i.png.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint16(2, 1, true);
  dv.setUint16(4, images.length, true);
  let offset = dirSize;
  images.forEach((img, i) => {
    if (img.width > 256 || img.height > 256) throw new ImageError('unsupported-operation', 'ICO entries cannot exceed 256×256.');
    const e = 6 + i * 16;
    out[e] = img.width === 256 ? 0 : img.width;
    out[e + 1] = img.height === 256 ? 0 : img.height;
    dv.setUint16(e + 4, 1, true);
    dv.setUint16(e + 6, 32, true);
    dv.setUint32(e + 8, img.png.length, true);
    dv.setUint32(e + 12, offset, true);
    out.set(img.png, offset);
    offset += img.png.length;
  });
  return out;
}

/** Decode the largest entry. PNG entries are handed to `decodePng`; DIB entries are decoded here. */
export async function decodeIco(b: Uint8Array, decodePng: (png: Uint8Array) => Promise<RawImage>): Promise<RawImage> {
  const entries = parseIco(b);
  const best = entries.reduce((a, c) => (c.width * c.height > a.width * a.height || (c.width * c.height === a.width * a.height && c.bpp > a.bpp) ? c : a));
  const data = b.subarray(best.offset, best.offset + best.size);
  if (best.isPng) return decodePng(data);
  return decodeDib(data, 0, null, true);
}
