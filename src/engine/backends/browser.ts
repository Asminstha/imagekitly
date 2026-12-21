import { ImageError, type CodecBackend, type EncodeOptions, type FormatId, type RawImage } from '../types';

/**
 * Browser codec backend. Runs inside a Web Worker (or the main thread as a fallback).
 *
 *  Decode  jpeg/png/gif/webp/avif → native createImageBitmap (browser codecs, first frame)
 *          tiff → utif2, heic → libheif (WASM), jxl → @jsquash/jxl (WASM)
 *  Encode  jpeg → MozJPEG (WASM) with native canvas fallback
 *          png → WASM PNG (+ OxiPNG for lossless), native canvas fallback
 *          webp → libwebp (WASM, lossy+lossless), native canvas fallback for lossy
 *          avif → libavif (WASM) — no fallback
 *  Built-in (handled by the pipeline): bmp, ico, tga.
 *
 * Every WASM codec is imported dynamically so it is only downloaded when first needed.
 */

type Ctx2D = OffscreenCanvasRenderingContext2D;

const toAB = (u: Uint8Array): ArrayBuffer => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
const imageData = (img: RawImage) => ({ data: img.data, width: img.width, height: img.height });

async function decodeNative(bytes: Uint8Array, mime: string): Promise<RawImage> {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') {
    throw new ImageError('codec-unavailable', 'This browser cannot decode images in the background. Please update your browser.');
  }
  const blob = new Blob([toAB(bytes)], { type: mime });
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'default' });
  } catch {
    throw new ImageError('corrupt', 'The browser could not decode this image. It may be damaged, or this browser may not support the format.');
  }
  try {
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as Ctx2D | null;
    if (!ctx) throw new ImageError('codec-unavailable', 'Canvas is not available.');
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height);
    return { width: d.width, height: d.height, data: d.data };
  } finally {
    bmp.close();
  }
}

async function encodeNative(img: RawImage, mime: 'image/jpeg' | 'image/png' | 'image/webp', quality: number): Promise<Uint8Array> {
  if (typeof OffscreenCanvas === 'undefined') throw new ImageError('codec-unavailable', 'This browser cannot encode images in the background.');
  const canvas = new OffscreenCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d') as Ctx2D | null;
  if (!ctx) throw new ImageError('codec-unavailable', 'Canvas is not available.');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  const blob = await canvas.convertToBlob({ type: mime, quality: quality / 100 });
  if (blob.type !== mime) throw new ImageError('codec-unavailable', `This browser cannot encode ${mime}.`);
  return new Uint8Array(await blob.arrayBuffer());
}

async function wasm<T>(loader: () => Promise<T>, what: string): Promise<T> {
  try { return await loader(); } catch (e) {
    throw new ImageError('codec-unavailable', `The ${what} codec could not be loaded (${e instanceof Error ? e.message : 'unknown error'}). Check your connection and try again.`);
  }
}

export const browserBackend: CodecBackend = {
  async decode(bytes, format) {
    switch (format) {
      case 'jpeg': return decodeNative(bytes, 'image/jpeg');
      case 'png': return decodeNative(bytes, 'image/png');
      case 'gif': return decodeNative(bytes, 'image/gif');
      case 'webp': return decodeNative(bytes, 'image/webp');
      case 'avif': return decodeNative(bytes, 'image/avif');
      case 'tiff': {
        const UTIF = await wasm(() => import('utif2'), 'TIFF');
        const ab = toAB(bytes);
        const ifds = UTIF.decode(ab);
        const first = ifds[0];
        if (!first) throw new ImageError('corrupt', 'The TIFF file has no readable image.');
        UTIF.decodeImage(ab, first);
        const rgba = UTIF.toRGBA8(first);
        if (!first.width || !first.height || rgba.length < first.width * first.height * 4) throw new ImageError('unsupported', 'This TIFF uses a compression or layout that cannot be decoded.');
        return { width: first.width, height: first.height, data: new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, first.width * first.height * 4).slice() };
      }
      case 'heic': {
        const mod = await wasm(() => import('libheif-js/wasm-bundle'), 'HEIC');
        const decoder = new mod.default.HeifDecoder();
        const images = decoder.decode(bytes);
        const image = images[0];
        if (!image) throw new ImageError('corrupt', 'No image found in this HEIC file.');
        const w = image.get_width(); const h = image.get_height();
        const target = { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
        await new Promise<void>((resolve, reject) => {
          image.display(target, (r) => (r ? resolve() : reject(new Error('HEIF processing error'))));
        });
        return target;
      }
      case 'jxl': {
        const mod = await wasm(() => import('@jsquash/jxl/decode'), 'JPEG XL');
        const d = await mod.default(toAB(bytes));
        if (!d) throw new ImageError('corrupt', 'The JPEG XL file could not be decoded.');
        return { width: d.width, height: d.height, data: d.data };
      }
      case 'svg':
        throw new ImageError('codec-unavailable', 'SVG is rasterised on the main thread before processing.');
      default:
        throw new ImageError('unsupported', `${format.toUpperCase()} input is not supported.`);
    }
  },

  async encode(img: RawImage, format: FormatId, opts: EncodeOptions): Promise<Uint8Array> {
    switch (format) {
      case 'jpeg': {
        try {
          const mod = await import('@jsquash/jpeg/encode');
          return new Uint8Array(await mod.default(imageData(img), { quality: opts.quality }));
        } catch (e) {
          if (e instanceof ImageError) throw e;
          return encodeNative(img, 'image/jpeg', opts.quality); // graceful fallback (no MozJPEG)
        }
      }
      case 'png': {
        let png: ArrayBuffer;
        try {
          const enc = await import('@jsquash/png/encode');
          png = await enc.default(imageData(img));
        } catch {
          return encodeNative(img, 'image/png', 100);
        }
        try {
          const ox = await import('@jsquash/oxipng/optimise');
          const level = Math.max(0, Math.min(6, Math.round((opts.effort / 9) * 6)));
          const optimised = new Uint8Array(await ox.default(png, { level, interlace: false, optimiseAlpha: true }));
          return optimised.length <= png.byteLength ? optimised : new Uint8Array(png);
        } catch {
          return new Uint8Array(png);
        }
      }
      case 'webp': {
        try {
          const mod = await import('@jsquash/webp/encode');
          const method = Math.max(0, Math.min(6, Math.round((opts.effort / 9) * 6)));
          return new Uint8Array(await mod.default(imageData(img), { quality: opts.quality, lossless: opts.lossless ? 1 : 0, method, exact: opts.lossless ? 1 : 0 }));
        } catch (e) {
          if (e instanceof ImageError || opts.lossless) throw e instanceof ImageError ? e : new ImageError('codec-unavailable', 'The WebP encoder could not be loaded.');
          return encodeNative(img, 'image/webp', opts.quality);
        }
      }
      case 'avif': {
        const mod = await wasm(() => import('@jsquash/avif/encode'), 'AVIF');
        const speed = Math.max(0, Math.min(10, 10 - Math.round((opts.effort / 9) * 10)));
        return new Uint8Array(await mod.default(imageData(img), { quality: opts.quality, speed: Math.max(4, speed) }));
      }
      default:
        throw new ImageError('unsupported-operation', `${format.toUpperCase()} output is not supported.`);
    }
  },
};
