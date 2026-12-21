import { ImageError, type RawImage } from '../types';

const u16 = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8);

export function decodeTga(b: Uint8Array): RawImage {
  if (b.length < 18) throw new ImageError('corrupt', 'TGA header is truncated.');
  const idLen = b[0]!; const cmType = b[1]!; const imgType = b[2]!;
  const cmFirst = u16(b, 3); const cmLen = u16(b, 5); const cmDepth = b[7]!;
  const width = u16(b, 12); const height = u16(b, 14); const depth = b[16]!; const desc = b[17]!;
  if (!width || !height) throw new ImageError('corrupt', 'TGA has an invalid size.');
  if (![1, 2, 3, 9, 10, 11].includes(imgType)) throw new ImageError('unsupported', 'This TGA variant is not supported.');
  const rle = imgType >= 9;
  const mapped = imgType === 1 || imgType === 9;
  const gray = imgType === 3 || imgType === 11;
  const bpp = Math.ceil(depth / 8);
  if (![1, 2, 3, 4].includes(bpp)) throw new ImageError('unsupported', 'This TGA pixel depth is not supported.');
  if (gray && depth !== 8) throw new ImageError('unsupported', 'Only 8-bit grey-scale TGA is supported.');
  if (mapped && depth !== 8) throw new ImageError('unsupported', 'Only 8-bit colour-mapped TGA is supported.');

  let pos = 18 + idLen;
  let palette: Uint8ClampedArray | null = null;
  if (cmType === 1) {
    const cmBpp = Math.ceil(cmDepth / 8);
    palette = new Uint8ClampedArray((cmFirst + cmLen) * 4);
    for (let i = 0; i < cmLen; i++) {
      const o = (cmFirst + i) * 4;
      const [r, g, bl, a] = readPixel(b, pos, cmBpp, cmDepth, desc);
      palette[o] = r; palette[o + 1] = g; palette[o + 2] = bl; palette[o + 3] = a;
      pos += cmBpp;
    }
  }
  if (mapped && !palette) throw new ImageError('corrupt', 'Colour-mapped TGA has no palette.');

  const out = new Uint8ClampedArray(width * height * 4);
  const total = width * height;
  const put = (i: number, px: number[]) => {
    const o = i * 4;
    out[o] = px[0]!; out[o + 1] = px[1]!; out[o + 2] = px[2]!; out[o + 3] = px[3]!;
  };
  const convert = (p: number): number[] => {
    if (mapped) { const o = (b[p]!) * 4; return palette && o + 3 < palette.length ? [palette[o]!, palette[o + 1]!, palette[o + 2]!, palette[o + 3]!] : [0, 0, 0, 255]; }
    if (gray) return [b[p]!, b[p]!, b[p]!, 255];
    return readPixel(b, p, bpp, depth, desc);
  };

  let i = 0;
  if (rle) {
    while (i < total) {
      if (pos >= b.length) throw new ImageError('corrupt', 'TGA pixel data is truncated.');
      const h = b[pos++]!;
      const count = (h & 0x7f) + 1;
      if (h & 0x80) {
        if (pos + bpp > b.length) throw new ImageError('corrupt', 'TGA pixel data is truncated.');
        const px = convert(pos); pos += bpp;
        for (let k = 0; k < count && i < total; k++) put(i++, px);
      } else {
        for (let k = 0; k < count && i < total; k++) {
          if (pos + bpp > b.length) throw new ImageError('corrupt', 'TGA pixel data is truncated.');
          put(i++, convert(pos)); pos += bpp;
        }
      }
    }
  } else {
    if (pos + total * bpp > b.length) throw new ImageError('corrupt', 'TGA pixel data is truncated.');
    for (; i < total; i++) { put(i, convert(pos)); pos += bpp; }
  }

  const topDown = !!(desc & 0x20);
  const rightLeft = !!(desc & 0x10);
  if (topDown && !rightLeft) return { width, height, data: out };
  const fixed = new Uint8ClampedArray(out.length);
  for (let y = 0; y < height; y++) {
    const sy = topDown ? y : height - 1 - y;
    for (let x = 0; x < width; x++) {
      const sx = rightLeft ? width - 1 - x : x;
      const s = (sy * width + sx) * 4; const d = (y * width + x) * 4;
      fixed[d] = out[s]!; fixed[d + 1] = out[s + 1]!; fixed[d + 2] = out[s + 2]!; fixed[d + 3] = out[s + 3]!;
    }
  }
  return { width, height, data: fixed };
}

function readPixel(b: Uint8Array, p: number, bpp: number, depth: number, desc: number): [number, number, number, number] {
  if (bpp === 2) {
    const v = u16(b, p);
    const to8 = (x: number) => Math.round((x * 255) / 31);
    return [to8((v >> 10) & 31), to8((v >> 5) & 31), to8(v & 31), (desc & 0x0f) && !(v & 0x8000) ? 0 : 255];
  }
  if (bpp === 3) return [b[p + 2]!, b[p + 1]!, b[p]!, 255];
  if (bpp === 4) return [b[p + 2]!, b[p + 1]!, b[p]!, (desc & 0x0f) === 0 && depth === 32 ? 255 : b[p + 3]!];
  return [b[p]!, b[p]!, b[p]!, 255];
}
