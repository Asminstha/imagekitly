import { analyzeImage, DEFAULT_QUALITY, recommend, type Recommendation } from './analyze';
import { formatBytes } from './bytes';
import { decodeBmp, encodeBmp } from './codecs/bmp';
import { buildIco, decodeIco, parseIco } from './codecs/ico';
import { decodeTga } from './codecs/tga';
import { applyEdits, cropRaw, flatten, hasPixelEdits, hasTransparency, padToSquare } from './filters';
import { canEncode, FORMATS } from './formats';
import { extractJpegMetadata, injectJpegMetadata, isCompleteJpeg, stripJpegMetadata } from './jpegMeta';
import { computeTargetSize, resizeRaw } from './resize';
import { searchQuality } from './targetSize';
import {
  ImageError,
  type CodecBackend, type FormatId, type Limits, type ProcessInput, type ProcessOptions,
  type ProcessResult, type RawImage, type Stage,
} from './types';
import { DEFAULT_LIMITS, validateBytes } from './validate';

export interface PipelineContext {
  limits?: Limits;
  signal?: { aborted: boolean };
  onProgress?: (stage: Stage, percent: number) => void;
}

/** Decode through the shared pipeline: built-in codecs are handled here, the rest by the backend. */
export async function decodeWith(backend: CodecBackend, bytes: Uint8Array, format: FormatId): Promise<RawImage> {
  try {
    switch (format) {
      case 'bmp': return decodeBmp(bytes);
      case 'tga': return decodeTga(bytes);
      case 'ico': return await decodeIco(bytes, (png) => backend.decode(png, 'png'));
      default: return await backend.decode(bytes, format);
    }
  } catch (e) {
    if (e instanceof ImageError) throw e;
    const msg = e instanceof Error ? e.message : String(e);
    throw new ImageError('corrupt', `The ${FORMATS[format].label} image could not be decoded — it may be damaged or use an unsupported variant. (${msg})`);
  }
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const isCover = (o: ProcessOptions): boolean =>
  o.resize?.mode === 'dimensions' && o.resize.fit === 'cover' && !!o.resize.width && !!o.resize.height;

/**
 * The 12-step pipeline: validate → signature → identify → decode → read facts → inspect
 * transparency/animation → apply operations → encode → verify → measure → (caller downloads) → release.
 */
export async function processImage(
  input: ProcessInput,
  options: ProcessOptions,
  backend: CodecBackend,
  ctx: PipelineContext = {},
): Promise<ProcessResult> {
  const t0 = performance.now();
  const notes: string[] = [];
  const warnings: string[] = [];
  const limits = ctx.limits ?? DEFAULT_LIMITS;
  const check = () => { if (ctx.signal?.aborted) throw new ImageError('cancelled', 'Cancelled.'); };
  const progress = (s: Stage, p: number) => ctx.onProgress?.(s, p);

  // ── 1–3. validate, inspect signature, identify real format ───────────────────────────
  progress('validate', 2);
  let sourceFormat: FormatId;
  let originalBytes: number;
  let probedAnimated = false;
  let probedW: number | undefined;
  let probedH: number | undefined;
  let sourceBytes: Uint8Array | undefined;

  if (input.kind === 'bytes') {
    const p = validateBytes(input.bytes, input.name, limits);
    sourceFormat = p.format; originalBytes = input.bytes.length; probedAnimated = p.animated;
    probedW = p.width; probedH = p.height; sourceBytes = input.bytes;
  } else {
    sourceFormat = input.sourceFormat; originalBytes = input.originalBytes;
    probedW = input.raw.width; probedH = input.raw.height;
    if (input.raw.width * input.raw.height > limits.maxPixels) throw new ImageError('too-many-pixels', 'The rasterised image is too large.');
  }
  const srcInfo = FORMATS[sourceFormat];
  if (probedAnimated) warnings.push(`This ${srcInfo.label} is animated. Only the first frame is processed and the output is a still image.`);
  check();

  // ── JPEG → JPEG lossless fast path (metadata only; pixels never touched) ────────────
  const wantsJpegOut = options.outputFormat === 'jpeg' || (options.outputFormat === 'same' && sourceFormat === 'jpeg');
  if (sourceFormat === 'jpeg' && wantsJpegOut && options.mode === 'lossless' && sourceBytes) {
    const sizeChanges = probedW && probedH
      ? (() => { const t = computeTargetSize(probedW, probedH, options.resize, options.maxWidth, options.maxHeight); return t.width !== probedW || t.height !== probedH; })()
      : !!(options.resize && options.resize.mode !== 'none') || !!options.maxWidth || !!options.maxHeight;
    const pixelOps = !!options.crop || hasPixelEdits(options.edits) || sizeChanges || isCover(options);
    if (pixelOps) {
      throw new ImageError('unsupported-operation', 'JPEG cannot be saved losslessly after the pixels change (crop, resize, rotate, colour edits). Choose PNG or WebP lossless, or use a lossy mode.');
    }
    progress('encode', 60);
    const out = options.metadata === 'keep' ? sourceBytes : stripJpegMetadata(sourceBytes);
    const ok = isCompleteJpeg(out);
    if (!ok) warnings.push('The JPEG appears truncated or damaged; it was passed through unchanged apart from metadata handling.');
    notes.push(options.metadata === 'keep'
      ? 'Lossless: the file is unchanged. A JPEG cannot be made smaller without either removing metadata or re-encoding.'
      : 'Lossless: pixel data is untouched; only EXIF/GPS, XMP, IPTC and comments were removed (ICC colour profile kept).');
    progress('done', 100);
    return {
      bytes: out, mime: 'image/jpeg', ext: 'jpg', width: probedW ?? 0, height: probedH ?? 0,
      originalBytes, originalWidth: probedW ?? 0, originalHeight: probedH ?? 0,
      sourceFormat, outputFormat: 'jpeg', lossless: true, larger: out.length > originalBytes,
      transparencyFlattened: false, metadataKept: options.metadata === 'keep', verified: ok, notes, warnings,
      ms: performance.now() - t0,
    };
  }

  // ── 4–6. decode, read dimensions, inspect transparency ───────────────────────────────
  progress('decode', 10);
  let raw: RawImage = input.kind === 'raw' ? input.raw : await decodeWith(backend, input.bytes, sourceFormat);
  check();
  if (raw.width * raw.height > limits.maxPixels) {
    throw new ImageError('too-many-pixels', `The decoded image is ${raw.width}×${raw.height}, above this device's limit.`);
  }
  const originalWidth = raw.width; const originalHeight = raw.height;

  // ── 7. requested operations: crop → edits → resize ───────────────────────────────────
  progress('edit', 30);
  if (options.crop) raw = cropRaw(raw, options.crop);
  raw = applyEdits(raw, options.edits);
  check();

  progress('resize', 40);
  let resizeSpec = options.resize;
  if (isCover(options) && resizeSpec) {
    // centre-crop to the target aspect ratio, then a normal "fit inside" gives exactly width×height
    const ar = resizeSpec.width! / resizeSpec.height!;
    let cw = raw.width; let ch = Math.round(cw / ar);
    if (ch > raw.height) { ch = raw.height; cw = Math.round(ch * ar); }
    if (cw !== raw.width || ch !== raw.height) {
      raw = cropRaw(raw, { x: (raw.width - cw) / 2, y: (raw.height - ch) / 2, width: cw, height: ch });
      notes.push(`Cropped from the centre to ${cw}×${ch} to fill the ${resizeSpec.width}×${resizeSpec.height} frame.`);
    }
    resizeSpec = { ...resizeSpec, keepAspect: true };
  }
  const target = computeTargetSize(raw.width, raw.height, resizeSpec, options.maxWidth, options.maxHeight);
  if (target.width * target.height > limits.maxPixels) throw new ImageError('too-many-pixels', `The requested size ${target.width}×${target.height} is too large for this device.`);
  if (target.upscaled) warnings.push(`Enlarging from ${raw.width}×${raw.height} to ${target.width}×${target.height} cannot add real detail; the result may look soft.`);
  if (target.clamped) notes.push('Enlarging was blocked because "allow enlarging" is off; the original size was kept.');
  if (target.width !== raw.width || target.height !== raw.height) raw = resizeRaw(raw, target.width, target.height);
  check();

  // ── choose the output format and mode ────────────────────────────────────────────────
  const analysis = analyzeImage(raw);
  const needRec = options.outputFormat === 'auto' || options.mode === 'smart' || (options.outputFormat === 'same' && !canEncode(sourceFormat));
  const rec: Recommendation | undefined = needRec
    ? recommend(analysis, { format: sourceFormat, animated: probedAnimated, bytes: originalBytes, width: raw.width, height: raw.height }, canEncode)
    : undefined;

  let outFormat: FormatId;
  if (options.outputFormat === 'auto') {
    outFormat = rec!.format; notes.push(`Smart choice: ${FORMATS[outFormat].label}. ${rec!.reason}`);
  } else if (options.outputFormat === 'same') {
    if (canEncode(sourceFormat)) outFormat = sourceFormat;
    else { outFormat = rec!.format; notes.push(`${srcInfo.label} cannot be written by ImageKitly, so ${FORMATS[outFormat].label} was chosen. ${rec!.reason}`); }
  } else {
    if (!canEncode(options.outputFormat)) throw new ImageError('unsupported-operation', `${FORMATS[options.outputFormat].label} output is not supported.`);
    outFormat = options.outputFormat;
  }
  const info = FORMATS[outFormat];

  let lossless = false;
  let quality = clamp(Math.round(options.quality), 1, 100);
  if (options.mode === 'lossless') {
    if (!info.lossless) throw new ImageError('unsupported-operation', `${info.label} has no lossless mode here. Choose PNG or WebP for lossless output.`);
    lossless = true;
  } else if (options.mode === 'smart') {
    if (info.lossy && info.lossless) { lossless = analysis.kind === 'screenshot' || analysis.kind === 'graphic'; quality = rec && rec.format === outFormat ? rec.quality : (DEFAULT_QUALITY[outFormat] ?? 80); }
    else if (info.lossy) quality = rec && rec.format === outFormat ? rec.quality : (DEFAULT_QUALITY[outFormat] ?? 80);
    else lossless = true;
    if (!rec || rec.format !== outFormat) notes.push(`Smart mode (${analysis.kind}): ${lossless ? 'lossless' : `quality ${quality}`} ${info.label}.`);
  } else if (!info.lossy) {
    lossless = true;
    notes.push(`${info.label} is always lossless, so the quality setting was ignored.`);
  }

  // transparency
  let transparencyFlattened = false;
  if (!info.alpha && hasTransparency(raw)) {
    raw = flatten(raw, options.background);
    transparencyFlattened = true;
    warnings.push(`${srcInfo.label} transparency was flattened onto ${options.background} because ${info.label} cannot store transparency.`);
  }

  // metadata
  let metaSegments: Uint8Array[] = [];
  let metadataKept = false;
  if (options.metadata === 'keep') {
    if (sourceFormat === 'jpeg' && outFormat === 'jpeg' && sourceBytes) {
      try { metaSegments = extractJpegMetadata(sourceBytes); } catch { /* handled below */ }
      metadataKept = metaSegments.length > 0;
      notes.push(metadataKept ? 'EXIF/ICC metadata was copied to the new file (orientation reset because pixels are already upright).' : 'The original had no metadata to keep.');
    } else {
      warnings.push(`Metadata can only be kept for JPEG → JPEG. It was removed in this ${srcInfo.label} → ${info.label} conversion.`);
    }
  }

  // ── 8. encode ───────────────────────────────────────────────────────────────────────
  progress('encode', 55);
  const effort = options.effort ?? 4;
  const encodeRaw = async (img: RawImage, q: number, ll: boolean): Promise<Uint8Array> => {
    check();
    if (outFormat === 'bmp') return encodeBmp(img);
    const out = await backend.encode(img, outFormat, { quality: q, lossless: ll, effort });
    return outFormat === 'jpeg' && metaSegments.length ? injectJpegMetadata(out, metaSegments) : out;
  };

  let bytesOut: Uint8Array;
  let usedQuality: number | undefined;
  let targetMet: boolean | undefined;
  let outW = raw.width; let outH = raw.height;

  if (outFormat === 'ico') {
    const sizes = [...new Set((options.icoSizes?.length ? options.icoSizes : [16, 32, 48, 256]).map((s) => clamp(Math.round(s), 1, 256)))].sort((a, b) => a - b);
    const base = padToSquare(raw);
    if (base.width !== raw.width || base.height !== raw.height) notes.push('The image is not square, so it was centred on a transparent square for the icon.');
    const largest = Math.max(...sizes);
    if (largest > base.width) warnings.push(`The source is ${base.width}px; icon sizes above that were enlarged and will look soft.`);
    const entries: { width: number; height: number; png: Uint8Array }[] = [];
    for (const s of sizes) {
      const img = s === base.width ? base : resizeRaw(base, s, s);
      entries.push({ width: s, height: s, png: await backend.encode(img, 'png', { quality: 100, lossless: true, effort }) });
    }
    bytesOut = buildIco(entries);
    outW = largest; outH = largest; lossless = false;
    notes.push(`ICO contains ${sizes.join(', ')} px entries.`);
  } else if (options.targetBytes && options.targetBytes > 0 && info.lossy && !lossless) {
    const targetB = options.targetBytes;
    let res = await searchQuality((q) => encodeRaw(raw, q, false), targetB, { signal: ctx.signal });
    if (!res.met && options.allowResizeForTarget) {
      const base = raw;
      for (const s of [0.85, 0.7, 0.55, 0.42, 0.3, 0.2, 0.12]) {
        check();
        const w = Math.max(1, Math.round(base.width * s)); const h = Math.max(1, Math.round(base.height * s));
        const scaled = resizeRaw(base, w, h);
        res = await searchQuality((q) => encodeRaw(scaled, q, false), targetB, { signal: ctx.signal });
        raw = scaled; outW = w; outH = h;
        if (res.met) break;
      }
      warnings.push(`To approach the target, the image was also scaled down to ${outW}×${outH}.`);
    }
    bytesOut = res.bytes; usedQuality = res.quality; targetMet = res.met;
    if (res.met) notes.push(`Target ${formatBytes(targetB)}: reached ${formatBytes(bytesOut.length)} at quality ${res.quality} (${res.iterations} encodes).`);
    else warnings.push(`Could not reach ${formatBytes(targetB)} without more quality loss than you allowed. Best achieved: ${formatBytes(bytesOut.length)} at quality ${res.quality}.`);
  } else {
    bytesOut = await encodeRaw(raw, quality, lossless);
    usedQuality = info.lossy && !lossless ? quality : undefined;
    if (options.targetBytes && options.targetBytes > 0) {
      targetMet = bytesOut.length <= options.targetBytes;
      warnings.push(`A target size can only be steered for lossy JPEG, WebP and AVIF output. ${info.label}${lossless ? ' (lossless)' : ''} was encoded normally.`);
    }
  }
  check();

  // ── 9. verify the generated output ──────────────────────────────────────────────────
  progress('verify', 88);
  let verified = false;
  if (options.verify !== false) {
    try {
      if (outFormat === 'ico') {
        const entries = parseIco(bytesOut);
        verified = entries.length > 0 && entries.every((e) => e.isPng);
      } else {
        const decoded = await decodeWith(backend, bytesOut, outFormat);
        if (decoded.width !== outW || decoded.height !== outH) {
          throw new ImageError('verify-failed', `Output verification failed: expected ${outW}×${outH}, got ${decoded.width}×${decoded.height}.`);
        }
        if (lossless) {
          const a = raw.data; const b = decoded.data;
          for (let i = 0; i < a.length; i += 4) {
            if (a[i + 3] !== b[i + 3] || (a[i + 3] !== 0 && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]))) {
              throw new ImageError('verify-failed', 'Output verification failed: the lossless output does not match the source pixels.');
            }
          }
        }
        verified = true;
      }
    } catch (e) {
      if (e instanceof ImageError && (e.code === 'verify-failed' || e.code === 'cancelled')) throw e;
      warnings.push(`The output could not be re-opened for a double-check on this device (${e instanceof Error ? e.message : 'unknown reason'}). It is probably fine, but not independently verified.`);
    }
  }

  // ── 10. measure ─────────────────────────────────────────────────────────────────────
  const larger = bytesOut.length > originalBytes;
  if (larger && input.kind === 'bytes') {
    warnings.push(`The result (${formatBytes(bytesOut.length)}) is larger than the original (${formatBytes(originalBytes)}). ${info.lossy ? 'Try a lower quality or a smaller size,' : `${info.label} is lossless, which is often larger for photos;`} or keep the original.`);
  }

  progress('done', 100);
  // ── 11–12. the caller turns bytes into a download and releases buffers ───────────────
  return {
    bytes: bytesOut, mime: info.mime, ext: info.ext, width: outW, height: outH,
    originalBytes, originalWidth, originalHeight, sourceFormat, outputFormat: outFormat,
    lossless, quality: usedQuality, targetBytes: options.targetBytes, targetMet, larger,
    transparencyFlattened, metadataKept, verified, notes, warnings, ms: performance.now() - t0,
  };
}
