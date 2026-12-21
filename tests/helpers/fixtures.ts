import sharp from 'sharp';
import type { RawImage } from '../../src/engine/types';

/** Deterministic pseudo-random so tests are repeatable. */
export function rng(seed = 1): () => number {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/** Smooth gradients plus noise, like a photograph (many colours, few flat runs). */
export function photo(w = 320, h = 240, seed = 7): RawImage {
  const r = rng(seed);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const n = (r() - 0.5) * 36;
    data[i] = 120 + 100 * Math.sin(x / 37) + n;
    data[i + 1] = 110 + 90 * Math.cos(y / 29 + x / 90) + n;
    data[i + 2] = 130 + 80 * Math.sin((x + y) / 53) + n;
    data[i + 3] = 255;
  }
  return { width: w, height: h, data };
}

/** Flat colours and hard edges, like a UI screenshot or logo. */
export function screenshot(w = 320, h = 240): RawImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const header = y < 30;
    const box = x > 40 && x < 160 && y > 60 && y < 120;
    const stripe = ((x >> 4) & 1) === 1 && y > 150 && y < 170;
    const c = header ? [30, 60, 120] : box ? [240, 240, 240] : stripe ? [200, 40, 40] : [255, 255, 255];
    data[i] = c[0]!; data[i + 1] = c[1]!; data[i + 2] = c[2]!; data[i + 3] = 255;
  }
  return { width: w, height: h, data };
}

/** A circle with soft alpha edges on a transparent background. */
export function transparentLogo(w = 128, h = 128): RawImage {
  const data = new Uint8ClampedArray(w * h * 4);
  const cx = w / 2; const cy = h / 2; const rad = Math.min(w, h) * 0.4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const d = Math.hypot(x - cx, y - cy);
    const a = d <= rad - 2 ? 255 : d >= rad + 2 ? 0 : Math.round(255 * (rad + 2 - d) / 4);
    data[i] = 220; data[i + 1] = 60; data[i + 2] = 90; data[i + 3] = a;
  }
  return { width: w, height: h, data };
}

/** 4×2 image with distinct colours, for exact geometry tests. */
export function tiny4x2(): RawImage {
  const px = [
    [255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0],
    [0, 255, 255], [255, 0, 255], [10, 20, 30], [200, 210, 220],
  ];
  const data = new Uint8ClampedArray(4 * 2 * 4);
  px.forEach((p, i) => { data[i * 4] = p[0]!; data[i * 4 + 1] = p[1]!; data[i * 4 + 2] = p[2]!; data[i * 4 + 3] = 255; });
  return { width: 4, height: 2, data };
}

const sh = (img: RawImage) => sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), { raw: { width: img.width, height: img.height, channels: 4 } });
const u8 = (b: Buffer) => new Uint8Array(b.buffer, b.byteOffset, b.byteLength);

export const toJpeg = async (i: RawImage, quality = 90) => u8(await sh(i).removeAlpha().jpeg({ quality }).toBuffer());
export const toPng = async (i: RawImage) => u8(await sh(i).png().toBuffer());
export const toWebp = async (i: RawImage, quality = 85) => u8(await sh(i).webp({ quality }).toBuffer());
export const toAvif = async (i: RawImage, quality = 50) => u8(await sh(i).avif({ quality, effort: 1 }).toBuffer());
export const toTiff = async (i: RawImage) => u8(await sh(i).tiff().toBuffer());
export const toGif = async (i: RawImage) => u8(await sh(i).gif().toBuffer());

/** JPEG with an EXIF orientation flag and GPS data embedded. */
export async function jpegWithExif(i: RawImage, orientation: number): Promise<Uint8Array> {
  const b = await sh(i).removeAlpha().jpeg({ quality: 90 }).withExif({ IFD0: { Copyright: 'Test Photographer', Software: 'fixture' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '27/1 42/1 0/1' } }).withMetadata({ orientation }).toBuffer();
  return u8(b);
}

/** Minimal 2-frame GIF (1×1 px) built by hand so tests do not depend on an encoder. */
export function animatedGif(): Uint8Array {
  const header = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0x80, 0, 0, 0xff, 0, 0, 0, 0xff, 0];
  const frame = [0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0];
  return Uint8Array.from([...header, ...frame, ...frame, 0x3b]);
}

export const same = (a: Uint8ClampedArray, b: Uint8ClampedArray): boolean => a.length === b.length && a.every((v, i) => v === b[i]);
