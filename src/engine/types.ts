/**
 * Shared engine types. The engine has NO dependency on React or the DOM so it can run
 * in a Web Worker, in the main thread, or in Node (tests).
 */

export type FormatId =
  | 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp'
  | 'tiff' | 'svg' | 'ico' | 'heic' | 'jxl' | 'tga' | 'raw';

/** Non-premultiplied RGBA, 8 bits per channel. */
export interface RawImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface ProbeResult {
  format: FormatId | null;
  mime?: string;
  width?: number;
  height?: number;
  animated: boolean;
  /** Whether the container declares/permits transparency (not whether pixels use it). */
  hasAlpha?: boolean;
  /** For RAW: which camera family was recognised. */
  rawVariant?: string;
}

export type CompressionMode = 'lossless' | 'lossy' | 'smart' | 'custom';

export interface ResizeSpec {
  mode: 'none' | 'dimensions' | 'percent';
  width?: number;
  height?: number;
  percent?: number;
  keepAspect: boolean;
  allowUpscale: boolean;
  /**
   * 'inside' (default): fit within the width×height box.
   * 'cover': centre-crop to the box's aspect ratio first, so the result is exactly width×height
   * (used by social/ecommerce presets). Only applies when both width and height are given.
   */
  fit?: 'inside' | 'cover';
}

export interface CropRect { x: number; y: number; width: number; height: number }

export interface EditOps {
  rotate?: 0 | 90 | 180 | 270;
  flipH?: boolean;
  flipV?: boolean;
  /** -100..100 */
  brightness?: number;
  /** -100..100 */
  contrast?: number;
  /** -100..100 */
  saturation?: number;
  grayscale?: boolean;
  /** Gaussian blur radius in px, 0..50 */
  blur?: number;
  /** Unsharp-mask amount, 0..300 (%) */
  sharpen?: number;
  /** Overall opacity, 0..100 (%) */
  opacity?: number;
  /** Make pixels close to a colour transparent. */
  removeColor?: { color: string; tolerance: number };
  /** Flatten onto this colour (#rrggbb). */
  background?: string;
}

export type OutputChoice = FormatId | 'same' | 'auto';

export interface ProcessOptions {
  outputFormat: OutputChoice;
  mode: CompressionMode;
  /** 1..100. Used by lossy encoders in 'lossy' and 'custom' modes. */
  quality: number;
  /** Aim for an output no larger than this many bytes (lossy formats only). */
  targetBytes?: number;
  /** If the target cannot be met by quality alone, also scale the image down. */
  allowResizeForTarget?: boolean;
  maxWidth?: number;
  maxHeight?: number;
  resize?: ResizeSpec;
  crop?: CropRect;
  edits?: EditOps;
  /** 'keep' is honoured for JPEG→JPEG only; otherwise reported in warnings. */
  metadata: 'strip' | 'keep';
  /** #rrggbb used when transparency must be flattened (e.g. PNG→JPG). */
  background: string;
  /** Encoder effort 0..9 where supported (higher = slower, smaller). */
  effort?: number;
  /** ICO output sizes (px). */
  icoSizes?: number[];
  /** Decode the output again and check it. */
  verify?: boolean;
}

export interface ProcessResult {
  bytes: Uint8Array;
  mime: string;
  ext: string;
  width: number;
  height: number;
  originalBytes: number;
  originalWidth: number;
  originalHeight: number;
  sourceFormat: FormatId;
  outputFormat: FormatId;
  /** True only when the encode path preserves every pixel (or no re-encode happened). */
  lossless: boolean;
  quality?: number;
  targetBytes?: number;
  targetMet?: boolean;
  larger: boolean;
  transparencyFlattened: boolean;
  metadataKept: boolean;
  verified: boolean;
  notes: string[];
  warnings: string[];
  ms: number;
}

export type ProcessInput =
  | { kind: 'bytes'; bytes: Uint8Array; name: string }
  | { kind: 'raw'; raw: RawImage; name: string; sourceFormat: FormatId; originalBytes: number };

export interface EncodeOptions {
  quality: number;
  lossless: boolean;
  effort: number;
}

/** Implemented by the browser (WASM + native) backend and by the Node test backend. */
export interface CodecBackend {
  decode(bytes: Uint8Array, format: FormatId): Promise<RawImage>;
  encode(img: RawImage, format: FormatId, opts: EncodeOptions): Promise<Uint8Array>;
}

export type Stage = 'validate' | 'decode' | 'edit' | 'resize' | 'encode' | 'verify' | 'done';

export interface Limits {
  maxFileBytes: number;
  maxPixels: number;
}

export type ImageErrorCode =
  | 'empty' | 'too-large' | 'too-many-pixels' | 'unsupported' | 'unsupported-operation'
  | 'corrupt' | 'cancelled' | 'svg-unsafe' | 'codec-unavailable' | 'verify-failed';

export class ImageError extends Error {
  readonly code: ImageErrorCode;
  constructor(code: ImageErrorCode, message: string) {
    super(message);
    this.name = 'ImageError';
    this.code = code;
  }
}
