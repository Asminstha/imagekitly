import type { FormatId } from './types';

const ascii = (b: Uint8Array, start: number, len: number): string => {
  let s = '';
  for (let i = start; i < start + len && i < b.length; i++) s += String.fromCharCode(b[i]!);
  return s;
};

const RAW_EXTS = new Set(['cr2', 'cr3', 'nef', 'nrw', 'arw', 'srf', 'sr2', 'dng', 'orf', 'rw2', 'raf', 'pef', 'srw']);

export function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i < 0 ? '' : name.slice(i + 1).toLowerCase();
}

export interface Sniffed { format: FormatId | null; rawVariant?: string }

/** Identify a file from its content ("magic numbers"), not from its name or declared MIME type. */
export function detectFormat(b: Uint8Array, filename = ''): Sniffed {
  if (b.length < 4) return { format: null };
  const ext = extensionOf(filename);

  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { format: 'jpeg' };
  if (b[0] === 0x89 && ascii(b, 1, 3) === 'PNG' && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return { format: 'png' };
  const g = ascii(b, 0, 6);
  if (g === 'GIF87a' || g === 'GIF89a') return { format: 'gif' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return { format: 'webp' };

  // JPEG XL: bare codestream or ISO container
  if (b[0] === 0xff && b[1] === 0x0a) return { format: 'jxl' };
  if (b.length >= 12 && b[0] === 0 && b[1] === 0 && b[2] === 0 && b[3] === 0x0c && ascii(b, 4, 8) === 'JXL \r\n\x87\n') return { format: 'jxl' };

  // ISO-BMFF family: AVIF / HEIC / CR3
  if (b.length >= 16 && ascii(b, 4, 4) === 'ftyp') {
    const major = ascii(b, 8, 4);
    if (major === 'crx ') return { format: 'raw', rawVariant: 'CR3' };
    const size = Math.min(((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 0, 256, b.length);
    const brands = [major];
    for (let i = 16; i + 4 <= size; i += 4) brands.push(ascii(b, i, 4));
    if (brands.includes('avif') || brands.includes('avis')) return { format: 'avif' };
    if (brands.some((x) => ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'].includes(x))) return { format: 'heic' };
  }

  // TIFF (and TIFF-based RAW)
  const tiffLE = b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0;
  const tiffBE = b[0] === 0x4d && b[1] === 0x4d && b[2] === 0 && b[3] === 0x2a;
  if (tiffLE || tiffBE) {
    if (tiffLE && b[8] === 0x43 && b[9] === 0x52) return { format: 'raw', rawVariant: 'CR2' };
    if (RAW_EXTS.has(ext)) return { format: 'raw', rawVariant: ext.toUpperCase() };
    return { format: 'tiff' };
  }
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2b && b[3] === 0) || (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0 && b[3] === 0x2b)) {
    return { format: 'tiff' }; // BigTIFF: detected; the decoder will report if it cannot read it
  }
  if (b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x55 && b[3] === 0) return { format: 'raw', rawVariant: 'RW2' };
  if (ascii(b, 0, 4) === 'FUJI') return { format: 'raw', rawVariant: 'RAF' };
  if (ascii(b, 0, 4) === 'IIRO' || ascii(b, 0, 4) === 'IIRS') return { format: 'raw', rawVariant: 'ORF' };

  // BMP
  if (b[0] === 0x42 && b[1] === 0x4d && b.length >= 18) {
    const dib = b[14]! | (b[15]! << 8) | (b[16]! << 16) | (b[17]! << 24);
    if ([12, 40, 52, 56, 64, 108, 124].includes(dib)) return { format: 'bmp' };
  }

  // ICO (type 1). CUR (type 2) is deliberately not accepted.
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0 && b.length >= 22) {
    const count = b[4]! | (b[5]! << 8);
    if (count > 0 && count < 256 && b[9] === 0) return { format: 'ico' };
  }

  // SVG: text that contains an <svg root
  {
    const head = new TextDecoder('utf-8', { fatal: false }).decode(b.subarray(0, Math.min(b.length, 4096)));
    const t = head.replace(/^﻿/, '').trimStart();
    if (t.startsWith('<') && /<svg[\s>]/i.test(t)) return { format: 'svg' };
  }

  // TGA has no magic number: validate the header and require the footer or a .tga name
  if (b.length >= 18) {
    const cmType = b[1]!;
    const imgType = b[2]!;
    const w = b[12]! | (b[13]! << 8);
    const h = b[14]! | (b[15]! << 8);
    const depth = b[16]!;
    const valid = (cmType === 0 || cmType === 1) && [1, 2, 3, 9, 10, 11].includes(imgType) && w > 0 && h > 0 && [8, 15, 16, 24, 32].includes(depth);
    if (valid) {
      const footer = b.length >= 26 && ascii(b, b.length - 18, 16) === 'TRUEVISION-XFILE';
      if (footer || ext === 'tga' || ext === 'targa') return { format: 'tga' };
    }
  }

  if (RAW_EXTS.has(ext)) return { format: 'raw', rawVariant: ext.toUpperCase() };
  return { format: null };
}
