import type { FormatId } from './types';

export interface FormatInfo {
  id: FormatId;
  label: string;
  /** Primary extension, no dot. */
  ext: string;
  exts: string[];
  mime: string;
  /** Can be read as an input. */
  input: boolean;
  /** Can be written as an output. */
  output: boolean;
  alpha: boolean;
  lossy: boolean;
  lossless: boolean;
  animation: string;
  metadata: string;
  browsers: string;
  notes: string;
  experimental?: boolean;
}

/**
 * Single source of truth for what ImageKitly claims to support.
 * The UI, the tools directory, the docs and the tests all read this table;
 * a test verifies the Node reference backend implements every `input`/`output` flag.
 */
export const FORMATS: Record<FormatId, FormatInfo> = {
  jpeg: {
    id: 'jpeg', label: 'JPEG', ext: 'jpg', exts: ['jpg', 'jpeg', 'jpe', 'jfif'], mime: 'image/jpeg',
    input: true, output: true, alpha: false, lossy: true, lossless: false,
    animation: 'No',
    metadata: 'EXIF/ICC can be kept for JPEG→JPEG; removed for every other conversion.',
    browsers: 'All browsers (decode native; MozJPEG WebAssembly encoder, native canvas fallback).',
    notes: 'No transparency: transparent pixels are flattened onto a background colour you choose. A truly lossless JPEG pass here only strips metadata; any pixel change re-encodes.',
  },
  png: {
    id: 'png', label: 'PNG', ext: 'png', exts: ['png'], mime: 'image/png',
    input: true, output: true, alpha: true, lossy: false, lossless: true,
    animation: 'Input: first frame of APNG only',
    metadata: 'Removed on re-encode.',
    browsers: 'All browsers (WebAssembly PNG + OxiPNG optimiser, native canvas fallback).',
    notes: 'Always lossless, so the quality slider is ignored. Photographs are usually much larger as PNG.',
  },
  webp: {
    id: 'webp', label: 'WebP', ext: 'webp', exts: ['webp'], mime: 'image/webp',
    input: true, output: true, alpha: true, lossy: true, lossless: true,
    animation: 'Input: first frame only',
    metadata: 'Removed on re-encode.',
    browsers: 'Decode in all current browsers; encoding runs in WebAssembly.',
    notes: 'Supports lossy and lossless modes with transparency. Output is static.',
  },
  avif: {
    id: 'avif', label: 'AVIF', ext: 'avif', exts: ['avif'], mime: 'image/avif',
    input: true, output: true, alpha: true, lossy: true, lossless: false,
    animation: 'Input: first frame only',
    metadata: 'Removed on re-encode.',
    browsers: 'Decode needs a browser with native AVIF support (Chrome, Edge, Firefox, Safari 16+). Encoding runs in WebAssembly and is slow for large images.',
    notes: 'Best size/quality for photos but slower to encode and not yet readable by every older app.',
  },
  gif: {
    id: 'gif', label: 'GIF', ext: 'gif', exts: ['gif'], mime: 'image/gif',
    input: true, output: false, alpha: true, lossy: false, lossless: false,
    animation: 'Input: first frame only (a warning is shown for animated files)',
    metadata: 'n/a',
    browsers: 'Decoded natively by the browser.',
    notes: 'GIF output is not offered: browsers cannot encode GIF and animated output is not implemented.',
  },
  bmp: {
    id: 'bmp', label: 'BMP', ext: 'bmp', exts: ['bmp', 'dib'], mime: 'image/bmp',
    input: true, output: true, alpha: true, lossy: false, lossless: true,
    animation: 'No',
    metadata: 'None written.',
    browsers: 'Built-in codec (no browser support needed).',
    notes: 'Uncompressed. Output is 24-bit, or 32-bit with alpha when the image is transparent (some apps ignore the alpha channel).',
  },
  tiff: {
    id: 'tiff', label: 'TIFF', ext: 'tiff', exts: ['tif', 'tiff'], mime: 'image/tiff',
    input: true, output: false, alpha: true, lossy: false, lossless: true,
    animation: 'First page only',
    metadata: 'n/a',
    browsers: 'Decoded with a WebAssembly-free JavaScript decoder (UTIF).',
    notes: 'Input only. Common uncompressed, LZW, PackBits and Deflate TIFFs work; exotic compressions (e.g. JPEG-in-TIFF variants) may not.',
  },
  svg: {
    id: 'svg', label: 'SVG', ext: 'svg', exts: ['svg'], mime: 'image/svg+xml',
    input: true, output: false, alpha: true, lossy: false, lossless: false,
    animation: 'Not rendered',
    metadata: 'n/a',
    browsers: 'Rasterised by the browser after sanitisation.',
    notes: 'Input only: converted to a bitmap. Scripts, external references and foreign content are removed before rendering.',
  },
  ico: {
    id: 'ico', label: 'ICO', ext: 'ico', exts: ['ico'], mime: 'image/x-icon',
    input: true, output: true, alpha: true, lossy: false, lossless: true,
    animation: 'No',
    metadata: 'None written.',
    browsers: 'Built-in codec; entries are PNG-compressed (supported by every browser and Windows Vista+).',
    notes: 'Output contains several square sizes (default 16, 32, 48, 256). Non-square sources are padded with transparency.',
  },
  heic: {
    id: 'heic', label: 'HEIC / HEIF', ext: 'heic', exts: ['heic', 'heif', 'hif'], mime: 'image/heic',
    input: true, output: false, alpha: true, lossy: true, lossless: false,
    animation: 'First image only',
    metadata: 'n/a',
    browsers: 'Decoded with libheif compiled to WebAssembly (LGPL-3.0, lazy-loaded only when needed).',
    notes: 'Input only. The HEVC-coded files iPhones produce are supported; multi-image (burst/live) files use the primary image.',
  },
  jxl: {
    id: 'jxl', label: 'JPEG XL', ext: 'jxl', exts: ['jxl'], mime: 'image/jxl',
    input: true, output: false, alpha: true, lossy: true, lossless: true,
    animation: 'First frame only',
    metadata: 'n/a',
    browsers: 'Decoded with a WebAssembly decoder (works in every browser, lazy-loaded).',
    notes: 'Input only and experimental. JPEG XL output is on the roadmap.',
    experimental: true,
  },
  tga: {
    id: 'tga', label: 'TGA', ext: 'tga', exts: ['tga', 'targa'], mime: 'image/x-tga',
    input: true, output: false, alpha: true, lossy: false, lossless: true,
    animation: 'No',
    metadata: 'n/a',
    browsers: 'Built-in decoder.',
    notes: 'Input only. Truecolour, grey-scale and colour-mapped, with or without RLE.',
  },
  raw: {
    id: 'raw', label: 'Camera RAW', ext: 'raw', exts: ['cr2', 'cr3', 'nef', 'arw', 'dng', 'orf', 'rw2', 'raf'], mime: 'image/x-raw',
    input: false, output: false, alpha: false, lossy: false, lossless: false,
    animation: 'No',
    metadata: 'n/a',
    browsers: 'Not supported.',
    notes: 'Recognised so we can tell you clearly that it is not supported. RAW decoding needs a large demosaicing engine (LibRaw); no small, verified WebAssembly build is bundled, so CR2, CR3, NEF, ARW and DNG are not converted here.',
  },
};

export const FORMAT_LIST: FormatInfo[] = Object.values(FORMATS);
export const INPUT_FORMATS = FORMAT_LIST.filter((f) => f.input);
export const OUTPUT_FORMATS = FORMAT_LIST.filter((f) => f.output);

export function canEncode(f: FormatId): boolean { return FORMATS[f].output; }
export function canDecode(f: FormatId): boolean { return FORMATS[f].input; }
/** Formats whose size responds to a quality setting. */
export function isQualityFormat(f: FormatId): boolean { return f === 'jpeg' || f === 'webp' || f === 'avif'; }

export function formatByExtension(ext: string): FormatId | null {
  const e = ext.toLowerCase().replace(/^\./, '');
  for (const f of FORMAT_LIST) if (f.exts.includes(e)) return f.id;
  return null;
}

/** Value for <input accept=...>: everything we can actually read. */
export const ACCEPT_ATTR = INPUT_FORMATS.flatMap((f) => f.exts.map((e) => `.${e}`)).join(',');
