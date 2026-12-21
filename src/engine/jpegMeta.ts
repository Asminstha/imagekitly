import { ImageError } from './types';

/** Byte-level JPEG metadata handling. Nothing here touches pixel data, so it is truly lossless. */

interface Seg { marker: number; start: number; end: number }

const u16 = (b: Uint8Array, i: number) => (b[i]! << 8) | b[i + 1]!;
const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0, 0];
const ICC_HEADER = 'ICC_PROFILE\0';

function ascii(b: Uint8Array, start: number, len: number): string {
  let s = '';
  for (let i = start; i < start + len && i < b.length; i++) s += String.fromCharCode(b[i]!);
  return s;
}

/** Marker segments from after SOI up to and including SOS. */
export function jpegSegments(b: Uint8Array): Seg[] {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) throw new ImageError('corrupt', 'Not a JPEG file.');
  const segs: Seg[] = [];
  let i = 2;
  while (i + 3 < b.length) {
    if (b[i] !== 0xff) throw new ImageError('corrupt', 'JPEG marker structure is damaged.');
    while (b[i + 1] === 0xff) i++;
    const marker = b[i + 1]!;
    if (marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { i += 2; continue; }
    const len = u16(b, i + 2);
    const end = i + 2 + len;
    if (len < 2 || end > b.length) throw new ImageError('corrupt', 'JPEG segment is truncated.');
    segs.push({ marker, start: i, end });
    if (marker === 0xda) break;
    i = end;
  }
  if (!segs.some((s) => s.marker === 0xda)) throw new ImageError('corrupt', 'JPEG has no image data.');
  return segs;
}

export function isCompleteJpeg(b: Uint8Array): boolean {
  try { jpegSegments(b); } catch { return false; }
  let e = b.length;
  while (e > 2 && b[e - 1] === 0) e--;
  return b[e - 2] === 0xff && b[e - 1] === 0xd9;
}

function isExif(b: Uint8Array, s: Seg): boolean {
  return s.marker === 0xe1 && EXIF_HEADER.every((v, k) => b[s.start + 4 + k] === v);
}
function isIcc(b: Uint8Array, s: Seg): boolean {
  return s.marker === 0xe2 && ascii(b, s.start + 4, ICC_HEADER.length) === ICC_HEADER;
}

/** Position of the orientation entry's value inside an EXIF segment, or -1. */
function orientationValueOffset(b: Uint8Array, s: Seg): { off: number; le: boolean } | { off: -1; le: boolean } {
  const base = s.start + 4 + 6;
  const le = b[base] === 0x49;
  const r16 = (i: number) => (le ? b[i]! | (b[i + 1]! << 8) : (b[i]! << 8) | b[i + 1]!);
  const r32 = (i: number) => (le ? (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0 : ((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0);
  if (base + 8 > s.end || r16(base + 2) !== 42) return { off: -1, le };
  const ifd = base + r32(base + 4);
  if (ifd + 2 > s.end) return { off: -1, le };
  const n = r16(ifd);
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12;
    if (e + 12 > s.end) break;
    if (r16(e) === 0x0112) return { off: e + 8, le };
  }
  return { off: -1, le };
}

export function readExifOrientation(b: Uint8Array): number {
  try {
    const seg = jpegSegments(b).find((s) => isExif(b, s));
    if (!seg) return 1;
    const { off, le } = orientationValueOffset(b, seg);
    if (off < 0) return 1;
    const v = le ? b[off]! | (b[off + 1]! << 8) : (b[off]! << 8) | b[off + 1]!;
    return v >= 1 && v <= 8 ? v : 1;
  } catch { return 1; }
}

function minimalExif(orientation: number): Uint8Array {
  const tiff = [0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0];
  const body = [...EXIF_HEADER, ...tiff];
  const len = body.length + 2;
  return Uint8Array.from([0xff, 0xe1, len >> 8, len & 0xff, ...body]);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/**
 * Remove EXIF (incl. GPS), XMP, IPTC, comments and thumbnails without touching the image data.
 * Keeps ICC colour profiles. If the file relied on an EXIF rotation flag, a minimal EXIF segment
 * containing ONLY the orientation is kept so the picture does not turn sideways.
 */
export function stripJpegMetadata(b: Uint8Array): Uint8Array {
  const segs = jpegSegments(b);
  const orientation = readExifOrientation(b);
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  let exifPlaced = orientation === 1;
  const placeExif = () => { if (!exifPlaced) { parts.push(minimalExif(orientation)); exifPlaced = true; } };
  segs.forEach((s, idx) => {
    const m = s.marker;
    const isApp = m >= 0xe0 && m <= 0xef;
    const keep = !isApp && m !== 0xfe
      ? true
      : m === 0xe0 || m === 0xee || isIcc(b, s);
    if (idx === 0 && m !== 0xe0) placeExif();
    if (keep) parts.push(b.subarray(s.start, s.end));
    if (m === 0xe0) placeExif();
  });
  placeExif();
  parts.push(b.subarray(segs[segs.length - 1]!.end));
  return concat(parts);
}

/** EXIF/XMP, ICC and IPTC segments, copied; EXIF orientation reset to 1 (pixels are already upright). */
export function extractJpegMetadata(b: Uint8Array): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (const s of jpegSegments(b)) {
    const keep = s.marker === 0xe1 || s.marker === 0xed || isIcc(b, s);
    if (!keep) continue;
    const copy = b.slice(s.start, s.end);
    if (isExif(b, s)) {
      const local: Seg = { marker: s.marker, start: 0, end: copy.length };
      const { off, le } = orientationValueOffset(copy, local);
      if (off >= 0) { if (le) { copy[off] = 1; copy[off + 1] = 0; } else { copy[off] = 0; copy[off + 1] = 1; } }
    }
    out.push(copy);
  }
  return out;
}

/** Insert metadata segments right after SOI/JFIF of an encoded JPEG. */
export function injectJpegMetadata(encoded: Uint8Array, segments: Uint8Array[]): Uint8Array {
  if (segments.length === 0) return encoded;
  const segs = jpegSegments(encoded);
  const first = segs[0]!;
  const at = first.marker === 0xe0 ? first.end : 2;
  return concat([encoded.subarray(0, at), ...segments, encoded.subarray(at)]);
}
